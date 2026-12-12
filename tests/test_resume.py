"""Session recovery, scoring and document regressions without a running model."""
from concurrent.futures import ThreadPoolExecutor
from threading import Event
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import document_service, main, rag_service
from app.ai_service import GeneratedQuiz


class ResumeTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(main, "quiz_store", {}))
        self.enterContext(patch.object(document_service, "document_store", {}))
        self.enterContext(patch.object(rag_service, "document_index_store", {}))
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)

    def generate(self):
        quiz = GeneratedQuiz(questions=[
            {"id": i, "question": f"Question {i}", "options": list("abcd"),
             "correct_index": 1, "explanation": "Answer B"} for i in range(1, 6)
        ])
        with patch("app.main.generate_quiz", return_value=quiz):
            response = self.client.post("/api/quiz/generate", json={
                "topic": "Python", "difficulty": "medium", "language": "en"
            })
        self.assertEqual(response.status_code, 200)
        return response.json()

    def submit(self, quiz_id, answers):
        return self.client.post("/api/quiz/submit", json={"quiz_id": quiz_id, "answers": answers})

    def test_restore_and_retry_only_mistakes(self):
        original = self.generate()
        quiz_id = original["quiz_id"]
        url = "/api/quiz/" + quiz_id
        restored = self.client.get(url)
        self.assertEqual(restored.headers["cache-control"], "no-store")
        self.assertEqual(restored.json(), original)
        for question in original["questions"]:
            self.assertEqual(set(question), {"id", "question", "options"})

        for invalid in [[1, 1], [1, 1, 1, 1, 4], []]:
            self.assertEqual(self.submit(quiz_id, invalid).status_code, 422)
        answers = [1, 3, 1, 0, 1]
        result = self.submit(quiz_id, answers).json()
        self.assertEqual(result["score"], 3)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.submit(quiz_id, answers).status_code, 404)

        retry = self.client.get("/api/quiz/" + result["retry_id"]).json()
        self.assertTrue(retry["retry"])
        self.assertEqual(retry["questions"], [original["questions"][1], original["questions"][3]])
        self.assertEqual(self.submit(retry["quiz_id"], [1]).status_code, 422)
        second = self.submit(retry["quiz_id"], [0, 1]).json()
        self.assertEqual([r["question_id"] for r in second["results"]], [2, 4])
        final = self.submit(second["retry_id"], [1]).json()
        self.assertEqual((final["total"], final["score"], final["retry_id"]), (1, 1, None))

    def test_exit_and_oldest_session_eviction(self):
        with patch.object(main, "MAX_QUIZ_SESSIONS", 2):
            first, second, third = [self.generate()["quiz_id"] for _ in range(3)]
        self.assertEqual(self.client.get("/api/quiz/" + first).status_code, 404)
        self.assertEqual(self.client.delete("/api/quiz/" + second).status_code, 200)
        self.assertEqual(self.client.get("/api/quiz/" + second).status_code, 404)
        self.assertEqual(self.client.get("/api/quiz/" + third).status_code, 200)

    def test_concurrent_submission_scores_once(self):
        quiz_id = self.generate()["quiz_id"]
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: self.submit(quiz_id, [1] * 5).status_code, range(2)))
        self.assertEqual(sorted(results), [200, 404])

    def upload(self):
        return self.client.post("/api/documents/upload", files={
            "file": ("notes.txt", ("学习笔记 " * 800).encode(), "text/plain")
        })

    def test_document_ready_pending_and_removed(self):
        started = Event()
        proceed = Event()

        def prepare(document):
            started.set()
            if not proceed.wait(timeout=10):
                raise AssertionError("Document preparation timed out")
            index = rag_service.DocumentIndex(chunks=[object()], embeddings=None, embedding_model="test")
            rag_service.document_index_store[document.document_id] = index
            return 1

        with patch.object(main, "index_document", side_effect=prepare), ThreadPoolExecutor(1) as pool:
            future = pool.submit(self.upload)
            try:
                self.assertTrue(started.wait(timeout=4))
                self.assertEqual(self.client.get("/api/documents").json(), {"items": [], "pending": 1})
            finally:
                proceed.set()
            uploaded = future.result().json()

        response = self.client.get("/api/documents")
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.json(), {"items": [uploaded], "pending": 0})
        self.assertEqual(len(uploaded["preview"]), 3000)
        self.assertNotIn("text", uploaded)
        self.assertEqual(self.client.delete("/api/documents/" + uploaded["document_id"]).status_code, 200)
        self.assertEqual(self.client.get("/api/documents").json()["items"], [])
        self.assertFalse(rag_service.document_index_store)

    def test_failed_upload_releases_capacity(self):
        with patch.object(main, "index_document", side_effect=rag_service.DocumentIndexingError()):
            self.assertEqual(self.upload().status_code, 502)
        self.assertEqual(self.client.get("/api/documents").json(), {"items": [], "pending": 0})
