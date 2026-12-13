// The public Space accepts anonymous requests. Never forward account tokens or cookies.
const hostedAI = (() => {
    const base = "https://yushuaiyuan618-ai-study-assistant-rag.hf.space/gradio_api/call/";

    function failure(text, status = 0) {
        if (status === 429 || /quota|rate limit|exceeded|capacity/i.test(text)) return new Error("hostedQuota");
        return new Error("hostedBusy");
    }

    function readEvents(body) {
        for (const block of body.split(/\r?\n\r?\n/)) {
            const event = block.match(/^event: *([^\r\n]+)/m)?.[1];
            if (event === "error") throw failure(block);
            if (event !== "complete") continue;
            const line = block.match(/^data: *(.*)$/m)?.[1];
            const output = JSON.parse(line);
            if (!Array.isArray(output) || typeof output[0] !== "string" || !output[0].trim()) throw new Error("aiFormat");
            return output[0].trim();
        }
        throw failure(body);
    }

    async function call(endpoint, payload, signal) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.throwIfAborted();
        signal.addEventListener("abort", abort, {once: true});
        const timer = setTimeout(abort, 240000);
        const options = {credentials: "omit", cache: "no-store", signal: controller.signal};
        try {
            const response = await fetch(base + endpoint, {
                ...options, method: "POST", headers: {"Content-Type": "application/json"},
                body: JSON.stringify({data: [JSON.stringify(payload)]})
            });
            if (!response.ok) throw failure(await response.text(), response.status);
            const {event_id} = await response.json();
            if (!/^[a-z0-9-]{8,80}$/i.test(event_id || "")) throw new Error("hostedBusy");
            const stream = await fetch(base + endpoint + "/" + event_id, options);
            const text = await stream.text();
            signal.throwIfAborted();
            if (!stream.ok) throw failure(text, stream.status);
            return readEvents(text);
        } catch (error) {
            signal.throwIfAborted();
            if (["hostedQuota", "aiFormat"].includes(error.message)) throw error;
            throw new Error("hostedBusy");
        } finally {
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
        }
    }

    let retryGpuAt = 0;
    async function generate(messages, schema, maxTokens, signal, judge, reportModel) {
        const input = messages.map(item => ({...item}));
        if (schema) {
            input[0].content += "\nReturn a single JSON object, no markdown, no comments. Follow this JSON Schema exactly. " +
                "Write values directly, never repeat the schema. " + JSON.stringify(schema);
        }
        const payload = {messages: input, max_tokens: maxTokens};
        if (judge) {
            payload.format = "scores";
            payload.count = schema.required.length;
        } else if (schema?.properties?.units) {
            payload.format = schema.properties.units.minItems === 7 ? "week" : "month";
        } else if (schema?.properties?.questions) {
            payload.format = "quiz";
        }
        let text;
        if (!judge && Date.now() >= retryGpuAt) {
            reportModel(false);
            try {
                text = await call("generate", payload, signal);
            } catch (error) {
                if (error.message !== "hostedQuota") throw error;
                retryGpuAt = Date.now() + 15 * 60000;
            }
        }
        if (!text) {
            reportModel(true);
            text = await call("generate_cpu", payload, signal);
        }
        if (!schema) return text;
        try { return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); }
        catch { throw new Error("aiFormat"); }
    }

    async function embed(texts, signal) {
        const raw = await call("embed", {texts}, signal);
        let rows;
        try { rows = JSON.parse(raw); } catch { throw new Error("aiFormat"); }
        if (!Array.isArray(rows) || rows.length !== texts.length) throw new Error("aiFormat");
        return rows.map(vector => {
            if (!Array.isArray(vector) || vector.length !== 1024 || !vector.every(Number.isFinite)) throw new Error("aiFormat");
            const norm = Math.hypot(...vector);
            if (!norm || !Number.isFinite(norm)) throw new Error("aiFormat");
            return Float32Array.from(vector, value => value / norm);
        });
    }
    return {generate, embed};
})();
