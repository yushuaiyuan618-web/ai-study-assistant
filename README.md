# AI Study Assistant

AI Study Assistant is a bilingual learning app with a tutor, quizzes, study plans, document Q&A, a learning journal and an interactive knowledge map. Use the web edition without installing software or run the FastAPI and Ollama edition locally.

[打开网页版 · Try the web edition](https://yushuaiyuan618-web.github.io/personal-portfolio/study/) · [个人作品集 · Portfolio](https://yushuaiyuan618-web.github.io/personal-portfolio/) · [Run the full app locally](#quick-start)

**网页版已开放 AI 功能**。从个人作品集进入后可以直接提问。第一次使用时选择「浏览器 AI」或「云端 AI」。无需安装 Ollama。两种模式都能使用问答、讲解、测验、计划、资料问答和复习点评，学习记录与本机版分开保存。

- **资料深度检索** 在「学习资料」上传并勾选文件，打开「深度检索」再提问。浏览器本机模式免费、免登录、无需安装 Ollama。首次需从 Hugging Face 加载约 835 MB 模型（BGE-M3 约 438 MB、Qwen3 约 397 MB），推荐电脑和 Wi-Fi。默认保留快速关键词检索，避免自动下载。
- **浏览器 AI** 免登录，首次从 Hugging Face 下载约 397 MB 的 Qwen3 0.6B 模型。建议使用新版桌面浏览器和 Wi-Fi。回答速度和缓存取决于设备、网络及浏览器支持。小模型可能答错或生成质量不稳定的题目。
- **云端 AI** 需要登录 Puter。发送的内容包括当前问题以及相关对话、卡片或资料片段。消耗访客自己的额度或余额，使用前请阅读 [Puter 计费说明](https://docs.puter.com/user-pays-model/)。请勿提交敏感信息。
- **存储** 由浏览器管理。共用设备上的同一浏览器配置可能显示之前的记录，清除网站数据会丢失进度。网页版资料检索、知识地图和 PDF 导出与桌面版有差异，详见 [部署说明](docs/DEPLOYMENT.md)。

The web edition offers on-device [Qwen3 0.6B](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF) through [wllama](https://github.com/ngxson/wllama) with a first-use download of about 397 MB. Optional [Puter cloud AI](https://docs.puter.com/user-pays-model/) uses the visitor’s account and quota. Choose it only if you agree to send your prompts and relevant context to the provider.

![Study Home showing a binary search plan and five cards due for review](docs/study-home.png)

## What's new · December 12, 2026

**自定义专注时长**　在电脑左下角选择「设时长」，手机版或收起侧栏时点顶部计时图标。选择 15、25、45、60 分钟，或自行输入分钟和秒数。可以只保存时长，也可以立即开始。刷新同一标签页可恢复计时，重置会回到所选时长。

**Custom focus sessions.** Choose **Set time** in the sidebar or tap the timer in the compact header. Enter minutes and seconds, with a minimum of one second. Saving a different duration resets the session. The browser remembers the preferred duration and restores running or paused sessions in the same tab when storage is available.

**自主学习更新**　在首页输入一次主题，就能带到讲解、测验、计划或资料问答。测验支持刷新续答、定位漏题和只练错题。复习时可以先用自己的话作答，再看 AI 点评和参考答案。计划按天折叠，自动展开第一个未完成的学习日。

**针对性复习**　在复习卡片里选择「巩固薄弱点」，只练上次选了「忘了」或「模糊」的卡片。也可以重练收藏的错题，或搜索一个知识点后只练匹配的卡片。提前答对不会推迟下次复习。学习记录支持搜索问题和回答、导出匹配的记录。点开知识地图里的概念，可以直接制作卡片或准备测验。

1. **Start on Study Home.** Enter a topic and choose a tool to prefill its form, or press Enter to ask in Chat. Use **New chat** to clear conversation context without affecting the journal.
2. **Practice a concept.** Choose **Quiz me** below an answer or plan day. **Continue quiz** resumes an interrupted attempt. After submission, **Retry missed questions** reuses just those questions without calling the model. **Save mistakes** copies them into your deck, skipping identical cards.
3. **Recall before revealing.** Write an answer in **Review Cards**. Optionally choose **Check my reasoning** for feedback and a follow-up question. Reveal the answer and rate your recall. For a due card, Forgot schedules another try in ten minutes, Unsure in one day, and Got it in two days or twice the previous interval, up to 90 days. Early practice can bring the date forward but never postpones it.
4. **Pick up tomorrow.** The app stores one active plan and opens the first unfinished day. Creating a replacement asks for confirmation and keeps your old plan until the new one saves. Review cards are separate copies. Deleting a journal entry leaves its saved cards intact.

Manual cards, self-rating and saved checklists work without a running model. AI feedback is optional and can be wrong. The app keeps recall drafts and feedback out of the journal and does not use them to grade cards automatically.

Choose **Focus on weak cards** for cards last rated Forgot or Unsure, **Saved mistakes** for saved quiz questions, or **Practice matches** after searching your deck. Each round stops after those cards. The seven-day summary counts self-ratings on current cards, including extra practice. Older cards keep their existing dates and start accumulating ratings after the upgrade. Changing a question or answer resets its schedule and ratings. Deleting a card removes its ratings.

## Why I Built This

This project explores practical AI in education beyond generic chat. It combines focused learning workflows with local model inference, safe structured outputs, and document-grounded question answering. The architecture also provides a compact way to learn the engineering behind local LLM applications and RAG while keeping the system understandable enough to inspect end to end.

## Features

- **AI Chat** — English and Simplified Chinese conversations with recent multi-turn context.
- **Explain** — one-shot explanations in Simple, Detailed, or With Example styles.
- **Quiz** — five AI-generated multiple-choice questions with Easy, Medium, or Hard difficulty, validated structure, deterministic Python scoring, and explanations.
- **Study Plan** — personalized, validated 7-day or 30-day plans based on a goal, current level, and daily time budget.
- **Documents** — local extraction and preview for PDF, UTF-8 TXT, and Markdown files.
- **Local RAG** — BGE-M3 and BM25 find evidence across selected documents. Follow the related names and identifiers in the source list.
- **Learning Journal** — automatically saves successful Chat, Explain, and document Q&A in local SQLite. Search questions and answers, filter by date or star, and export all or matching records to PDF with English and Chinese support.
- **Knowledge Engine** — extracts concepts and supported relationships from recorded Q&A in the background, organizes concepts by topic, and links them to journal entries.
- **Knowledge Map** — explore each topic in Mind Map or Knowledge Graph view. Search concept names, aliases, and keywords, inspect definitions and relationships, and use zoom and pan to navigate.

The interface and generated content can switch between English and Simplified Chinese.

## Desktop edition

The desktop configuration runs on the learner’s computer.

- **Generation:** Ollama with `qwen3.5:4b`
- **Embeddings:** Ollama with `bge-m3`
- **Retrieval:** BGE-M3 cosine similarity, SQLite FTS5 BM25, and SAG2 multi-hop expansion
- **Document processing:** local PDF/TXT/Markdown parsing

No OpenAI, Claude, or Gemini API key is required. The OpenAI Python SDK is used only as an OpenAI-compatible client pointed at the loopback Ollama endpoint; it does not contact OpenAI in the default configuration. Model downloads, suitable hardware, electricity, and an internet connection for initial setup still have real-world costs.

## Architecture

```mermaid
flowchart LR
    Browser[Browser<br/>HTML, CSS, Vanilla JS] -->|HTTP / JSON| API[FastAPI API]
    API -->|review cards and plan progress| SQLite

    API --> AI[AI Service]
    AI -->|generation| Qwen[Ollama<br/>qwen3.5:4b]

    API --> Docs[Document Service]
    Docs --> Parse[PDF / TXT / MD parsing]
    Parse --> RAG[RAG Service]
    API --> RAG
    RAG --> Split[Semantic chunking]
    Split --> BGE[Ollama<br/>BGE-M3 embeddings]
    BGE --> Index[In-memory NumPy index]
    Index --> RAG
    Split --> Lexical[SQLite FTS5]
    Lexical -->|BM25| RAG
    RAG -->|SAG2 expansion| Lexical
    RAG -->|grounded context| AI

    API -->|successful learning answers| Journal[Learning Journal]
    Journal -->|entries and extraction jobs| SQLite[(Local SQLite)]
    SQLite -->|queued questions and answers| Worker[Background knowledge worker]
    Worker --> AI
    Worker --> BGE
    Worker -->|concepts, topics, and relations| SQLite
    API -->|read journal and knowledge data| SQLite

    Qwen -->|answer or structured data| API
    API -->|result and source metadata| Browser
```

The frontend owns view state and current chat context. FastAPI validates requests and separates AI generation, document parsing, retrieval, journal storage, and knowledge extraction into focused services. Quiz sessions and document indexes live in process memory. Journal entries, preferences, extraction jobs, and the resulting knowledge graph persist in the local SQLite database.

For a deeper explanation, see [Architecture](docs/ARCHITECTURE.md).

## RAG Pipeline

The local edition pairs normalized BGE-M3 vectors with SQLite FTS5. Exact identifiers and Chinese character pairs can find a passage even when its cosine score is low. A local adaptation of [SAG2](https://github.com/Zleap-AI/SAG-Benchmark/tree/bb7f82751ba1576219f9d9ebd021128603d130c3/sag2) uses Qwen to judge evidence, then searches up to twice more for connections in the selected materials. For example, a project code can lead to a researcher's name and then to a third note about their university.

The source list preserves the passage numbers given to the answer model. A badge identifies the search round and the term that connected a later passage. Check the original text when accuracy matters. Uploaded documents and both search indexes are temporary. The learning journal can retain excerpts from saved answers.

Run `python tests/run_retrieval_live.py` with Ollama running for a five-question synthetic check. See the [retrieval design](docs/ARCHITECTURE.md#rag-pipeline) for model settings, failure modes and differences from upstream. The [browser edition](docs/DEPLOYMENT.md) keeps quick keyword search as the default. Turn on **Deep search** in Materials for quantized BGE-M3, SQLite FTS5 BM25 and SAG2 with local Qwen evidence scoring. Both models together require approximately 835 MB on first use.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript, locally bundled KaTeX and Cytoscape.js |
| Backend / validation | Python, FastAPI, Pydantic |
| Local generation | Ollama, Qwen3.5 4B |
| Local embeddings | Ollama, BGE-M3 |
| Retrieval | semantic-text-splitter, NumPy, SQLite FTS5, SAG2 adaptation |
| Document parsing | pypdf, local UTF-8 text parsing |
| Journal, knowledge, review and plan storage | SQLite via Python's `sqlite3` |
| Journal PDF export | ReportLab and an embedded Noto Sans SC font |
| Model client | OpenAI Python SDK against local Ollama only |
| Development server | Uvicorn |

## Project Structure

```text
app/
├── main.py               # FastAPI routes and request validation
├── ai_service.py         # Ollama generation, embeddings, prompts, and AI errors
├── document_service.py   # Safe PDF/TXT/MD parsing and temporary documents
├── rag_service.py        # Chunking, indexing, retrieval, and source metadata
├── keyword_index.py      # Temporary FTS5 index and bilingual tokenization
├── sag2.py               # Rank fusion, contextual expansion and source diversity
├── journal_*.py          # Journal routes, storage, and PDF export
├── study_routes.py       # Review scheduling and plan progress
└── knowledge_*.py        # Background extraction, storage, and read APIs
frontend/
├── index.html            # Semantic application views
├── style.css             # Responsive product layout
├── script.js             # Bilingual UI, API calls, state, and safe rendering
├── journal.js            # Journal controls and PDF export
├── study.js, study.css   # Study Home and shared actions
├── focus.js              # Custom focus duration and countdown recovery
├── review.js, plan.js    # Recall practice and task checklists
├── practice.js           # Quiz navigation and in-tab recovery
└── knowledge-map.js      # Mind map and knowledge graph interactions
web/                      # Browser inference, local storage and Pages export
docs/                     # Architecture, testing, deployment, and portfolio notes
examples/                 # Non-sensitive sample material for RAG testing
tests/                    # Python and JavaScript feature checks
requirements.txt          # Direct Python runtime dependencies
.env.example              # Safe local configuration template
```

## Quick Start

### Prerequisites

- Git
- Python 3.12 recommended, with SQLite FTS5 enabled
- [Ollama](https://ollama.com/download)

The current Ollama model files are approximately 3.4 GB for Qwen3.5 4B and 1.2 GB for BGE-M3 before runtime overhead. Inference speed depends on the local CPU/GPU and available memory.

### 1. Clone and create an environment

```bash
git clone https://github.com/yushuaiyuan618-web/ai-study-assistant.git
cd ai-study-assistant
python -m venv .venv
```

Activate it on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Or on macOS/Linux:

```bash
source .venv/bin/activate
```

Install the Python dependencies:

```bash
python -m pip install -r requirements.txt
```

### 2. Prepare Ollama

Ensure Ollama is running, then download both required models:

```bash
ollama pull qwen3.5:4b
ollama pull bge-m3
```

If the Ollama application did not start its service automatically, run `ollama serve` in a separate terminal.

### 3. Configure the application

Copy the safe local template:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS/Linux
cp .env.example .env
```

The defaults already select local Ollama, `qwen3.5:4b`, `bge-m3`, and retrieval top-k 4. Do not commit `.env`.

### 4. Start the application

```bash
python -m uvicorn app.main:app --reload
```

You can also use `start.bat` on Windows or `sh start.sh` on macOS/Linux. These helpers only start FastAPI; they do not install software or download models.

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). The health endpoint is [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health).

## Two-Minute First Run

1. In **AI Chat**, ask: `Explain gradient descent simply.`
2. In **Quiz**, use the topic: `Python lists`.
3. In **Documents**, upload `examples/sample_study_notes.txt`.
4. Ask: `Why should the validation set be separate from the test set?`
5. Confirm that the answer includes a **Sources** section referring to the sample file.

For a shorter tester-focused walkthrough, see [Tester Guide](docs/TESTER_GUIDE.md).

## Build Your Knowledge Map

1. In **Learning Journal**, leave automatic recording enabled. Ask a focused learning question in **AI Chat**, **Explain**, or **Documents** and confirm that the answer appears in the journal.
2. Star the entry to mark it as an important difficulty. Choose an export scope and select **Export PDF** to save a local copy.
3. Give the background worker time to process the recorded answer. Open **Knowledge Map**, click **Refresh data**, and select a topic after one appears.
4. Switch between **Mind Map** and **Knowledge Graph**. Select a concept to inspect its definition, or search for a concept by name, alias, or keyword.

The map starts empty. Background extraction uses the same local models as the learning modes, and graphs show relationships supported by the recorded material. [Knowledge Map Guide](docs/KNOWLEDGE_MAP.md)

## Engineering Decisions

- **Ollama** keeps inference local and exposes a stable API without coupling the frontend to a model runtime.
- **Qwen3.5 4B** provides a practical local size and bilingual capability for this portfolio scope.
- **BGE-M3** supplies multilingual embeddings for English/Chinese retrieval.
- **NumPy retrieval** is easier to inspect than a vector database and is sufficient for the deliberate 10-document in-memory limit.
- **FastAPI and Pydantic** keep API contracts and untrusted structured model output explicit.
- **Vanilla JavaScript** keeps the learning UI lightweight and makes state transitions visible without a framework.
- **Storage by feature** keeps uploaded documents and their search indexes temporary, while SQLite persists the journal and knowledge graph across restarts.

## Open Source and Project-Specific Work

The project intentionally integrates mature open-source tools rather than claiming to create the underlying models or libraries.

**Reused:** Ollama, Qwen3.5, BGE-M3, FastAPI, pypdf, semantic-text-splitter, NumPy, the OpenAI-compatible Python client, SQLite, ReportLab, KaTeX, and Cytoscape.js.

**Project-specific engineering:** bilingual learning workflows, bounded chat context, structured output validation, deterministic grading, local RAG with citations, journal capture and PDF export, durable knowledge extraction, and two interactive views of the stored graph.

See [Open-Source Acknowledgements](docs/OPEN_SOURCE.md) for licenses and links.

## Current Limitations

- The desktop edition uses Ollama. Install BGE-M3 to enable multilingual vector search. Speed depends on the learner's hardware.
- Refreshing clears chat context and recall drafts. The same tab can resume a timer, quiz and document selections when browser storage is available. FastAPI keeps up to 50 recent quiz sessions and 10 temporary documents in memory. Restarting it clears both. Cards, the current plan, journal and extracted knowledge stay in `data/learning_journal.sqlite3`.
- PDF support extracts embedded text only; scanned/image-only PDFs require OCR, which is not included.
- Uploads are limited to PDF, UTF-8 TXT, and Markdown, with at most 10 temporary documents of 10 MB each.
- Retrieval uses an exact in-memory search and has not been benchmarked for production-scale corpora.
- Knowledge extraction depends on the local model and can miss concepts or relationships. The map shows one topic at a time, up to 500 concepts and 2,000 relationships within that topic.
- Generated learning content can still be incorrect and should be reviewed for high-stakes study.
- The public edition stores data in the browser. Its smaller model can judge passages differently from the desktop model. It has no cross-device account sync.

## Future Work

- Persistent document storage and indexes
- OCR and additional study-material formats
- Retrieval evaluation, reranking, and larger-corpus indexing
- Automated quality benchmarks for learning content and RAG grounding
- Adaptive learning analytics based on validated study activity

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Tester Guide](docs/TESTER_GUIDE.md)
- [Learning Journal and PDF Export](docs/LEARNING_JOURNAL.md)
- [Local Knowledge Engine](docs/KNOWLEDGE_ENGINE.md)
- [Interactive Knowledge Map](docs/KNOWLEDGE_MAP.md)
- [Deployment Research](docs/DEPLOYMENT.md)
- [Open-Source Acknowledgements](docs/OPEN_SOURCE.md)
- [Portfolio and Interview Material](docs/PORTFOLIO.md)

## License Status

A project-level license has not yet been selected. Until the repository owner adds one, the original project code is not automatically licensed for reuse. Third-party projects and models retain their own licenses; see [Open-Source Acknowledgements](docs/OPEN_SOURCE.md).
