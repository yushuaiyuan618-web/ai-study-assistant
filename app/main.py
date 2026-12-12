import logging
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from app.ai_service import (
    AIConfigurationError,
    AIConnectionError,
    AIEmptyResponseError,
    AIModelNotFoundError,
    AIRequestTimeoutError,
    AIServiceError,
    generate_explanation,
    generate_quiz,
    generate_reply,
    generate_study_plan,
    review_attempt,
)
from app.document_service import (
    MAX_FILE_SIZE_BYTES,
    DocumentServiceError,
    create_document,
    document_preview,
    get_document,
    list_documents,
    remove_document,
)
from app.rag_service import (
    RagServiceError,
    answer_document_question,
    get_document_index,
    index_document,
    remove_document_index,
)
from app.journal_routes import router as journal_router
from app.journal_service import record_answer
from app.knowledge_routes import router as knowledge_router
from app.knowledge_worker import KnowledgeWorker
from app.study_routes import get_review_material, router as study_router


logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(application):
    worker = KnowledgeWorker()
    application.state.knowledge_worker = worker
    worker.start()
    try:
        yield
    finally:
        worker.stop()
        application.state.knowledge_worker = None


app = FastAPI(title="AI Study Assistant", lifespan=lifespan)
app.include_router(journal_router)
app.include_router(knowledge_router)
app.include_router(study_router)
frontend_directory = Path(__file__).resolve().parent.parent / "frontend"
quiz_store = {}
quiz_lock = Lock()
MAX_QUIZ_SESSIONS = 50

AI_REQUEST_PATHS = {
    "/api/chat", "/api/explain", "/api/quiz/generate", "/api/study-plan",
    "/api/documents/upload", "/api/documents/ask",
    "/api/study/feedback",
}


@app.middleware("http")
async def prioritize_learning_requests(request, call_next):
    worker = getattr(request.app.state, "knowledge_worker", None)
    foreground = worker is not None and request.url.path in AI_REQUEST_PATHS
    if foreground:
        worker.request_started()
    try:
        return await call_next(request)
    finally:
        if foreground:
            worker.request_finished()


class ConversationMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    language: str
    history: list[ConversationMessage] = Field(default_factory=list)


class ExplainRequest(BaseModel):
    topic: str
    style: Literal["simple", "detailed", "example"]
    language: Literal["en", "zh"]


class FeedbackRequest(BaseModel):
    card_id: str
    revision: int = Field(ge=0)
    attempt: str = Field(min_length=1, max_length=2000)
    language: Literal["en", "zh"]


class QuizGenerateRequest(BaseModel):
    topic: str
    difficulty: Literal["easy", "medium", "hard"]
    language: Literal["en", "zh"]


class QuizSubmitRequest(BaseModel):
    quiz_id: str
    answers: list[int] = Field(min_length=1, max_length=5)

    @field_validator("answers")
    @classmethod
    def validate_answer_indexes(cls, answers):
        if any(answer < 0 or answer > 3 for answer in answers):
            raise ValueError("Answer indexes must be between 0 and 3.")
        return answers


class StudyPlanRequest(BaseModel):
    goal: str
    level: Literal["beginner", "intermediate", "advanced"]
    daily_minutes: int = Field(ge=15, le=480)
    duration_days: Literal[7, 30]
    language: Literal["en", "zh"]


class DocumentAskRequest(BaseModel):
    question: str = Field(max_length=2_000)
    document_ids: list[str] = Field(min_length=1, max_length=10)
    language: Literal["en", "zh"]

    @field_validator("document_ids")
    @classmethod
    def validate_document_ids(cls, document_ids):
        cleaned_ids = [document_id.strip() for document_id in document_ids]
        if any(not document_id for document_id in cleaned_ids):
            raise ValueError("Document IDs cannot be blank.")
        return list(dict.fromkeys(cleaned_ids))


def _ai_http_error(error):
    if isinstance(error, AIConfigurationError):
        return HTTPException(status_code=503, detail="ai_configuration_error")
    if isinstance(error, AIConnectionError):
        return HTTPException(status_code=503, detail="ollama_unavailable")
    if isinstance(error, AIModelNotFoundError):
        return HTTPException(status_code=503, detail="model_not_found")
    if isinstance(error, AIRequestTimeoutError):
        return HTTPException(status_code=504, detail="ai_request_timeout")
    if isinstance(error, AIEmptyResponseError):
        return HTTPException(status_code=502, detail="empty_ai_response")
    return HTTPException(status_code=502, detail="ai_generation_error")


def _document_http_error(error):
    return HTTPException(status_code=error.status_code, detail=error.code)


def _rag_http_error(error):
    return HTTPException(status_code=error.status_code, detail=error.code)


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}


@app.post("/api/chat")
def chat(chat_request: ChatRequest):
    if not chat_request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    language = "zh" if chat_request.language == "zh" else "en"
    history = [
        {"role": history_message.role, "content": history_message.content.strip()}
        for history_message in chat_request.history
        if history_message.content.strip()
    ]

    try:
        reply = generate_reply(chat_request.message.strip(), language, history)
    except AIServiceError as error:
        raise _ai_http_error(error) from error

    return {
        "reply": reply,
        "journal_status": record_answer(chat_request.message.strip(), reply, "chat"),
    }


@app.post("/api/explain")
def explain(explain_request: ExplainRequest):
    topic = explain_request.topic.strip()
    if not topic:
        raise HTTPException(status_code=400, detail="Topic cannot be empty.")

    try:
        reply = generate_explanation(
            topic,
            explain_request.style,
            explain_request.language,
        )
    except AIServiceError as error:
        raise _ai_http_error(error) from error

    return {"reply": reply, "journal_status": record_answer(topic, reply, "explain")}


@app.post("/api/study/feedback")
def give_feedback(request: FeedbackRequest):
    if not request.attempt.strip():
        raise HTTPException(422, "empty_attempt")
    card = get_review_material(request.card_id, request.revision)
    try:
        reply = review_attempt(card["question"], card["answer"], request.attempt.strip(), request.language)
    except AIServiceError as error:
        raise _ai_http_error(error) from error
    return {"reply": reply}


@app.post("/api/quiz/generate")
def generate_quiz_endpoint(quiz_request: QuizGenerateRequest):
    topic = quiz_request.topic.strip()
    if not topic:
        raise HTTPException(status_code=400, detail="Topic cannot be empty.")

    try:
        quiz = generate_quiz(
            topic,
            quiz_request.difficulty,
            quiz_request.language,
        )
    except AIServiceError as error:
        raise _ai_http_error(error) from error

    return store_quiz(topic, quiz_request.difficulty, quiz.questions)


def store_quiz(topic, difficulty, questions, retry=False):
    quiz_id = str(uuid4())
    public_quiz = {
        "quiz_id": quiz_id,
        "topic": topic,
        "difficulty": difficulty,
        "retry": retry,
        "questions": [
            question.model_dump(include={"id", "question", "options"})
            for question in questions
        ],
    }
    with quiz_lock:
        if len(quiz_store) >= MAX_QUIZ_SESSIONS:
            quiz_store.pop(next(iter(quiz_store)))
        quiz_store[quiz_id] = (public_quiz, questions)
    return public_quiz


@app.get("/api/quiz/{quiz_id}")
def resume_quiz(quiz_id: str, response: Response):
    response.headers["Cache-Control"] = "no-store"
    with quiz_lock:
        session = quiz_store.get(quiz_id)
    if not session:
        raise HTTPException(status_code=404, detail="quiz_not_found")
    return session[0]


@app.delete("/api/quiz/{quiz_id}")
def discard_quiz(quiz_id: str):
    with quiz_lock:
        quiz_store.pop(quiz_id, None)
    return {"discarded": True}


@app.post("/api/quiz/submit")
def submit_quiz(quiz_request: QuizSubmitRequest):
    with quiz_lock:
        session = quiz_store.get(quiz_request.quiz_id)
        if not session:
            raise HTTPException(status_code=404, detail="quiz_not_found")
        public, questions = session
        if len(quiz_request.answers) != len(questions):
            raise HTTPException(status_code=422, detail="quiz_incomplete")
        del quiz_store[quiz_request.quiz_id]
    missed = []
    results = []
    score = 0

    for question, user_answer in zip(questions, quiz_request.answers):
        is_correct = user_answer == question.correct_index
        if is_correct:
            score += 1
        else:
            missed.append(question)

        results.append(
            {
                "question_id": question.id,
                "user_answer": user_answer,
                "correct_answer": question.correct_index,
                "correct": is_correct,
                "explanation": question.explanation,
            }
        )

    retry_id = None
    if missed:
        retry = store_quiz(public["topic"], public["difficulty"], missed, retry=True)
        retry_id = retry["quiz_id"]
    return {"score": score, "total": len(questions), "results": results, "retry_id": retry_id}


@app.post("/api/study-plan")
def create_study_plan(study_plan_request: StudyPlanRequest):
    goal = study_plan_request.goal.strip()
    if not goal:
        raise HTTPException(status_code=400, detail="Goal cannot be empty.")

    try:
        study_plan = generate_study_plan(
            goal,
            study_plan_request.level,
            study_plan_request.daily_minutes,
            study_plan_request.duration_days,
            study_plan_request.language,
        )
    except AIServiceError as error:
        raise _ai_http_error(error) from error

    return study_plan.model_dump()


@app.get("/api/documents")
def current_documents(response: Response):
    response.headers["Cache-Control"] = "no-store"
    items = []
    pending = 0
    for document in list_documents():
        index = get_document_index(document.document_id)
        if index is None:
            pending += 1
            continue
        items.append({**document_preview(document), "rag_ready": True,
                      "chunk_count": len(index.chunks), "keyword_only": index.embeddings is None})
    return {"items": items, "pending": pending}


@app.post("/api/documents/upload")
async def upload_document(
    file: Annotated[UploadFile, File(description="A PDF, TXT, or Markdown file")],
):
    filename = file.filename
    content_type = file.content_type

    try:
        file_bytes = await file.read(MAX_FILE_SIZE_BYTES + 1)
    except Exception as error:
        logger.warning("Unable to read an uploaded document: %s", type(error).__name__)
        raise HTTPException(
            status_code=500,
            detail="document_processing_error",
        ) from error
    finally:
        await file.close()

    # PDF parsing and local embedding calls must not block unrelated requests.
    return await run_in_threadpool(prepare_document, filename, content_type, file_bytes)


def prepare_document(filename, content_type, file_bytes):
    try:
        document = create_document(filename, content_type, file_bytes)
    except DocumentServiceError as error:
        raise _document_http_error(error) from error

    try:
        chunk_count = index_document(document)
    except Exception as error:
        remove_document_index(document.document_id)
        try:
            remove_document(document.document_id)
        except DocumentServiceError:
            logger.error("Unable to clean up a document after indexing failed.")
        if isinstance(error, RagServiceError):
            raise _rag_http_error(error) from error
        raise

    response = document_preview(document)
    index = get_document_index(document.document_id)
    response.update({"rag_ready": True, "chunk_count": chunk_count,
                     "keyword_only": index is not None and index.embeddings is None})
    return response


@app.post("/api/documents/ask")
def ask_documents(document_request: DocumentAskRequest):
    question = document_request.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="document_question_empty")

    if any(
        get_document(document_id) is None
        for document_id in document_request.document_ids
    ):
        raise HTTPException(status_code=404, detail="document_not_found")

    try:
        answer = answer_document_question(
            question,
            document_request.document_ids,
            document_request.language,
        )
    except RagServiceError as error:
        raise _rag_http_error(error) from error
    except AIServiceError as error:
        raise _ai_http_error(error) from error

    answer["journal_status"] = record_answer(
        question, answer["reply"], "rag", answer.get("sources", [])
    )
    return answer


@app.delete("/api/documents/{document_id}")
def delete_document(document_id: str):
    try:
        remove_document(document_id)
    except DocumentServiceError as error:
        remove_document_index(document_id)
        raise _document_http_error(error) from error

    remove_document_index(document_id)
    return {"document_id": document_id, "removed": True}


# Keep the frontend mount last so API routes are matched first.
app.mount("/", StaticFiles(directory=frontend_directory, html=True), name="frontend")
