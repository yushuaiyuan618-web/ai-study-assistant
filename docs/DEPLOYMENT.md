# AI Study Assistant - Deployment and Sharing

## Current web edition · December 13, 2026

The [portfolio](https://yushuaiyuan618-web.github.io/personal-portfolio/) links to [AI Study Assistant](https://yushuaiyuan618-web.github.io/personal-portfolio/study/). GitHub Pages hosts the browser app. Visitors can choose an AI when asking their first question or from the toolbar. There is no shared FastAPI server or public connection to the author’s machine.

- **Free cloud** uses the [public Space](https://huggingface.co/spaces/yushuaiyuan618/ai-study-assistant-rag). No login or model weights are required on the device. The browser sends only the current task and relevant history, cards or excerpts, except that deep search sends all selected text for embedding. Do not send sensitive data. The app has no server-side chat database. Requests go through Hugging Face infrastructure and may be logged by the provider. Cancelling stops the browser waiting but may leave an accepted job running.
- **Capacity** is shared. The [ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu) queue serves Qwen3-4B-Instruct-2507. If it reports quota exhaustion, the client uses Qwen3 1.7B Q4_K_M on CPU in the same Space and waits 15 minutes before trying GPU again. The toolbar shows the requested model. CPU jobs can take longer and results may differ. Connection failures, queue saturation or sleep can interrupt requests. No other service is contacted automatically.
- **Browser** loads the [Qwen3 0.6B Q4_K_M model](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF) with [wllama](https://github.com/ngxson/wllama). The first request downloads about 397 MB. Caching depends on browser storage. A modern desktop browser, WebAssembly support and sufficient memory are recommended. On a slow connection, first use may take several minutes. The model can produce incorrect or incomplete output.
- **Optional Puter** loads [Puter.js](https://docs.puter.com/AI/chat/) only after the visitor chooses that option. The visitor signs in to Puter and uses their [own quota or balance](https://docs.puter.com/user-pays-model/). Requests include the current prompt and relevant history, selected text excerpts or the card and attempt. Cancellation can discard a response but cannot guarantee billing stops for submitted cloud requests. There is no automatic fallback from the device to the cloud.
- **Privacy** depends on the browser profile and origin. Cards, journal and plan use local storage. Quiz and document state use tab storage with a temporary fallback. An answer saved in the journal can contain source excerpts even after removing a file. Clearing site data loses progress. Shared browser profiles do not separate different people. Do not submit private materials on shared devices.

### Deep search in the browser

Open **Materials**, select files and ask a question. Deep search starts enabled for new visitors. No AI request or weight download runs until the visitor chooses a provider. The current tab remembers the search preference. Turn it off for quick keyword search. With Puter, deep search still uses both device models and sends the final question and excerpts to Puter.

- In free cloud mode [BGE-M3](https://huggingface.co/BAAI/bge-m3) runs on the Space CPU. The browser submits the question and uncached passages in batches of up to 64. The original file, filenames and unselected documents are excluded. Qwen3 1.7B grades evidence on CPU. GPU quota is reserved for generating answers.
- In device and Puter modes [BGE-M3 Q4_K_M](https://huggingface.co/smarttasks/bge-m3-GGUF/tree/7d4d760abf2b6b40143aa5b1467d89f9488d90d3) supplies 1,024-dimensional normalized CLS vectors. The quantized encoder adds 438 MB to the 397 MB [Qwen3 model](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b). Both run through the existing wllama WebAssembly runtime. Expect higher working memory requirements than download size. Long documents and mobile devices may be slow.
- No owner API key or browser extension is required. Device inference needs access to Hugging Face on first use. The loader reuses compatible wllama weights, otherwise downloads pinned files in 4 MiB ranges and checks each response range and length. Completed ranges can be reused after cancellation when Cache Storage is available. Browser quotas, private sessions and clearing site data can cause additional downloads.
- Each question uses selected chunks only. Vectors are reused in memory until file deletion or page reload. A temporary SQLite WebAssembly FTS5 database ranks passages with BM25 and closes after selection. Reciprocal rank fusion combines lexical and dense ranks. The [SAG2 adaptation](ARCHITECTURE.md#retrieval) interleaves expansion results, rescores candidates with the selected Qwen3 judge, diversifies results with DPP and retains evidence paths. The application computes link numbers from the retrieved passages. A link indicates shared text and does not guarantee factual support.
- Both web judges are smaller than desktop Qwen3.5 4B and can keep distractors or miss evidence. An incomplete judgment is labeled. For unavailable model downloads or memory issues, turn off Deep search and try quick search. Device answer generation still needs Qwen3. The browser never switches to a cloud account on a download failure.

### Differences from running FastAPI and Ollama

| Workflow | Web implementation |
| --- | --- |
| Study views | Same nine views, countdown, review UI and bilingual controls |
| Quiz | Five generated questions. Keys stay in the tab for self-assessment. Unsuitable for secure exams. |
| Study plan | A seven-unit week or ten three-day learning units for a month |
| Materials | [PDF.js](https://github.com/mozilla/pdf.js), UTF-8 TXT and Markdown. Quick mode uses JavaScript BM25 and lexical expansion. Deep search adds BGE-M3, SQLite BM25, and up to two contextual SAG2 expansion rounds. The browser uses 560-character excerpts with 80-character overlap. |
| Knowledge map | Groups by learning mode and links questions to emphasized terms and explicit definitions. The desktop edition also extracts typed relationships with Ollama. |
| PDF export | Browser-rendered image pages preserve Chinese text visually. Use desktop export for searchable text. |

### Publishing

The Space runs the two files from `cloud/` at its root with Gradio 6.33.0, Python 3.12 and ZeroGPU. Use a separate Linux x86_64 environment to build the pinned llama.cpp package from source. Do not install these requirements in the desktop environment. Updating GitHub does not deploy the Space. Sync both source files to its own repository, check its runtime and verify the named endpoints `embed`, `generate_cpu` and `generate`. Set the Space URL in `web/hosted.js` if hosting a separate instance. Keep all requests anonymous. No tokens belong in static files.

Run `node tests/web_hosted_test.cjs` with Node 22.13+ for offline checks. Add `--live` to submit synthetic public notes and a question, consuming shared inference time. This uses native SQLite for the same FTS5 queries in the test harness.

Run `python web/export.py` from this repository. Serve `tmp/study/` at a path ending in a slash and inspect it locally. Publish its generated files under `study/` in the personal portfolio repository. Review the diff for secrets and personal data. Keep the existing parent portfolio link or adjust it if hosting elsewhere.

The two added runtime bundles under `web/vendor/` are from npm packages `@wllama/wllama@4.0.0` (MIT, `esm/index.min.js` and `esm/wasm/wllama.wasm`) and `pdfjs-dist@5.7.284` (Apache-2.0, `build/pdf.min.mjs` and `build/pdf.worker.min.mjs`). Their license notices are included. Model weights are not packaged.

## Historical deployment evaluation · August 30, 2026

The following notes describe the original Python service and the earlier hosting review. The current browser architecture is described above.

### Original decision for FastAPI and Ollama

The original v1 sharing strategy used local tester distribution.

This is a quality decision, not a claim that hosting is technically impossible. The complete application depends on a FastAPI server, an Ollama generation model, an Ollama embedding model, local document processing, and temporary in-memory state. The available no-cost hosting paths either cannot run that architecture or would present a slow, fragile version that is not representative of the project.

## Options Evaluated

| Option | Finding | Decision |
| --- | --- | --- |
| GitHub clone / release | Preserves the complete application and lets reviewers run the documented models locally. Model files remain outside Git. | Recommended |
| GitHub Pages | Suitable for static HTML/CSS/JS, but cannot run FastAPI, Ollama, document parsing, or RAG. | Not a full demo |
| GitHub Codespaces | Personal accounts have limited included compute/storage, but each tester needs an account/environment and model downloads; it is not a durable public app. | Optional development environment, not distribution target |
| Hugging Face Static Space | Free static hosting cannot run the Python backend or models. | Not suitable |
| Hugging Face Docker Space | Technically supports FastAPI and custom containers, but current compute-Space creation requires a paid account plan. Free hardware also sleeps and uses ephemeral disk. | Not zero-cost/reliable enough |
| Hugging Face CPU Basic | Listed as 2 vCPU, 16 GB RAM, and 50 GB non-persistent disk at no hourly hardware charge, but new Docker/Gradio compute Spaces currently require a paid plan. CPU inference would also be slow for this multi-model workflow. | Not selected |
| Hugging Face ZeroGPU | Current hosting is Gradio-only and requires an eligible paid plan for the Space owner. Adopting it would require replacing the existing frontend/runtime path rather than deploying the real app. | Architecturally inappropriate |

## Why a Hugging Face Space Was Deferred

1. **Account cost:** current Hugging Face documentation says Static Spaces are free for everyone, while new Gradio and Docker compute Spaces require a paid plan; ZeroGPU hosting also requires an eligible paid plan.
2. **Architecture mismatch:** the existing application is FastAPI plus a custom static frontend and local Ollama. A Docker Space would be required; ZeroGPU is exclusive to Gradio.
3. **Model footprint:** Ollama reports approximately 3.4 GB for `qwen3.5:4b` and 1.2 GB for `bge-m3`. A cold or rebuilt environment would need to obtain both before serving the full experience.
4. **Reliability:** free hardware sleeps after inactivity and Space disk is ephemeral, so model availability and startup time would be inconsistent unless models were built into a large image or backed by additional storage.
5. **Performance:** 2-vCPU inference would misrepresent interactive Chat, structured Quiz/Study Plan generation, and 30-day plan latency.
6. **Maintenance:** adding Docker/Ollama boot orchestration solely for a constrained demo would create a second deployment architecture without improving the local product.

The project does not substitute a hosted paid API, a canned response demo, or a smaller model while presenting it as equivalent.

## Best Current Test Path

1. Clone the GitHub repository.
2. Install Python dependencies in `.venv`.
3. Install Ollama and pull `qwen3.5:4b` plus `bge-m3`.
4. Copy `.env.example` to `.env`.
5. Run `start.bat`, `sh start.sh`, or the documented Uvicorn command.
6. Use `examples/sample_study_notes.txt` for an immediate RAG test.

See [TESTER_GUIDE.md](TESTER_GUIDE.md) for exact commands and prompts.

After manual v1.0 review, a GitHub Release is a useful distribution layer: GitHub automatically provides source ZIP/tar archives for a tag. Model weights should not be attached because Ollama manages them separately under their own licenses.

## What a Production/Public Deployment Would Require

- A paid or self-hosted machine with appropriate CPU/GPU memory for both models
- A reproducible container or service configuration for FastAPI and Ollama
- Persistent model storage to avoid multi-gigabyte cold downloads
- Authentication, per-user document isolation, upload security, and rate limiting
- Persistent object/document storage and a durable vector index
- Request queues and longer-job handling for model generation and document indexing
- TLS, reverse-proxy configuration, health/readiness checks, logs, metrics, and resource limits
- Evaluation of retrieval quality, model output, concurrency, and abuse cases
- License/notice review for any redistributed model artifacts

These changes are intentionally outside the v1 portfolio scope.

## Sources Consulted

### Hugging Face official documentation

- [Spaces overview and current account/hardware rules](https://huggingface.co/docs/hub/spaces-overview)
- [Docker Spaces](https://huggingface.co/docs/hub/spaces-sdks-docker)
- [ZeroGPU compatibility and hosting rules](https://huggingface.co/docs/hub/spaces-zerogpu)
- [Spaces disk and persistence](https://huggingface.co/docs/hub/spaces-storage)

### GitHub official documentation

- [About repository README files](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- [Cloning a repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/cloning-a-repository)
- [About GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)
- [Included Codespaces usage](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-included-usage)
- [About GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages)

### Model/runtime sources

- [Ollama Qwen3.5 4B model page](https://ollama.com/library/qwen3.5:4b)
- [Ollama BGE-M3 model page](https://ollama.com/library/bge-m3)
- [Ollama Docker documentation](https://docs.ollama.com/docker)

The hosting landscape changes. Recheck these official pages before implementing a future public deployment.
