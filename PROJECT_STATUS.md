# AI Study Assistant - Project Status

## Current Stage
Step 22 hybrid retrieval in the public browser edition

## December 13, 2026 browser deep search

- Published a [Deep search option](https://yushuaiyuan618-web.github.io/personal-portfolio/study/) in Materials. It runs BGE-M3 Q4_K_M, in-memory SQLite FTS5 BM25, reciprocal rank fusion, contextual SAG2 expansion and diversity selection in the visitor's tab. Local Qwen3 0.6B judges evidence. Browser answers are free to run without Ollama or a login. Puter is optional and uses the visitor's account for the final answer.
- Kept deep search opt-in because downloading both models requires about 835 MB. Verified the two GGUF files against the SHA-256 digests at the pinned revisions. Completed 4 MiB ranges can be reused. Verified 200 ranges on a cold run and zero model transfers with a warm browser cache.
- Edge followed the portfolio link and exercised the published JS, WebAssembly and real models on nine synthetic notes. The complete test supplied the verified model bytes locally through the browser test harness. Separate direct Hugging Face requests verified ranged delivery, caching and cancellation. A Chinese question retrieved an English photosynthesis passage. A two-expansion question recovered all three required notes and answered correctly, with one extra distractor in the four results. These cases are smoke tests.
- Verified the narrow layout, 73 Python tests, six JavaScript suites, script syntax and Python dependency consistency. See [deployment details](docs/DEPLOYMENT.md#deep-search-in-the-browser) for limits and privacy.

## December 12, 2026 hybrid retrieval

- Retained BGE-M3 and added temporary SQLite FTS5 BM25, reciprocal rank fusion and a local [SAG2 adaptation](docs/ARCHITECTURE.md#rag-pipeline). Local Qwen grades passages with context. No JEV account is needed. The source list preserves one entry per passage and shows the bridge term and search round.
- On the five synthetic cases in `tests/run_retrieval_live.py`, the previous vector-only code recovered all required passages or correctly returned no hits on 4/5 questions. Hybrid retrieval passed 5/5. The three-document case improved from one required passage to all three in the top four. This is a regression check, not an accuracy estimate or a comparison against JEV.
- On the test laptop, Qwen3.5 4B and BGE-M3 fit together on the GPU. A 9B quantized judge split across CPU and GPU and exceeded the 20-second timeout during cold loading. The judge defaults to the configured local chat model.
- Verified 73 Python tests, five JavaScript suites, syntax and dependency checks. Edge checked a real local three-document answer and bilingual source badges. The static edition uses JavaScript BM25 and bounded lexical expansion. Browser tests used controlled cloud responses to verify prompt contents and unselected file isolation.

## December 12, 2026 web AI release

- Reused nine frontend views on the public site with a browser request adapter. Added on-device Qwen3 0.6B and opt-in Puter cloud access. No owner API key, personal data, model weights or connection to a local machine are published.
- Verified real browser generation for Chinese chat, explanation, cited document answers, recall feedback, five graded questions, reload recovery and a saved 30-day plan. The small model sometimes duplicated questions. Device generation now works one question at a time, filters duplicates and bounds retries.
- Verified the Puter SDK and sign-in window. Authenticated cloud generation was exercised with controlled responses only. No visitor quota was used for a live signed-in test.
- Verified 63 Python tests and five JavaScript suites. Edge checked PDF upload, journal PDF download, knowledge map, separate browser contexts, document selection and mobile navigation. See [deployment notes](docs/DEPLOYMENT.md) for browser storage, provider costs and implementation differences.

## December 12, 2026 focus timer and portfolio

- Added preset and custom minutes/seconds, pause, resume, reset to preferred duration, refresh recovery and mobile or collapsed-sidebar access. The default remains 25 minutes.
- Published a [browser edition](https://yushuaiyuan618-web.github.io/personal-portfolio/study/) through the portfolio. It shares the timer and review UI with the local project, stores cards in the visitor’s browser, and includes a sample set, local launch link and setup guide. AI inference and the learner’s database stay local.
- Verified 63 Python tests and four JavaScript suites. Edge covered a 93-minute countdown with seconds, a two-second completion, reset, paused and running refresh, storage restrictions and English/Chinese mobile navigation. The live GitHub Pages check followed the portfolio link, practiced cards, created a card, reloaded, used the timer and returned to the portfolio.

## December 12, 2026 targeted practice update

- Reproduced three issues in an isolated Edge session. Four immediate successful ratings increased the interval from 2 to 16 days. Saving an unchanged card reset it to zero. A background refresh removed focus from the recall field.
- Early practice now preserves or shortens the next interval. Unchanged edits preserve the schedule. Current-card refreshes keep the active text field, and switching cards keeps separate drafts until rating, editing, deletion or page reload.
- Added local self-rating history, a rolling seven-day summary, priority for difficult due cards and bounded practice rounds for weak cards, saved mistakes and search matches. No historical ratings are inferred from existing schedules.
- Added literal search across journal questions and answers, with matching filtered PDF export and search terms kept out of URLs. Knowledge Map concept details can prefill an editable card or quiz setup.
- Short Qwen 3.5 review feedback now asks for a judgment, explanation and transfer question. The final local browser run returned Chinese feedback in 3.2 and 1.8 seconds on two short examples. Timing varies with load, model and hardware.
- Verified 63 Python tests, three JavaScript suites, frontend syntax and dependency consistency. Edge checks included 320px layouts in both languages, focused draft refresh, scoped rounds, quiz recovery and four saved mistakes from a live five-question quiz. A live answer from the sample notes was found by search and exported to a PDF containing its source filename. Concept actions used controlled map data. Browser tests used temporary SQLite copies.

## December 12, 2026 usability pass

- Tested the previous release in isolated Edge sessions. Found an upload blocking unrelated requests, inaccessible temporary documents after reload, lost quiz selections, missing quiz exit/navigation, vague offline errors, disappearing recall drafts and a mobile header that scrolled away when jumping to a question.
- Moved parsing and embedding to a worker thread. The document view lists ready files, collapses previews and restores per-tab exclusions. Temporary files still live only in the backend process.
- Added in-tab quiz recovery, progress navigation, a confirmed exit and targeted retries using only the previous round's mistakes. The server keeps up to 50 pending sessions. Public questions never contain the grading key.
- Quick tools now use the home input. Chat can start a fresh context. Plans show per-day counts and open at the next task. Review lists display 20 items at a time and search the full deck. A failed refresh keeps the current draft in the open page.
- Verified 58 Python tests, all three JavaScript suites, syntax checks and dependency consistency. Live local model checks covered a five-question quiz, restoring two selected answers, retrying four missed questions, and a Chinese answer grounded in the sample English notes. Edge downloaded the journal PDF and its extracted text included the source filename.
- Controlled Edge tests covered model unavailability, expired quizzes, restricted browser storage, a 30-day plan, a 65-card deck, chat context reset, and both languages at 320px. Temporary SQLite databases kept user records out of the tests.

## December 12, 2026 update

- Added bilingual Study Home with direct questions, working tool shortcuts, recent journal links, a desktop focus timer, due reviews and the next plan task.
- Added local review cards from Chat, Explain, grounded document answers, journal entries, missed quiz questions and manual entry. Cards support editing, deletion, search, optional recall drafts, local feedback and self-rated scheduling.
- Added one resumable 7/30-day plan, task-level progress and links from each day to Explain and Quiz. A failed generation leaves the saved plan intact.
- Added two tables in the existing SQLite database. Card revisions and plan IDs protect against stale writes. Cards are independent of journal capture and deletion. No new dependency or cloud service is required.
- Fixed multiline quiz options, two common JSON escape errors inside math, duplicate quiz questions, deterministic retries and an unsupported Markdown fence that could stall rendering.
- Verified 53 Python tests, three JavaScript suites, syntax checks and dependency consistency. Edge checks covered all nine views in both languages at 360px and desktop workflows using temporary databases. Live Qwen generated a Chinese binary search answer, five graded questions, a seven-day plan and feedback on an incomplete recall attempt. Browser checks also used controlled responses for repeatable UI scenarios.
- The README screenshot was captured from an isolated test database. User data and model files remain excluded from Git.

## Completed
- Git repository initialized
- GitHub remote configured
- Codex workflow configuration created
- Basic FastAPI backend structure created
- Basic static frontend structure created
- Root API endpoint created
- Responsive AI chat-style frontend interface created
- Frontend-only user message interaction created
- English and Simplified Chinese interface switching added
- Selected interface language is saved in the browser
- Existing frontend is served through FastAPI
- Chat and health API endpoints created
- Frontend displays temporary bilingual backend responses
- Loading and connection error states added
- Provider-aware AI service layer created
- Ollama Responses API integration created
- Local AI loading and error states added
- Local AI setup and architecture documented
- Current-session multi-turn conversation context added
- Chat history is validated as user and assistant messages only
- Frontend sends previous completed messages with each new chat request
- Ollama receives the latest 12 history messages plus the current message
- English and Simplified Chinese contextual follow-ups verified with Qwen3.5 4B
- Model input is limited to 3,000 characters while preserving recent context
- Default AI instructions now favor direct, concise answers and simple Unicode notation
- Empty Ollama responses retry once without duplicating the user message
- Ollama connection, model, timeout, empty-response, and generation errors are distinguished
- Assistant Markdown is rendered safely without a frontend dependency
- Dedicated Explain view added without replacing the existing Chat view
- Explain requests support Simple, Detailed, and With Example teaching styles
- English and Simplified Chinese Explain UI, loading, output, and error states added
- `/api/explain` validates one-shot explanation requests separately from chat history
- Explain mode uses the existing local Ollama and Qwen3.5 4B generation pipeline
- Explain output uses the existing safe Markdown renderer
- Dedicated bilingual Quiz view added with topic and Easy / Medium / Hard controls
- Local Qwen generates exactly 5 structured multiple-choice questions with 4 options each
- Generated quiz JSON is constrained by schema and validated with Pydantic before use
- `/api/quiz/generate` returns questions without answer keys or explanations
- Quiz answer keys are stored temporarily in process memory under random UUIDs
- `/api/quiz/submit` uses deterministic Python scoring and returns per-question explanations
- Completed quizzes are removed from temporary storage and cannot be submitted again
- Quiz loading, incomplete-answer, expired-session, result, and New Quiz states added
- Quiz state remains separate from Chat conversation history and Explain state
- English Easy, Medium, Hard and Simplified Chinese quiz generation verified with Qwen3.5 4B
- Existing multi-turn Chat and Explain endpoints passed live regression checks
- Dedicated bilingual Study Plan view added with learning goal, level, daily time, and duration controls
- Study Plan supports Beginner / Intermediate / Advanced and 7-day / 30-day plans
- `/api/study-plan` validates goals, levels, 15–480 daily minutes, durations, and language
- Local Qwen generates structured plan titles, overviews, and exactly 7 or 30 ordered daily entries
- Study Plan JSON reuses the Quiz JSON Schema flow and is validated with Pydantic before use
- Each validated day contains a focus, 2–5 tasks, an in-budget time estimate, and a daily outcome
- Study Plan loading, inline validation, failure, result, and Create New Plan states added
- Study Plan state remains separate from Chat, Explain, and Quiz state
- English and Simplified Chinese 7-day and 30-day plans verified with local Qwen3.5 4B
- Beginner and advanced plan behavior and daily time-budget behavior verified with local Qwen3.5 4B
- Health, static frontend, Study Plan API, Chat context, Explain, Quiz generation, and scoring passed HTTP regression checks
- Dedicated bilingual Documents view added with PDF, TXT, and Markdown upload support
- `/api/documents/upload` validates multipart uploads, file type, 10 MB size, encoding, and extracted content
- Local PDF text extraction and page counting use the pure-Python BSD-3-Clause `pypdf` library
- TXT and Markdown files support UTF-8, UTF-8 BOM, and normalized line endings
- Uploaded documents receive UUID document IDs and retain full extracted text in backend process memory
- Upload responses return safe metadata and a 3,000-character preview instead of full document text
- Up to 10 temporary documents are supported, with a 1,000,000-character extracted-text safety limit
- `DELETE /api/documents/{document_id}` removes temporary records and returns a controlled 404 when missing
- Document previews render as safe plain text; uploaded Markdown is never evaluated as HTML
- Scanned PDFs fail with a controlled message because OCR is intentionally not included
- Documents state remains separate from Chat, Explain, Quiz, and Study Plan state
- TXT, Markdown, two-page PDF, validation, preview, storage, multiple-record, and removal tests passed
- Existing Chat context, Explain, Quiz, and Study Plan endpoints passed live regression checks after Step 9
- Uploaded PDF, TXT, and Markdown documents are chunked and embedded locally when uploaded
- Local multilingual embeddings use Ollama with `bge-m3`; Qwen3.5 4B remains the answer-generation model
- Semantic text splitting uses bounded 1,200-character chunks with 180-character contextual overlap
- Document vectors use normalized NumPy `float32` arrays and exact in-memory cosine similarity
- `/api/documents/ask` validates questions and selected document IDs, embeds each query once, and retrieves the most relevant chunks
- RAG retrieval uses a top-k value of 4, a relevance threshold, and lightweight neighboring-chunk diversity
- Document answers are grounded in retrieved excerpts and return structured source metadata, including PDF page numbers
- English and Simplified Chinese document questions are supported, including Chinese questions over English source material
- Retrieved document text is isolated as untrusted source material so embedded instructions cannot override backend rules
- Unrelated questions return a controlled insufficient-evidence response instead of using general model knowledge
- Removing a document also removes its in-memory chunks and embeddings
- Real local RAG checks passed for TXT, Markdown, PDF, multiple documents, bilingual retrieval, grounding, prompt injection resistance, sources, and cleanup
- The viewport-bound application shell keeps the desktop sidebar visible while each main view scrolls independently
- Existing Chat context, Explain, Quiz, and Study Plan passed live regression checks after the Step 10 changes
- All modes now share consolidated textarea, segmented-control, primary-action, and secondary-action styling
- A compact bilingual mode selector keeps Chat, Explain, Quiz, Study Plan, and Documents accessible below 720px
- Desktop uses a stable sidebar/header and one active-view scroll region; mobile retains the same contained scrolling model
- Long quiz answers, study-plan content, filenames, metadata, and RAG sources wrap safely on narrow screens
- Explain and Quiz now show restrained bilingual inline validation for blank topics
- Documents now has a bilingual no-files empty state and lighter answer/source separation
- Chat auto-scroll waits for the browser layout pass so newly rendered messages remain reachable
- Focus visibility, semantic labels, native keyboard controls, disabled states, and mobile navigation were audited
- Repeated form, selector, and action CSS was consolidated; one unused translation and one dead selector were removed
- Thirty-day plans now request compact output so validated monthly JSON fits the local Ollama 4K context reliably
- Real local regressions passed for Chat context, Explain, Quiz scoring, a 30-day plan, TXT/PDF/MD indexing, bilingual RAG, sources, insufficient-context handling, and removal
- Steps 1–10 and the zero-cost Ollama, local embedding, and local retrieval architecture remain preserved

- README rewritten to present the implemented learning workflows, local-first stack, architecture, RAG pipeline, setup, engineering decisions, limitations, and future work
- Mermaid architecture diagrams and detailed API, state, trust-boundary, document-ingestion, and RAG documentation added
- Concise tester guide added with exact local setup commands, feature walkthroughs, troubleshooting, and bilingual checks
- Portfolio material added with a one-sentence description, three CV bullets, graduate-application paragraph, Chinese explanation, 60-second interview pitch, and eight technical interview questions
- Major open-source components, model/library roles, licenses, and project-specific engineering documented separately
- Current GitHub, Hugging Face Spaces, ZeroGPU, Docker Space, model-size, and local-distribution options researched using official sources and mature AI/RAG repositories
- Tester-friendly local distribution selected because current no-cost hosted options would require a paid compute-Space plan, distort the FastAPI/Ollama architecture, or provide unreliable CPU performance
- Public deployment intentionally deferred and production/public hosting requirements documented
- Original non-sensitive machine-learning sample notes added for immediate TXT ingestion and local RAG testing
- Lightweight Windows and POSIX startup helpers added without automatic installation or model downloads
- Lightweight GitHub bug-report template added for tester feedback without requesting sensitive data
- Dependency audit confirmed all eight direct requirements are used, non-duplicated, and consistent in the tested Python 3.12 environment
- Repository and reachable Git history scanned for high-confidence secrets, private keys, provider tokens, private local paths, and sensitive tracked artifacts; none were found
- Existing `.gitignore` confirmed to exclude local environments, `.env`, caches, build output, IDE settings, and operating-system junk without hiding source code
- Project-level license reviewed but intentionally left for the repository owner to select; major integrated components use permissive licenses
- Documentation checks passed for whitespace, local links, requested portfolio lengths, and eight interview questions
- Python compilation, JavaScript syntax, dependency consistency, configuration constants, and PDF/TXT/Markdown parsing checks passed
- Live FastAPI regression passed health/static frontend, multi-turn Chat, Chinese Explain, Quiz generation/scoring, validated 7-day Study Plan, document upload/indexing, local RAG sources, removal, and state cleanup
- One transient empty Qwen RAG response exercised the existing safe retry/error path; immediate focused service and HTTP-level RAG retries both passed
- Core application files, requirements, model configuration, local retrieval behavior, and frontend design remained unchanged in Step 12
- Final Quiz polish added locally vendored KaTeX 0.18.4 for safe inline and block mathematics without a CDN or paid service
- The existing DOM-based Markdown renderer now supports `$...$`, `\(...\)`, `$$...$$`, and `\[...\]` while excluding inline and fenced code
- Quiz questions, options, answers, and explanations now use the shared safe math-rendering path instead of displaying raw model notation
- Quiz generation now explicitly distinguishes average and instantaneous rates, self-checks calculations, aligns explanations with the canonical `correct_index`, and avoids ambiguous mathematical wording
- Pydantic validation now rejects control-character-corrupted or bare undelimited LaTeX commands and uses the existing safe structured-output retry rather than silently rewriting model answers
- Required KaTeX expressions, Markdown/code exclusions, deterministic 1 / 2 / 2.01 scoring, malformed notation rejection, static assets, Python/JavaScript syntax, and a live Qwen structured calculus quiz all passed

- Step 13 adds an independent bilingual Learning Journal mode in desktop and mobile navigation
- Successful Chat, Explain and RAG answers are captured in the backend with UUID, original question/answer, UTC timestamp, mode and RAG source metadata; failed and empty requests are excluded
- Local SQLite stores records and the auto-recording preference across restarts using parameterized SQL, short transactions and per-operation connections; database files and sidecars are ignored by Git
- Users can toggle automatic recording, expand answers, star/unstar important difficulties, filter by mark/local dates, sort by time, page through records, delete one record and confirm clearing all records
- Counts show total, regular and important records; marked titles and filled stars are red and normal titles remain neutral
- ReportLab provides local PDF exports for all records or the entire filtered selection, independent of list pagination, with a cover, counts, important-first sections, original Q&A, dates/modes, source filenames and page numbers
- A bundled Noto Sans SC static font with SIL OFL notice is subset-embedded for reliable offline Chinese, English and star rendering; FontTools is not a runtime dependency
- PDF model text is escaped before layout; browser answers reuse the existing safe Markdown/KaTeX renderer; recording failure warns without discarding a completed answer
- Fourteen Python integration/storage/PDF tests and five frontend DOM/translation/date/confirmation/layout-contract groups passed; a new process can read persisted records and settings
- An actual Uvicorn restart retained all three isolated live-test records and the disabled auto-recording preference; the test setting was restored afterward
- English and Chinese nine-page PDF fixtures and a six-page continuous-text/long-URL fixture passed extraction and page-position checks; rendered cover, red star/title, normal section and continuation samples were visually inspected
- Real local regressions passed Chat and multi-turn context, Chinese Explain, conceptual Quiz generation/submission, a validated 7-day Study Plan, TXT parsing, BGE-M3 indexing, grounded RAG/citations, document removal and automatic capture with mode isolation
- Step 13 changes: `app/main.py`, new `app/journal_service.py`, `app/journal_routes.py`, `app/journal_pdf.py`, frontend navigation/styles/integration and new `frontend/journal.js`, `assets/fonts/`, `requirements.txt`, `.gitignore`, `tests/`, `docs/LEARNING_JOURNAL.md`, `docs/OPEN_SOURCE.md` and this status file
- Python compilation, both JavaScript syntax checks, dependency consistency and Git whitespace checks passed; README and AI/embedding/parsing services remain unchanged, with no paid API or cloud storage introduced
- The user approved committing and publishing Step 13 to the existing GitHub repository on 2026-11-14

- Step 14 reuses the Step 13 SQLite journal and source IDs; no second copy of complete questions/answers is stored
- New `topics`, `concepts`, `concept_sources`, `concept_relations`, `relation_sources`, `knowledge_jobs` and `knowledge_schema` tables persist the local knowledge graph, evidence, schema version and processing state
- Successful Chat, Explain and RAG journal inserts atomically enqueue extraction; retained pre-Step-14 journal entries are backfilled once without changing text, IDs, dates or stars
- A lifespan-managed background thread waits for foreground AI requests to become idle, claims one durable job at a time and uses renewed leases to prevent stale or duplicate writes
- Qwen3.5 4B extracts 1-3 central concepts with definitions, aliases and keywords using the existing JSON Schema/Pydantic helper; a separate small structured decision selects the pair's application topic
- BGE-M3 and NumPy cosine search nominate up to three concept candidates; local Qwen must explicitly confirm identity, while uncertain concepts remain separate
- Merges retain the original canonical definition and every source-specific definition; bilingual aliases and original journal associations are preserved
- Five typed relationships are supported with source IDs, reasons and literal evidence; unknown endpoints, self-relations, unsupported quotes and prerequisite/component cycles are omitted
- Job APIs expose pending/completed/failed state, attempts and safe bilingual messages; failures retry up to three attempts and can be manually requeued without affecting the original AI answer
- Journal deletion cascades to jobs and evidence and removes unsupported graph data; a cancelled or stale in-flight job cannot recreate deleted records
- The Windows migration-test WinError 32 was caused by a test setup connection whose transaction context did not close the connection; explicit `contextlib.closing` fixed it without changing migration behavior or removing assertions
- The original migration test and an added WAL/SHM cleanup test passed independently and immediately unlinked their SQLite files on Windows; no cleanup exception was ignored
- All 38 Python tests and five existing frontend DOM regression groups passed, covering migration, source retention, conservative identity, failure/retry, lease recovery, concurrent claims, deletion, lifecycle and existing learning modes
- Real local Qwen/BGE-M3 verification passed all six required machine-learning questions, an English repeat, a Chinese repeat, background small-talk filtering and fresh-process graph persistence
- The final real-model run produced one Machine Learning topic and eight nodes; five core concepts remained distinct, Forward/Backward Propagation remained separate, and English/Chinese Gradient Descent reused one ID without overwriting its definition
- The real-model run retained one traceable `Backpropagation applied_in Gradient Descent` edge; its quote and interpretation were reviewed, while other proposed relationships without strict named-endpoint evidence were omitted
- Actual Chat responses were returned before queued extraction began; observed extraction times in the final six-question/repeat run were roughly 7-12 seconds per learning pair on this machine
- Additional real local HTTP regressions passed Chinese Explain, five-question Quiz generation and deterministic 5/5 scoring, a validated 7-day Study Plan, TXT parsing, BGE-M3 retrieval, grounded RAG/source metadata and document removal; Explain/RAG queued the original source IDs while Quiz/Plan created no journal rows
- Python compilation, dependency consistency and Git whitespace checks passed; the final change set contains only Step 14 backend integrations, modules, tests and documentation
- `docs/KNOWLEDGE_ENGINE.md` documents source research, SQLite design, processing/retry rules, all eight knowledge APIs, reproducible tests, manual acceptance and limitations
- Step 14 files: new `app/knowledge_models.py`, `knowledge_ai.py`, `knowledge_store.py`, `knowledge_service.py`, `knowledge_worker.py`, `knowledge_routes.py`; small integrations in `app/main.py` and `app/journal_service.py`; new knowledge tests/live runner and documentation
- No frontend, README, AI/RAG/document-parsing service, requirements or model defaults were changed; Step 14 adds no dependencies, paid API, cloud database or visualization

- Step 15 adds bilingual Knowledge Map navigation on desktop and the existing mobile mode selector, without replacing any learning mode
- Cytoscape.js 3.35.0 is pinned and served locally with its MIT LICENSE and SHA-256 provenance; Mind Elixir Core 6.0.1 was researched but not installed
- Mind Map uses the built-in breadthfirst layout: a distinct topic root, real topic membership and only unambiguous acyclic part_of sub-branches; actual branches can collapse/expand
- Knowledge Graph uses built-in CoSE with the five stored relation types, semantic arrows, symmetric non-arrow edges, localized labels and a restrained legend; no relations are invented
- Concept selection loads existing detail/relations APIs for definition, topic, bilingual aliases, keywords and unique related-concept count; no full journal tracing or editing was added
- Search locates names, aliases and keywords, reveals collapsed ancestors and cycles matches; native concept selection supports keyboard use, with zoom, Fit, Reset, pan and temporary node drag
- Existing topic/concept APIs are reused; a small read-only GET /api/knowledge/topics/{topic_id}/relations avoids per-node N+1 calls and returns only actual edges among the same ordered visible nodes
- Each view is bounded to 500 concepts and 2,000 internal edges with visible truncation/search-scope notices; no component hierarchy is inferred from a truncated edge set
- Topic/detail requests cancel stale results and time out after 20 seconds; empty topics/nodes, missing optional fields, API/library failure and retry paths have safe bilingual states
- The viewport shell and fixed sidebar/header are preserved; desktop details use a bounded panel and phone details stack below the canvas without document-level scrolling
- All 44 Python tests passed: the previous 38 engine/journal cases plus six read-only map API tests, including no graph mutation/no inference and dense-edge bounds
- Seven knowledge-map frontend groups passed with the actual vendored Cytoscape layouts; hierarchy, cycles/multiple parents, directions, collapse/reveal, search, bilingual text, stale requests, empty/errors, optional fields and library recovery are covered
- A 500-node headless CoSE smoke and library-failure recovery completed in about 0.8 seconds on this machine; original five Journal frontend regression groups remain passing
- Actual Edge browser acceptance used an isolated backup of the successful Step 14 real Qwen/BGE-M3 SQLite corpus: Machine Learning, eight nodes covering all six required questions, and the one saved Backpropagation applied_in Gradient Descent edge
- Browser checks passed modes, actual node click/details, alias search, zoom/Fit/Reset, temporary node drag, canvas pan, topic-root collapse, bilingual UI/legend and SQLite reload; no demo data was substituted
- Desktop and 320px/~354px CSS-width mobile checks passed all seven navigation modes, fixed header/sidebar behavior and mobile stacked details; existing Chat/Explain/Quiz/Plan/Documents draft inputs survived map switching
- Separate isolated browser servers verified English/Chinese empty and 503/retry states; deeper part_of branches and multiple-topic isolation use clearly identified test fixtures because the real corpus has one topic and no component edges
- Python compilation, three JavaScript syntax checks, 109 unique HTML IDs, balanced HTML/CSS structure, seven local asset paths, dependency consistency and Git whitespace checks passed
- Step 15 files: frontend navigation/styles/integration, new knowledge-map.js and vendored Cytoscape files; small read-only additions to knowledge_routes.py/knowledge_store.py; map API/frontend tests, isolated browser helper, knowledge-map guide and updated engine/open-source documentation
- README, requirements, SQLite schema, Qwen extraction, BGE-M3 identity, original AI/RAG/parsing services and model defaults remain unchanged; no paid API, cloud storage, framework or Step 16 functionality was added

## In Progress
- None

## Next Step
- Evaluate review usefulness and timing with learners using `docs/TESTER_GUIDE.md`.

## Important Decisions
- Development will be incremental.
- Each major completed step should be committed to Git.
- Secrets must never be committed.
- The backend uses Python and FastAPI.
- The frontend uses HTML, CSS, and vanilla JavaScript.
- Step 2 was frontend-only; Step 3 connects it to FastAPI without AI functionality.
- Language switching uses a simple JavaScript translation object and localStorage.
- Step 3 uses deterministic responses and does not include an AI model.
- Step 4 defaults to local Ollama with the Qwen3.5 4B model.
- The OpenAI Python SDK communicates only with the configured local Ollama URL.
- The frontend and `/api/chat` contract remain independent of the AI provider.
- Conversation memory exists only in the current browser page session.
- Only successful user and assistant messages become conversation context.
- Model context is capped at the latest 12 messages and 3,000 input characters without tokenizer dependencies.
- Conversation history is not stored in a database, server session, or browser storage.
- The backend retries only empty model output and reuses the same non-duplicated model input.
- Frontend Markdown rendering uses DOM text nodes instead of injecting model-generated HTML.
- Explain mode is intentionally one-shot and does not read or modify Chat conversation history.
- Explanation style and language are enforced through backend-controlled tutor instructions.
- Chat and Explain share the same local model configuration, retry behavior, and typed error handling.
- Quiz generation uses Ollama's OpenAI-compatible JSON Schema response format plus Pydantic validation.
- Quiz generation disables model thinking, uses deterministic settings, and retries malformed structured output once.
- Quiz sessions use a small process-memory dictionary; server restarts invalidate unfinished quizzes.
- Correct answers and explanations remain backend-only until the quiz is submitted.
- Multiple-choice scoring is deterministic Python logic and does not make a second AI request.
- Study Plan generation reuses the Quiz structured-output helper instead of adding another Ollama client.
- Study Plan prompts and validation enforce the selected level, exact duration, and daily time ceiling.
- The browser saves a validated generated plan through a separate API and retains one active plan across restarts.
- Study Plan rendering uses DOM text content and never injects AI-generated HTML.
- Document parsing is fully local and is intentionally separate from `ai_service.py`.
- Research compared pypdf, PyMuPDF, and pdfplumber; pypdf was selected for its light pure-Python dependency, permissive license, and sufficient plain-text extraction.
- Hugging Face components were not added because its experimental PDF dataset support wraps pdfplumber and adds unnecessary weight for simple extraction.
- Uploaded files are processed from bounded in-memory bytes and are not saved using user-controlled paths.
- Full document text and its RAG index remain in process memory only; restarting FastAPI intentionally clears both.
- Temporary documents are limited to 10 files, 10 MB per upload, and 1,000,000 extracted characters each.
- Research compared `bge-m3`, `nomic-embed-text-v2-moe`, and `multilingual-e5-large`; `bge-m3` was selected for strong English and Chinese support through the existing local Ollama runtime.
- `semantic-text-splitter` preserves natural text and Markdown boundaries without adding a large framework.
- NumPy exact cosine search is intentionally used instead of FAISS or a vector database because Step 10 stores at most 10 temporary documents.
- Document embeddings are created once at upload time in batches; each question creates only one new query embedding.
- RAG uses `RAG_TOP_K=4` by default and a conservative similarity threshold to avoid unsupported answers.
- Only retrieved chunks, not complete documents or normal Chat history, are sent to Qwen for each Documents question.
- Documents questions are one-shot and remain isolated from AI Chat, Explain, Quiz, and Study Plan state.
- Mobile navigation uses the existing view-switching function through a native select instead of adding a drawer or framework.
- All main modes share one active-view scrolling rule while the document root, app shell, sidebar, and main column remain non-scrolling.
- New Quiz and Create New Plan are secondary actions; generation, submission, upload, and document questions remain primary actions.
- Compact 30-day generation changes output length only; the existing schema, validation, level, duration, and time-budget behavior remain unchanged.
- Step 12 uses GitHub as the source/distribution home and prioritizes accurate local tester instructions over a low-quality hosted demo.
- Hugging Face deployment was deferred because current Docker/Gradio compute-Space creation is not a truly zero-paid-plan path and free/static alternatives cannot represent the existing application.
- Startup helpers only locate the project virtual environment and start Uvicorn; they never install software, alter the system, or download model files.
- `requirements.txt` remains a short list of direct dependencies without arbitrary pin changes; the tested Python/package versions are recorded through the review rather than adding an unverified cross-platform lock.
- No project-level license was added automatically because licensing original code is an owner/legal decision; third-party licenses are documented independently.
- Step 12 introduces no deployment container, hosted inference provider, paid API, database, authentication, or new product mode.
- KaTeX is served locally with its MIT license; untrusted model math uses `trust: false`, bounded size/expansion, and safe text fallback.
- Learning Journal is a separate single-user local archive; it does not restore or inject persisted records into Chat conversation memory or the document retrieval index.
- Auto-recording defaults to on and its preference is persisted in SQLite. Existing records are not removed when it is switched off.
- PDF exports preserve original Markdown/LaTeX as readable source text; browser journal answers retain rendered Markdown/math. PDF generation never invokes the AI.
- Step 13 adds ReportLab as the only direct runtime dependency and uses Python's built-in SQLite instead of an ORM or database server.
- The Knowledge Engine is backend-only and source-driven; disabling new journal capture also prevents new extraction jobs, while retained records remain available to the engine.
- Topic classification follows the pair's application context; sharing a topic never authorizes merging two concepts.
- Concept merges require a local Qwen identity decision, not a cosine threshold alone. Definitions and relationship evidence remain associated with their journal sources.
- Knowledge jobs and graph writes use the same local SQLite file, atomic transactions, bounded retries and lease-token checks; no agent framework or external queue service was added.
- Knowledge Map is a read-only projection, not a second knowledge store. Topic membership never implies a knowledge relationship, and dragged positions/collapse state are not persisted.
- Cytoscape's built-in layouts cover both map modes without extensions, npm tooling, runtime CDN access or a new frontend framework.

## Known Issues
- Knowledge Map displays one topic at a time and caps its visible subset at 500 concepts/2,000 internal edges; search covers loaded nodes only, and cross-topic edges are not drawn. Dense graphs may require zoom/search.
- The real Step 14 corpus has no part_of edge, so deeper component-branch behavior is verified with isolated fixtures rather than claimed as real-model output. Stored content is not automatically translated by the bilingual UI.
- Model extraction/classification is probabilistic. Conservative matching can leave duplicates and strict source checks can omit valid relationships; the real six-question corpus retained only one directly supported edge.
- Background inference shares local hardware and cannot preempt an already-running Ollama call. A single Uvicorn process is recommended; foreground-idle accounting is process-local.
- Knowledge extraction bounds each model input to 800 question characters, 2,200 answer characters and 12 existing topics; nodes have one primary topic, and incompatible embedding configurations fail safely pending a future reindexing tool.
- The journal PDF download was checked with a sample document answer. The wider manual walkthrough remains in `docs/TESTER_GUIDE.md`.
- AI feedback may be wrong and uses bounded card excerpts. Ratings are chosen by the learner. Recall drafts and feedback are temporary.
- The public browser edition and local SQLite edition keep separate decks. Browser AI quality, speed and availability depend on the selected model, network and device.
- A project-level license has not yet been selected; original code is not automatically available for reuse until the repository owner adds one.
- Local quiz generation took roughly 10–20 seconds in warm-model tests and may be slower after a cold start.
- Local 30-day Study Plan generation took roughly 60 seconds in the latest warm-model test and may be slower after a cold start.
- A quiz can resume in the same tab while the backend retains its session. Submitted results are page-local. Restarting FastAPI clears unfinished attempts.
- Only one plan is stored. The current deck is loaded in full for local search and scheduling.
- Uploaded documents are intentionally lost when the FastAPI process restarts.
- RAG chunks and embeddings are intentionally lost when the FastAPI process restarts and are rebuilt only by uploading documents again.
- The first `bge-m3` embedding or Qwen answer after a cold start may take longer while Ollama loads the model.
- Scanned/image-only PDFs are unsupported because Step 9 does not include OCR.
