# AI Study Assistant - Architecture

## System Overview

AI Study Assistant is a single-process FastAPI application with a static HTML/CSS/JavaScript client and a separate local Ollama process. It keeps active learning sessions and document indexes in memory and uses SQLite for the learning journal and knowledge engine.

```mermaid
flowchart TB
    subgraph Browser
        Views[Study Home / Chat / Explain / Quiz / Review / Study Plan / Documents / Learning Journal / Knowledge Map]
        FrontState[View state, language, chat history]
        SafeRender[DOM-based text and Markdown rendering]
        Views <--> FrontState
        Views --> SafeRender
    end

    subgraph FastAPI_Process[FastAPI process]
        Routes[API routes and Pydantic requests]
        AIService[AI service]
        DocumentService[Document service]
        RAGService[RAG service]
        QuizStore[(Temporary quiz store)]
        DocumentStore[(Temporary document store)]
        VectorStore[(Temporary NumPy indexes)]
        Journal[Journal service and PDF export]
        KnowledgeAPI[Knowledge read APIs]
        Worker[Background knowledge worker]
        SQLite[(Local SQLite database)]

        Routes --> AIService
        Routes <-->|Cards and plan tasks| SQLite
        Routes --> DocumentService
        Routes --> RAGService
        Routes <--> QuizStore
        DocumentService <--> DocumentStore
        RAGService <--> VectorStore
        RAGService <--> FTS[(Temporary SQLite FTS5)]
        Routes --> Journal
        Routes --> KnowledgeAPI
        Journal <--> SQLite
        KnowledgeAPI --> SQLite
        Worker <--> SQLite
        Worker --> AIService
    end

    subgraph Local_Ollama[Local Ollama]
        Qwen[Qwen3.5 4B generation]
        BGE[BGE-M3 embeddings]
    end

    Views <-->|HTTP / JSON| Routes
    AIService <--> Qwen
    RAGService <--> BGE
    Worker <--> BGE
    RAGService -->|retrieved source context| AIService
```

## Frontend

The public [web edition](https://yushuaiyuan618-web.github.io/personal-portfolio/study/) shares all nine views. The exporter points the UI's FastAPI calls at a browser adapter. See [deployment](DEPLOYMENT.md) for provider consent, storage and feature differences.

Run `python web/export.py` to generate the site in `tmp/study/`. The exporter uses the frontend HTML, UI modules and vendor assets, plus the web adapter. Deploy those files to `study/` in the personal portfolio repository. Keep local settings, databases, models and uploaded materials outside the public tree.

`frontend/index.html` contains nine views. `frontend/script.js` handles navigation, language and safe rendering. `study.js` connects the dashboard and shared actions to `review.js` and `plan.js`. `journal.js` manages learning records and PDF export. `knowledge-map.js` uses locally bundled Cytoscape.js. The active view scrolls independently of the header.

Important state boundaries:

- AI Chat history exists in the current browser page and includes only successful user/assistant turns.
- Explain is one-shot and does not read Chat history.
- Quiz, Study Plan, and Documents have separate UI state.
- Only the selected language goes into `localStorage`. The tab uses `sessionStorage` for the unfinished quiz ID, selected option indexes and deselected document IDs. Disabled storage leaves the live page usable.
- AI and uploaded text are rendered using text nodes and controlled DOM elements, not injected HTML.

## API Layer

`app/main.py` defines the public HTTP boundary and uses Pydantic for request validation.

| Endpoint | Purpose | State and side effects |
| --- | --- | --- |
| `GET /api/health` | Process health check | None |
| `POST /api/chat` | Bounded multi-turn study chat | Successful Q&A is eligible for journal capture |
| `POST /api/explain` | One-shot styled explanation | Successful Q&A is eligible for journal capture |
| `POST /api/quiz/generate` | Generate and validate five questions | Answer key stored temporarily |
| `GET/DELETE /api/quiz/{id}` | Recover public questions or discard an attempt | Answer keys remain server-side |
| `POST /api/quiz/submit` | Score exactly the expected number of answers once | Consumes the attempt and prepares an optional retry for missed questions |
| `POST /api/study-plan` | Generate and validate a 7/30-day plan | None on backend |
| `GET/PUT /api/study/plan` | Read or replace one plan | SQLite, replacement requires matching previous ID |
| `PATCH/DELETE /api/study/plan/{id}` | Toggle one task or clear the plan | SQLite, checks day and task bounds |
| `GET/POST /api/study/cards` | List by due date or add up to five cards | SQLite, identical question and answer pairs are skipped |
| `PUT/DELETE /api/study/cards/{id}` | Edit or delete a card | Requires a matching revision, content changes reset ratings and schedule |
| `POST /api/study/cards/{id}/rate` | Schedule the next review | One transaction checks revision, appends a rating and updates the interval |
| `POST /api/study/feedback` | Compare a draft to a saved card with local Qwen | Reads the card, leaves the schedule and journal unchanged |
| `POST /api/documents/upload` | Parse, chunk, and embed a document | Temporary process memory |
| `GET /api/documents` | Return ready previews and the count still being indexed | Reads current process memory, no response caching |
| `POST /api/documents/ask` | Search temporary indexes and generate a grounded answer | Successful Q&A is eligible for journal capture |
| `DELETE /api/documents/{id}` | Remove document and index | Deletes temporary state |
| `/api/journal/*` | Manage journal entries, settings, and PDF export | Local SQLite journal and settings |
| `POST /api/journal/search`, `POST /api/journal/export/search` | Pass up to 200 characters in the JSON field `search` | Literal Unicode case-insensitive substring match on questions and answers, combined with existing filters before pagination |
| `/api/knowledge/*` | Read processing status, topics, concepts, and relations | Local SQLite knowledge data |

FastAPI serves the static frontend after registering all API routes.

## AI Service

`app/ai_service.py` centralizes the provider configuration and creates one kind of OpenAI-compatible client pointed at local Ollama. The backend rejects non-loopback Ollama base URLs, so the default architecture cannot silently redirect study data to a hosted model endpoint.

Generation uses `qwen3.5:4b`; embeddings use `bge-m3`. Configuration is read from environment variables with the same local defaults documented in `.env.example`.

### Conversation Context

Chat sends the current user message plus recent successful history. The backend limits history to the latest 12 messages and a 3,000-character input budget, preventing long earlier answers from exhausting the model context. Other learning modes remain isolated from Chat memory.

### Structured Outputs

Quiz and Study Plan use an Ollama-compatible JSON Schema response format. The returned JSON is treated as untrusted and validated by Pydantic:

- Quiz: exactly five ordered questions, four distinct options, one valid answer index, and a non-empty explanation.
- Study Plan: non-empty title/overview, exactly 7 or 30 chronological days, 2–5 non-empty tasks per day, valid time estimates, and no day above the user's daily budget.

Malformed structured output is retried once, then converted to a controlled application error. Quiz scoring is deterministic Python logic and never asks the model to grade itself.

Generated quizzes have five questions. A retry uses the same IDs, options and explanations for the missed subset and may contain one to five questions. A lock protects length checking and single-use submission. The server retains at most 50 pending sessions, evicting the oldest first.

### Generation Errors

The service distinguishes invalid configuration, unavailable Ollama, missing models, request timeout, empty output, and other generation failures. Empty normal-text output is retried once. Technical details stay in server logs while the browser receives stable error codes.

## Document Ingestion

The upload handler reads a bounded file and delegates parsing and indexing to a worker thread. Other endpoints stay responsive while the embedding model loads. The single-user document view reloads ready files from the current process and briefly polls while indexing is pending.

```mermaid
flowchart LR
    Upload[PDF / TXT / MD upload] --> Validate[Type, size, and content checks]
    Validate --> Parse[Local text extraction]
    Parse --> Store[(Parsed document in memory)]
    Parse --> Chunk[Semantic chunking]
    Chunk --> Embed[BGE-M3 batch embeddings]
    Chunk --> Search[SQLite FTS5 transient index]
    Embed --> Normalize[float32 normalization]
    Normalize --> Index[(NumPy matrix in memory)]
```

`app/document_service.py` processes bounded upload bytes without saving user-controlled paths. It normalizes filenames, validates content types/extensions, parses embedded PDF text through pypdf, decodes TXT/Markdown as UTF-8, and returns only a bounded preview to the browser.

Current ingestion limits:

| Limit | Value |
| --- | --- |
| File size | 10 MB per upload |
| Temporary documents | 10 |
| Extracted text | 1,000,000 characters per document |
| Browser preview | 3,000 characters |
| Minimum readable PDF text | 20 characters |

Scanned/image-only PDFs are rejected because OCR is outside the v1 scope.

## RAG Pipeline

### Indexing

```text
document
  → local parsing
  → semantic splitting
  → 1,200-character bounded chunks with 180-character overlap
  → BGE-M3 embeddings in batches of 16 → normalized float32 NumPy matrix
  → normalized terms → in-memory SQLite FTS5 passages
```

The splitter prefers semantic text or Markdown boundaries. Its configured base range uses a 400-character minimum target before overlap; short boundary fragments can still be smaller when the next unit would exceed the maximum.

### Retrieval

This implementation adapts [SAG2 by the Zleap Team](https://github.com/Zleap-AI/SAG-Benchmark/blob/bb7f82751ba1576219f9d9ebd021128603d130c3/sag2/scripts/sag2.py) under its [MIT license](SAG2-LICENSE.txt). The local version keeps vector search, uses SQLite's built-in BM25 and replaces the remote JEV call with a local structured judgment. It uses smaller candidate pools and bilingual tokenization suited to a laptop. It does not reproduce upstream benchmark scores.

1. BGE-M3 retrieves normalized vectors at cosine similarity ≥ 0.45. A separate FTS5 search handles Unicode words, Chinese character pairs and identifiers such as `ZX-418`. SQL filters by the selected document IDs on every round. SQLite computes BM25 statistics over the temporary table. Expansion statistics use only the selection.
2. Reciprocal rank fusion adds 1 / (60 + rank) per list. The initial pool has 4–8 candidates. A local model scores the passages together from 0 to 3 for irrelevance, possible leads, intermediate facts and answers. Only IDs from that pool and integer grades in range are accepted.
3. Up to two new seeds per round supply terms scored by confidence, log term frequency, inverse passage frequency and overlap with question terms in the same sentence. Interleave the BM25 lists for up to 16 terms, excluding seen passages. Retain two initial hits and carry prior seeds for contextual rescoring with at most four new passages. Stop on a direct answer without intermediate facts, exhausted leads or the round limit. If the first grades are all zero, the top two hits can still drive a search for a missing link.
4. The adapted SAG2 greedy DPP diversifies results using TF-IDF similarity. Include parents of accepted hits within the source budget. Each source has a zero-based `hop` and an optional connecting `bridge`. Shared terms indicate retrieval paths and cannot prove that the facts are correct.

| Setting | Default | Effect |
| --- | --- | --- |
| `RAG_TOP_K` | 4 | Return 1–8 passages. Very small limits can truncate a chain. |
| `RAG_MAX_HOPS` | 2 | Use 0, 1 or 2 expansion rounds after initial retrieval. |
| `RAG_JUDGE_MODEL` | blank | Uses `AI_MODEL` locally. Set another installed Ollama model tag or `off` for single-round hybrid search without scoring. |

The FTS5 table uses an in-memory SQLite connection protected by a thread lock. Deleting a document removes its indexed terms and vectors. If Ollama reports a missing embedding model, uploaded materials can still use BM25. Re-upload after installing the model to add vectors. An unavailable judge or malformed grades fall back to previously ranked results. Generation still requires the local chat model. Each judgment has a 20-second request timeout. The candidate excerpts and answer context each have a 2,400-character passage budget, so long or complex sources may lose detail.

### Grounded Generation

```text
retrieved excerpts + source metadata + user question
  → backend-controlled grounded prompt
  → Qwen3.5 4B
  → concise answer + structured source metadata
```

Only retrieved chunks are supplied to Qwen. When no passage survives retrieval and selection, generation is skipped and the API returns an insufficient-evidence response. Source metadata includes the filename, a PDF page number when available (otherwise chunk position), and a short excerpt.

## Learning Journal and Knowledge Flow

When automatic recording is enabled, successful Chat, Explain, and document answers are saved with the original question and any RAG source metadata. Users can mark important difficulties and export the selected records to PDF. [Learning Journal design and API](LEARNING_JOURNAL.md)

The same SQLite transaction queues a job for the saved entry. A worker waits for idle local inference capacity, then extracts structured knowledge with Qwen and uses BGE-M3 embeddings to find candidate matches. It persists topics, concepts, and supported relationships with journal evidence. [Knowledge Engine design and API](KNOWLEDGE_ENGINE.md)

The Knowledge Map reads stored topics and relationships through the knowledge APIs. Mind Map organizes concepts by topic and can show supported component branches. Knowledge Graph renders stored concept relationships. [Knowledge Map guide](KNOWLEDGE_MAP.md)

## State and Storage Model

| State | Owner | Lifetime |
| --- | --- | --- |
| Interface language | Browser `localStorage` | Until browser storage is cleared |
| Chat messages/context | Browser memory | Until page refresh |
| Explain result | Browser memory/DOM | Until page refresh |
| Quiz answer keys | FastAPI process dictionary | Until submission, discard, eviction or restart |
| Active plan, checklist, review cards and due times | Local SQLite | Across restarts |
| Recall draft and optional feedback | Browser memory | Temporary, cleared on reload |
| Preferred focus duration | Browser `localStorage` | Until cleared or changed |
| Countdown deadline or paused seconds | Browser `sessionStorage` | Same tab until completion or reset |
| Parsed documents | FastAPI process dictionary | Until deletion or restart |
| Chunks, embeddings and FTS5 index | Process memory and in-memory SQLite | Until deletion or restart |
| Journal entries and auto-recording preference | Local SQLite | Across restarts |
| Extraction jobs, topics, concepts, and relationship evidence | Local SQLite | Across restarts |
| Knowledge Map search, collapse, and dragged positions | Browser memory | Until page refresh |

The single-user app keeps one active plan. Task days start at 1 and task indexes start at 0. A stale plan ID or card revision returns HTTP 409. Review cards are independent of journal capture. AI feedback reads the first 2,000 question characters, first 4,000 reference characters and up to 2,000 draft characters. Short Qwen 3.5 feedback requests disable extended reasoning, with a retry using default settings on HTTP 400 or 422.

`review_events` stores the resulting card revision, rating and Unix timestamp. The app reads the last rating and seven-day counts per card. It creates the table on first connection without inferring prior ratings. The due queue prioritizes Forgot, then Unsure, with recent difficult attempts and due time breaking ties. Extra practice cannot delay the next review. Saving unchanged text preserves history and revision. Changing the text clears that card’s history, and deletion cascades. Draft text and targeted round membership stay in page memory.

## Security and Trust Boundaries

The application is designed for local processing, not as an absolute privacy or security guarantee.

- Generation, embeddings, document parsing, and retrieval use local services by default.
- `.env` is ignored; `.env.example` contains only safe local defaults.
- Uploads are size/type/content validated and kept in memory rather than written under user filenames.
- Document excerpts are marked as untrusted source material; backend prompts tell the model not to follow embedded instructions.
- Pydantic validates model-generated structured data before it reaches feature workflows.
- Frontend output uses safe DOM construction instead of executing AI-generated or uploaded HTML.
- Technical backend errors are mapped to user-facing codes instead of exposing tracebacks.

The app is designed for a single user on a loopback server. Anyone who can reach a publicly exposed instance can access the shared journal and knowledge data and use local inference resources. The application has no authentication, per-user storage, rate limiting, durable audit log, malware scanning, or OCR.

## Local / Zero-Paid-API Architecture

The default data path stays on the machine running the browser, FastAPI, and Ollama. The project has no paid AI API dependency, but installing Python packages and downloading models initially requires internet access. Hardware, storage, electricity, and any future hosting are outside that claim.

The public-demo tradeoff and production deployment requirements are documented in [DEPLOYMENT.md](DEPLOYMENT.md).
