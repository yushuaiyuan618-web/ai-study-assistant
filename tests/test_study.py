"""Exercise saved self-study workflows with temporary SQLite and no model calls."""
from pathlib import Path
import json
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from openai import APIStatusError

from app import ai_service, journal_service as journal
from app.ai_service import AIConnectionError, GeneratedQuizQuestion, clean_generated_quiz_text, generate_quiz
from app.main import app
from app.study_routes import review_delay


class StudyTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.object(journal, "DATABASE_PATH", Path(temp.name) / "test.sqlite3"))
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.cards = "/api/study/cards"
        self.plan = "/api/study/plan"
        self.card = {"question": " 为什么？ ", "answer": "答案", "source": "quiz"}
        self.data = {
            "level": "beginner", "daily_minutes": 30,
            "plan": {"title": "Python", "overview": "Lists", "days": [
                {"day": day, "focus": "Lists", "tasks": ["Read", "Try"],
                 "estimated_minutes": 25, "goal": "Build a list"} for day in range(1, 8)
            ]},
        }

    def test_batch_deduplication_and_independent_storage(self):
        journal.set_auto_record(False)
        batch = [self.card, self.card, dict(self.card, answer="另一种答案")]
        self.assertEqual(self.client.post(self.cards, json=batch).json()["added"], 2)
        self.assertEqual(self.client.post(self.cards, json=batch).json()["added"], 0)
        journal.clear_entries()
        result = self.client.get(self.cards)
        self.assertEqual(result.headers["Cache-Control"], "no-store")
        self.assertEqual(len(result.json()), 2)
        self.assertEqual(result.json()[0]["question"], "为什么？")
        self.assertEqual(journal.list_entries()["stats"]["total"], 0)

    def test_review_scheduling_and_stale_submissions(self):
        self.client.post(self.cards, json=[self.card])
        card = self.client.get(self.cards).json()[0]
        url = self.cards + "/" + card["id"] + "/rate"
        with patch("app.study_routes.time.time", return_value=2000000000) as clock:
            for revision, (grade, delay) in enumerate([
                ("good", 172800), ("good", 345600), ("again", 600), ("hard", 86400)
            ]):
                rating = {"grade": grade, "revision": revision}
                response = self.client.post(url, json=rating)
                self.assertEqual(response.json()["due"], clock.return_value + delay)
                self.assertEqual(self.client.post(url, json=rating).status_code, 409)
                self.assertEqual(self.client.get(self.cards).json()[0]["interval_days"], delay // 86400)
                clock.return_value += delay
        self.assertEqual(review_delay("good", 64), 90 * 86400)

    def test_early_practice_cannot_delay_review_or_inflate_interval(self):
        self.client.post(self.cards, json=[self.card])
        card = self.client.get(self.cards).json()[0]
        url = self.cards + "/" + card["id"] + "/rate"
        with patch("app.study_routes.time.time", return_value=card["due"]) as clock:
            for revision, (grade, delay) in enumerate([
                ("good", 172800), ("good", 172800), ("hard", 86402),
                ("again", 603), ("good", 603), ("hard", 603)
            ]):
                rating = {"grade": grade, "revision": revision}
                self.assertEqual(self.client.post(url, json=rating).json()["due"], card["due"] + delay)
                self.assertEqual(self.client.post(url, json=rating).status_code, 409)
                clock.return_value += 1
            latest = self.client.get(self.cards).json()[0]
            self.assertEqual(latest["interval_days"], 0)
            self.assertEqual(latest["weekly_attempts"], 6)
            self.assertEqual(latest["weekly_struggles"], 3)
            clock.return_value += 7 * 86400
            latest = self.client.get(self.cards).json()[0]
            self.assertEqual(latest["weekly_attempts"], 0)
            self.assertEqual(latest["last_grade"], "hard")

    def test_review_history_follows_card_content(self):
        self.client.post(self.cards, json=[dict(self.card, source="map")])
        card = self.client.get(self.cards).json()[0]
        url = self.cards + "/" + card["id"]
        self.client.post(url + "/rate", json={"grade": "good", "revision": 0})
        rated = self.client.get(self.cards).json()[0]
        self.assertFalse(self.client.put(url, json=rated).json()["updated"])
        self.assertEqual(self.client.get(self.cards).json()[0], rated)
        self.assertTrue(self.client.put(url, json=dict(rated, answer="Edited")).json()["updated"])
        changed = self.client.get(self.cards).json()[0]
        self.assertEqual(changed["weekly_attempts"], 0)
        self.assertIsNone(changed["last_grade"])
        self.client.post(url + "/rate", json={"grade": "hard", "revision": 2})
        self.assertEqual(self.client.delete(url + "?revision=3").status_code, 200)
        with journal._connection() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM review_events").fetchone()[0], 0)

    def test_existing_card_keeps_due_date_without_invented_history(self):
        self.client.post(self.cards, json=[self.card])
        with journal._connection() as db:
            db.execute("DROP TABLE review_events")
            db.execute("UPDATE review_cards SET revision = 4, due = 2000000000, interval_days = 8")
        card = self.client.get(self.cards).json()[0]
        self.assertEqual((card["revision"], card["due"], card["interval_days"]), (4, 2000000000, 8))
        self.assertEqual((card["last_grade"], card["weekly_attempts"]), (None, 0))

    def test_edit_delete_and_conflict(self):
        self.client.post(self.cards, json=[self.card, dict(self.card, question="What?")])
        card = self.client.get(self.cards).json()[0]
        url = self.cards + "/" + card["id"]
        self.assertEqual(self.client.put(url, json=dict(card, question="What?")).status_code, 409)
        self.assertEqual(self.client.put(url, json=dict(card, answer="New")).status_code, 200)
        self.assertEqual(self.client.delete(url + "?revision=0").status_code, 409)
        self.assertEqual(self.client.delete(url + "?revision=1").status_code, 200)
        self.assertEqual(len(self.client.get(self.cards).json()), 1)

    def test_invalid_batch_does_not_partially_insert(self):
        for cards in [[], [self.card] * 6, [self.card, dict(self.card, answer="  ")]]:
            self.assertEqual(self.client.post(self.cards, json=cards).status_code, 422)
        self.assertEqual(self.client.get(self.cards).json(), [])

    def test_feedback_uses_saved_card_without_storing_draft_or_grading(self):
        self.client.post(self.cards, json=[self.card])
        card = self.client.get(self.cards).json()[0]
        body = {"card_id": card["id"], "revision": 0, "attempt": "思路", "language": "zh"}
        url = "/api/study/feedback"
        with patch("app.main.review_attempt", return_value="Check the first step.") as coach:
            for attempt in ["  ", "a" * 2001]:
                self.assertEqual(self.client.post(url, json=dict(body, attempt=attempt)).status_code, 422)
            self.assertEqual(self.client.post(url, json=dict(body, revision=1)).status_code, 409)
            self.assertEqual(self.client.post(url, json=body).json()["reply"], "Check the first step.")
            coach.assert_called_once_with("为什么？", "答案", "思路", "zh")
        with patch("app.main.review_attempt", side_effect=AIConnectionError()):
            self.assertEqual(self.client.post(url, json=body).status_code, 503)
        self.assertEqual(self.client.get(self.cards).json(), [card])
        self.assertEqual(journal.list_entries()["stats"]["total"], 0)

    def test_quick_feedback_falls_back_and_does_not_change_chat(self):
        client = MagicMock()
        create = client.responses.create
        unsupported = APIStatusError("unsupported", response=MagicMock(status_code=400), body=None)
        create.side_effect = [unsupported, MagicMock(output_text="Hint"), MagicMock(output_text="Answer")]
        with patch("app.ai_service._create_client", return_value=(client, "local", "qwen3.5:4b")):
            self.assertEqual(ai_service.review_attempt("Why?", "Reason", "Attempt", "en"), "Hint")
            self.assertEqual(ai_service.generate_reply("Why?", "en"), "Answer")
        self.assertEqual(create.call_args_list[0].kwargs["reasoning"], {"effort": "none"})
        self.assertNotIn("reasoning", create.call_args_list[1].kwargs)
        self.assertNotIn("reasoning", create.call_args_list[2].kwargs)

    def test_duplicate_quiz_questions_trigger_a_different_retry_prompt(self):
        def response(duplicate):
            result = MagicMock()
            result.choices[0].message.content = json.dumps({"questions": [
                {"id": i, "question": "Same" if duplicate else str(i), "options": list("abcd"),
                 "correct_index": 0, "explanation": "Because."} for i in range(1, 6)
            ]})
            return result

        client = MagicMock()
        create = client.chat.completions.create
        create.side_effect = [response(True), response(False)]
        with patch("app.ai_service._create_client", return_value=(client, "local", "test")):
            quiz = generate_quiz("Python", "easy", "en")
        self.assertEqual(quiz.questions[0].question, "1")
        first, retry = create.call_args_list
        self.assertNotEqual(first.kwargs["messages"][0], retry.kwargs["messages"][0])
        self.assertEqual(first.kwargs["messages"][1], retry.kwargs["messages"][1])

    def test_plan_progress_survives_reopen_and_replacement_is_guarded(self):
        self.assertIsNone(self.client.get(self.plan).json())
        plan_id = self.client.put(self.plan, json=self.data).json()["id"]
        url = self.plan + "/" + plan_id
        task = {"day": 1, "index": 0, "done": True}
        for index in [0, 1, 1]:
            self.assertEqual(self.client.patch(url, json=dict(task, index=index)).status_code, 200)
        self.assertEqual(self.client.get(self.plan).json()["completed"], ["1-0", "1-1"])
        self.assertEqual(self.client.patch(url, json=dict(task, done=False)).json()["completed"], ["1-1"])
        self.assertEqual(self.client.put(self.plan, json=self.data).status_code, 409)
        new_id = self.client.put(self.plan, json=dict(self.data, previous_id=plan_id)).json()["id"]
        self.assertEqual(self.client.get(self.plan).json()["completed"], [])
        self.assertEqual(self.client.patch(url, json=task).status_code, 409)
        self.assertEqual(self.client.delete(url).status_code, 409)
        self.assertEqual(self.client.delete(self.plan + "/" + new_id).status_code, 200)
        self.assertIsNone(self.client.get(self.plan).json())

    def test_plan_validation(self):
        self.assertEqual(self.client.put(self.plan, json=dict(self.data, daily_minutes=15)).status_code, 422)
        plan_id = self.client.put(self.plan, json=self.data).json()["id"]
        for day, index in [(8, 1), (1, 2), (0, 0)]:
            result = self.client.patch(self.plan + "/" + plan_id, json={"day": day, "index": index, "done": True})
            self.assertEqual(result.status_code, 422)
        self.assertEqual(self.client.get(self.plan).json()["completed"], [])

    def test_multiline_code_and_malformed_quiz_text(self):
        question = GeneratedQuizQuestion(
            id=1, question="Which prints 0 and 1?", correct_index=0, explanation="Two iterations.",
            options=["for i in range(2):\r\n    print(i)", "print(0)", "print(1)", "print(2)"],
        )
        self.assertEqual(question.options[0], "for i in range(2):\n    print(i)")
        self.assertEqual(clean_generated_quiz_text("$\frac{\text{mid}}{2}$"), r"$\frac{\text{mid}}{2}$")
        self.assertEqual(clean_generated_quiz_text(r"$\text{ok}$"), r"$\text{ok}$")
        with self.assertRaises(ValueError):
            clean_generated_quiz_text("\text{outside math}")
        for value in ["\n ", "\x00", "\x7f", "x\ty", "x\ry", r"\frac{1}{2}"]:
            with self.assertRaises(ValueError):
                clean_generated_quiz_text(value)
