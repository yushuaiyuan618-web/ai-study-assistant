import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app import ai_service, rag_service as rag, sag2
from app.keyword_index import KeywordIndex


class RetrievalTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, RAG_JUDGE_MODEL="", RAG_MAX_HOPS="2", RAG_TOP_K="4"))
        self.enterContext(patch.object(rag, "document_index_store", {}))
        self.index = KeywordIndex()
        self.addCleanup(self.index.db.close)
        self.enterContext(patch.object(rag, "keywords", self.index))
        self.embeddings = self.enterContext(patch.object(rag, "generate_embeddings"))
        self.embeddings.side_effect = lambda texts: [[1, 0] if t.startswith("Semantic") else [0, 1] for t in texts]
        self.judge = self.enterContext(patch.object(sag2, "judge_evidence"))
        self.judge.side_effect = lambda q, pool, prior: [2] * len(pool)

    def add(self, key, text):
        doc = SimpleNamespace(document_id=key, filename=key + ".txt", file_type="txt",
                              pages=None, text=text)
        rag.index_document(doc)

    def search(self, question, *keys):
        return rag.retrieve_chunks("Semantic " + question, keys)

    def test_cosine_and_keyword_candidates_are_both_eligible(self):
        self.add("vector", "Semantic chlorophyll")
        self.add("keyword", "光合作用借助叶绿素转化能量")
        self.add("ignored", "光合作用，private")
        hits = self.search("光合作用", "vector", "keyword", "vector")
        self.assertCountEqual([h.chunk.document_id for h in hits], ["vector", "keyword"])
        self.assertNotIn("private", str(self.judge.call_args_list))

    def test_two_expansions_recover_the_complete_path(self):
        self.add("a", "蓝田观测站项目编号为 XA-955。")
        self.add("b", "XA-955 由汪星河负责。")
        self.add("c", "汪星河毕业于青山大学。")
        self.add("d", "青山大学位于临江市。")
        self.add("hidden", "XA-955 private 汪星河")
        self.judge.side_effect = [[0], [0, 2], [0, 2, 3]]
        hits = self.search("蓝田", "a", "b", "c", "d")
        self.assertEqual([hit.chunk.document_id for hit in hits], ["c", "b", "a"])
        self.assertEqual([hit.hop for hit in hits], [2, 1, 0])
        self.assertEqual([hit.bridge for hit in hits], ["汪星河", "XA-955", ""])
        self.assertEqual(self.judge.call_count, 3)
        self.assertNotIn("private", str(self.judge.call_args_list))
        self.assertTrue(self.judge.call_args.args[2])

    def test_no_accepted_evidence_skips_answer(self):
        self.add("a", "Tree photosynthesis")
        self.judge.side_effect = [[0]]
        with patch.object(rag, "generate_document_answer") as generate:
            result = rag.answer_document_question("Semantic tree", ["a"], "en")
            self.assertFalse(result["sources"])
            generate.assert_not_called()

    def test_missing_embedding_model_keeps_keyword_search_available(self):
        self.embeddings.side_effect = ai_service.AIModelNotFoundError()
        self.add("a", "Formula T-506 identifies this reagent.")
        self.assertIsNone(rag.get_document_index("a").embeddings)
        self.assertEqual(self.search("T-506", "a")[0].chunk.document_id, "a")
        self.assertFalse(self.search("T-505", "a"))

    def test_bad_judge_response_preserves_hybrid_hits(self):
        self.add("a", "Species AK-473")
        self.judge.side_effect = ai_service.AIGenerationError()
        self.assertEqual(self.search('AK-473 " OR * ( NEAR', "a")[0].chunk.document_id, "a")

    def test_reject_unknown_or_malformed_judge_ids(self):
        response = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=""))])
        with patch.object(ai_service, "_create_client") as factory:
            client = Mock()
            factory.return_value = (client, "", "test")
            client.chat.completions.create.return_value = response
            for value in ('{"p9":3}', '{"p0":true}', '{"p0":9}', '{}', 'oops'):
                response.choices[0].message.content = value
                with self.assertRaises(ai_service.AIGenerationError):
                    ai_service.judge_evidence("Question", {"p0": "text"}, [])

    def test_top_k_and_round_limits(self):
        self.add("a", "Turing Machine AR-91")
        self.add("b", "AR-91 converts light")
        os.environ["RAG_MAX_HOPS"] = "0"
        os.environ["RAG_TOP_K"] = "1"
        self.assertEqual(len(self.search("Turing", "a", "b")), 1)
        self.judge.assert_called_once()
        os.environ["RAG_JUDGE_MODEL"] = "off"
        self.assertEqual(len(self.search("Turing", "a", "b")), 1)
        self.judge.assert_called_once()

    def test_two_references_to_one_page_keep_their_numbers(self):
        hits = [
            sag2.RetrievedChunk(sag2.RagChunk(str(i), "d", "notes.pdf", "x " * 400 + "term", i, 2), 1)
            for i in (0, 2)
        ]
        sources = rag._source_metadata(hits, "term")
        self.assertEqual([s["chunk_index"] for s in sources], [0, 2])
        self.assertIn("term", sources[1]["snippet"])
        self.assertLessEqual(len(sources[1]["snippet"]), rag.SOURCE_SNIPPET_CHARACTERS)
        self.assertIn("[BEGIN UNTRUSTED SOURCE 2]", rag._build_source_context(hits))

    def test_worker_threads_search_and_remove_both_indexes(self):
        self.add("a", "Spacecraft NK-203")
        with ThreadPoolExecutor(3) as workers:
            results = list(workers.map(lambda _: self.search("NK-203", "a"), range(6)))
            self.assertTrue(all(len(hits) == 1 for hits in results))
            workers.submit(rag.remove_document_index, "a").result()
        self.assertEqual(self.index.search(["a"], ["nk-203"], 4), [])
        with self.assertRaises(rag.DocumentNotIndexedError):
            self.search("NK-203", "a")

    def test_replacement_and_deletion_during_scoring(self):
        self.add("a", "Delete temporary notes")
        self.add("a", "Replace test")
        self.assertFalse(self.index.search(["a"], ["temporary"], 4))

        def delete(*args):
            rag.remove_document_index("a")
            return [3]

        self.judge.side_effect = delete
        with self.assertRaises(rag.DocumentNotIndexedError):
            self.search("Replace", "a")
