// No provider is selected until the visitor chooses one. Never fall back to cloud silently.
const webAI = (() => {
    const modelUrl = "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf";
    const dialog = byId("engineDialog");
    const button = byId("engineButton");
    const cloud = byId("useCloud");
    const progress = byId("webProgress");
    const saved = readTabValue("studyWeb.engine");
    let selected = ["device", "hosted"].includes(saved) ? saved : "";
    let choose;
    let engine;
    let active;
    let connecting = false;
    let lastModel = "";

    function showMode() {
        const label = button.querySelector("span");
        label.dataset.i18n = selected ? selected + "Active" : "tryCloud";
        if (selected === "hosted" && lastModel) label.dataset.i18n = lastModel;
        label.textContent = studyText(label.dataset.i18n);
        button.classList.toggle("selected", !!selected);
        const provider = byId("deepProvider");
        provider.dataset.i18n = {cloud: "deepCloud", device: "deepDevice", hosted: "deepHosted"}[selected] || "deepChoose";
        provider.textContent = studyText(provider.dataset.i18n);
    }

    function options() {
        byId("engineMessage").textContent = "";
        dialog.showModal();
    }

    function select(mode) {
        selected = mode;
        saveTabValue("studyWeb.engine", mode === "cloud" ? null : mode);
        showMode();
        dialog.close();
    }

    dialog.onclose = () => {
        choose?.(selected);
        choose = null;
    };
    button.onclick = options;
    byId("closeEngine").onclick = () => dialog.close();
    byId("useHosted").onclick = () => select("hosted");
    byId("useDevice").onclick = () => select("device");
    byId("stopAI").onclick = () => active?.abort();
    cloud.onclick = async () => {
        if (connecting) return;
        connecting = cloud.disabled = true;
        const status = byId("engineMessage");
        status.textContent = "Puter…";
        try {
            if (!window.puter) {
                await new Promise((resolve, reject) => {
                    const script = document.createElement("script");
                    script.src = "https://js.puter.com/v2/";
                    script.onload = resolve;
                    script.onerror = reject;
                    document.head.append(script);
                });
                if (!window.puter.auth.isSignedIn()) {
                    status.textContent = studyText("cloudReady");
                    return;
                }
            }
            if (!window.puter.auth.isSignedIn()) await window.puter.auth.signIn();
            if (!window.puter.auth.isSignedIn()) throw new Error("auth");
            if (dialog.open) select("cloud");
        } catch {
            status.textContent = studyText("cloudFailed");
        } finally {
            connecting = cloud.disabled = false;
        }
    };

    async function loadEngine(signal) {
        if (engine) return engine;
        progress.textContent = studyText("aiLoading") + "…";
        const {Wllama} = await import("./vendor/wllama/index.min.js");
        const wasm = new URL("vendor/wllama/wllama.wasm", document.baseURI);
        const instance = new Wllama({default: wasm.href});
        try {
            await loadWebModel(instance, modelUrl, 396705472, {
                n_threads: 1, n_ctx: 4096, n_parallel: 1, n_gpu_layers: 0, reasoning: false, signal,
                progressCallback: ({loaded, total}) => {
                    if (total) progress.textContent = studyText("aiLoading") + " " + Math.floor(loaded / total * 100) + "%";
                }
            }, modelUrl.replace(/resolve\/[^/]+/, "resolve/main"));
            signal.throwIfAborted();
        } catch (error) {
            await instance.exit().catch(() => {});
            throw error;
        }
        engine = instance;
        return engine;
    }

    async function complete(signal, messages, schema, maxTokens = 650, step = "", judge = false) {
        if (selected === "hosted") {
            return hostedAI.generate(messages, schema, maxTokens, signal, judge, cpu => {
                progress.textContent = studyText(cpu ? "cpuWorking" : "hostedWorking") + " " + step;
                lastModel = cpu ? "cpuActive" : "gpuActive";
                showMode();
            });
        }
        const local = (judge || selected === "device") && await loadEngine(signal);
        signal.throwIfAborted();
        progress.textContent = studyText("aiWorking") + " " + step;
        const format = schema && {type: "json_schema", name: "lesson", schema, strict: true};
        let text;
        if (local) {
            const result = await local.createChatCompletion({
                messages, max_tokens: maxTokens, temperature: judge ? 0 : 0.45, abortSignal: signal,
                chat_template_kwargs: {enable_thinking: false},
                ...(format && {response_format: {type: format.type, json_schema: {name: format.name, schema, strict: true}}})
            });
            text = result.choices[0].message.content;
        } else {
            if (!window.puter?.auth.isSignedIn()) throw new Error("auth");
            const pending = window.puter.ai.chat(messages, false, {
                model: "gpt-4o-mini", max_tokens: maxTokens, ...(format && {outputFormat: format})
            });
            // Cancelling discards the result. A provider may still finish a submitted request.
            const cancelled = new Promise((_, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason), {once: true});
            });
            const result = await Promise.race([pending, cancelled]);
            text = result.message.content;
        }
        signal.throwIfAborted();
        if (typeof text !== "string" || !text.trim()) throw new Error("aiFormat");
        if (!schema) return text.trim();
        try { return JSON.parse(text); } catch { throw new Error("aiFormat"); }
    }

    async function run(action) {
        if (active || choose) throw new Error("aiBusy");
        if (!selected) {
            options();
            await new Promise(resolve => { choose = resolve; });
            if (!selected) throw new Error("aiCancelled");
        }
        const request = new AbortController();
        active = request;
        button.disabled = true;
        byId("stopAI").hidden = false;
        try {
            return await action(complete.bind(null, request.signal), request.signal);
        } catch (error) {
            if (request.signal.aborted) throw new Error("aiCancelled");
            if (["aiFormat", "stale", "document_not_found", "deepFailure", "hostedBusy", "hostedQuota"].includes(error.message)) throw error;
            if (selected === "cloud") {
                selected = "";
                showMode();
            }
            throw new Error("engineFailed");
        } finally {
            progress.textContent = "";
            button.disabled = false;
            byId("stopAI").hidden = true;
            active = null;
        }
    }

    window.addEventListener("DOMContentLoaded", () => {
        showMode();
        for (const key of ["aiBusy", "engineFailed", "aiFormat", "aiCancelled", "deepFailure", "hostedBusy", "hostedQuota"]) errorTranslationKeyByCode[key] = key;
    });
    return {run, get onDevice() { return selected === "device"; }, get hosted() { return selected === "hosted"; }};
})();
