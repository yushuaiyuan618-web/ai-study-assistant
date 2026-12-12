// Save completed model ranges independently, so cancellation keeps the completed work.
// Only public model bytes enter this cache. No questions, vectors or documents.
async function loadWebModel(engine, url, size, options, previousUrl = "") {
    const {signal, progressCallback} = options;
    const available = await engine.modelManager.getModels().catch(() => []);
    const cached = available.find(model => (model.url === url || model.url === previousUrl) && model.size === size);
    if (cached) {
        signal.throwIfAborted();
        return engine.loadModel(cached, options);
    }
    let cache;
    try { cache = await window.caches?.open("study-web-models-v1"); }
    catch { /* A restricted browser may still support the engine's own storage. */ }
    if (!cache) return engine.loadModelFromUrl(url, options);

    const partSize = 4 * 1024 * 1024;
    const blobs = Array(Math.ceil(size / partSize));
    const stop = new AbortController();
    const cancel = () => stop.abort();
    signal.throwIfAborted();
    signal.addEventListener("abort", cancel, {once: true});
    let next = 0;
    let loaded = 0;

    async function part(start, end) {
        const key = url + "?part=" + start + "-" + end;
        const existing = await cache.match(key);
        const length = end - start + 1;
        if (existing) {
            const blob = await existing.blob();
            if (blob.size === length) return blob;
        }
        for (let attempt = 0; attempt < 3; attempt++) {
            stop.signal.throwIfAborted();
            try {
                const response = await fetch(url, {
                    headers: {Range: "bytes=" + start + "-" + end},
                    signal: stop.signal, cache: "no-store", credentials: "omit"
                });
                if (response.status !== 206 || response.headers.get("content-range") !== "bytes " + start + "-" + end + "/" + size) {
                    await response.body?.cancel();
                    throw new Error("Invalid model range");
                }
                const blob = await response.blob();
                if (blob.size !== length) throw new Error("Incomplete model range");
                // Storage quotas should not prevent an otherwise valid in-memory run.
                await cache.put(key, new Response(blob)).catch(() => {});
                return blob;
            } catch (error) {
                if (attempt === 2 || stop.signal.aborted) throw error;
                await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
            }
        }
    }

    async function download() {
        while (next < blobs.length) {
            stop.signal.throwIfAborted();
            const index = next++;
            const start = index * partSize;
            blobs[index] = await part(start, Math.min(start + partSize, size) - 1);
            loaded += blobs[index].size;
            if (!stop.signal.aborted) progressCallback({loaded, total: size});
        }
    }

    try {
        await Promise.all(Array.from({length: 5}, download));
        signal.throwIfAborted();
        await engine.loadModel([new Blob(blobs)], options);
    } finally {
        stop.abort();
        signal.removeEventListener("abort", cancel);
    }
}
