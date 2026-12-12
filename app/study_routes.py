"""Explicitly saved review cards and a resumable plan for the local learner."""

import json
import time
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints, model_validator

from app import journal_service as journal
from app.ai_service import GeneratedStudyPlan
from app.journal_routes import journal_access


router = APIRouter(prefix="/api/study", dependencies=[Depends(journal_access)])
CardText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50000)]


class Card(BaseModel):
    question: CardText
    answer: CardText
    source: Literal["manual", "quiz", "chat", "explain", "rag", "journal", "map"] = "manual"


class CardEdit(Card):
    revision: int = Field(ge=0)


class Rating(BaseModel):
    grade: Literal["again", "hard", "good"]
    revision: int = Field(ge=0)


def review_delay(grade, previous_days):
    """Return seconds until the next review. A lapse resets the interval."""
    if grade == "again":
        return 600
    if grade == "hard":
        return 86400
    return min(90, max(2, previous_days * 2)) * 86400


@router.get("/cards")
def list_cards():
    with journal._connection() as db:
        rows = db.execute(
            """WITH week AS (
                   SELECT card_id, COUNT(*) AS attempts, SUM(grade != 'good') AS struggles
                   FROM review_events WHERE reviewed_at >= ? GROUP BY card_id
               )
               SELECT c.*, last.grade AS last_grade,
                      COALESCE(week.attempts, 0) AS weekly_attempts,
                      COALESCE(week.struggles, 0) AS weekly_struggles
               FROM review_cards c
               LEFT JOIN review_events last ON last.card_id = c.id AND last.revision = c.revision
               LEFT JOIN week ON week.card_id = c.id
               ORDER BY c.due, c.rowid""",
            (int(time.time()) - 7 * 86400,),
        )
        return [dict(row) for row in rows]


@router.post("/cards")
def add_cards(cards: Annotated[list[Card], Field(min_length=1, max_length=5)]):
    with journal._connection() as db:
        inserted = db.executemany(
            """INSERT INTO review_cards (id, question, answer, source, due)
               VALUES (?, ?, ?, ?, ?) ON CONFLICT(question, answer) DO NOTHING""",
            [(str(uuid4()), card.question, card.answer, card.source, int(time.time())) for card in cards],
        )
        return {"added": inserted.rowcount}


def require_card(db, card_id, revision):
    row = db.execute("SELECT * FROM review_cards WHERE id = ?", (card_id,)).fetchone()
    if not row or row["revision"] != revision:
        raise HTTPException(409, "stale_card")
    return row


def get_review_material(card_id, revision):
    # Release the database connection before starting inference.
    try:
        with journal._connection() as db:
            return require_card(db, card_id, revision)
    except journal.JournalStorageError as error:
        raise HTTPException(503, "journal_storage_error") from error


@router.post("/cards/{card_id}/rate")
def rate_card(card_id: str, rating: Rating):
    with journal._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        card = require_card(db, card_id, rating.revision)
        now = int(time.time())
        delay = review_delay(rating.grade, card["interval_days"])
        due, days = now + delay, delay // 86400
        # Extra practice may bring a review forward, never postpone it.
        if now < card["due"]:
            if rating.grade == "good":
                due, days = card["due"], card["interval_days"]
            else:
                due, days = min(due, card["due"]), min(days, card["interval_days"])
        db.execute(
            "INSERT INTO review_events (card_id, revision, reviewed_at, grade) VALUES (?, ?, ?, ?)",
            (card_id, rating.revision + 1, now, rating.grade),
        )
        db.execute(
            """UPDATE review_cards SET due = ?, interval_days = ?, revision = revision + 1
               WHERE id = ?""", (due, days, card_id),
        )
        return {"due": due, "interval_days": days}


@router.put("/cards/{card_id}")
def update_card(card_id: str, card: CardEdit):
    with journal._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        previous = require_card(db, card_id, card.revision)
        if (previous["question"], previous["answer"]) == (card.question, card.answer):
            return {"updated": False}
        changed = db.execute(
            """UPDATE OR IGNORE review_cards SET question = ?, answer = ?, due = ?,
               interval_days = 0, revision = revision + 1 WHERE id = ?""",
            (card.question, card.answer, int(time.time()), card_id),
        )
        if not changed.rowcount:
            raise HTTPException(409, "duplicate_card")
        db.execute("DELETE FROM review_events WHERE card_id = ?", (card_id,))
        return {"updated": True}


@router.delete("/cards/{card_id}")
def delete_card(card_id: str, revision: int):
    with journal._connection() as db:
        deleted = db.execute("DELETE FROM review_cards WHERE id = ? AND revision = ?", (card_id, revision))
        if not deleted.rowcount:
            raise HTTPException(409, "stale_card")
        return {"deleted": True}


class Plan(BaseModel):
    plan: GeneratedStudyPlan
    level: Literal["beginner", "intermediate", "advanced"]
    daily_minutes: int = Field(ge=15, le=480)
    previous_id: str | None = None

    @model_validator(mode="after")
    def validate_days(self):
        if len(self.plan.days) not in (7, 30) or any(day.estimated_minutes > self.daily_minutes for day in self.plan.days):
            raise ValueError("Invalid plan duration or time budget.")
        return self


class Task(BaseModel):
    day: int = Field(ge=1, le=30)
    index: int = Field(ge=0, le=4)
    done: bool


@router.get("/plan")
def get_plan():
    with journal._connection() as db:
        row = db.execute("SELECT * FROM study_plan").fetchone()
        if row:
            return {**json.loads(row["content"]), "id": row["id"], "completed": json.loads(row["completed"])}
        return None


@router.put("/plan")
def save_plan(request: Plan):
    with journal._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        previous = db.execute("SELECT id FROM study_plan").fetchone()
        if (previous["id"] if previous else None) != request.previous_id:
            raise HTTPException(409, "stale_plan")
        plan_id = str(uuid4())
        db.execute(
            "INSERT OR REPLACE INTO study_plan (slot, id, content) VALUES (1, ?, ?)",
            (plan_id, request.model_dump_json(exclude={"previous_id"})),
        )
        return {"id": plan_id}


@router.patch("/plan/{plan_id}")
def check_task(plan_id: str, task: Task):
    with journal._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT * FROM study_plan WHERE id = ?", (plan_id,)).fetchone()
        if not row:
            raise HTTPException(409, "stale_plan")
        days = json.loads(row["content"])["plan"]["days"]
        if task.day > len(days) or task.index >= len(days[task.day - 1]["tasks"]):
            raise HTTPException(422, "unknown_task")
        completed = set(json.loads(row["completed"]))
        key = f"{task.day}-{task.index}"
        if task.done:
            completed.add(key)
        else:
            completed.discard(key)
        db.execute("UPDATE study_plan SET completed = ? WHERE id = ?", (json.dumps(sorted(completed)), plan_id))
        return {"completed": sorted(completed)}


@router.delete("/plan/{plan_id}")
def clear_plan(plan_id: str):
    with journal._connection() as db:
        if not db.execute("DELETE FROM study_plan WHERE id = ?", (plan_id,)).rowcount:
            raise HTTPException(409, "stale_plan")
        return {"deleted": True}
