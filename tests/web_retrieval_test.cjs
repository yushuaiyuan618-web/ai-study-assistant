// Run without model weights. Use controlled rankings and judgments to exercise every round.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const context = vm.createContext({Blob, Response, AbortController, setTimeout});
for (const file of ["model-cache", "materials", "sag2"]) {
    vm.runInContext(fs.readFileSync("web/" + file + ".js", "utf8"), context);
}
const retrieve = vm.runInContext("sag2.retrieve", context);
const tokens = context.materialTokens;

function fixture(texts, scores = []) {
    const rows = texts.map((snippet, i) => ({
        chunk: {snippet}, counts: tokens(snippet), cosine: scores[i] || 0, id: i + 1
    }));
    const frequency = term => rows.filter(row => row.counts.has(term)).length;
    return {
        rows, frequency, idf: term => Math.log((rows.length + 1) / (frequency(term) + 0.5)),
        search(terms, limit, required, seen = new Set()) {
            return rows.filter(row => !seen.has(row.id) && (required ? row.counts.has(required) :
                terms.some(term => row.counts.has(term)))).slice(0, limit);
        }
    };
}

async function retrieval() {
    const index = fixture(["天琴小组项目代号为 LX-810。", "LX-810 由孔星云负责。", "孔星云毕业于新湖大学。", "新湖大学位于临江市。"]);
    const calls = [];
    const result = await retrieve(index, "天琴小组", (pool, hop, prior) => {
        calls.push(Array.from(pool, h => h.row.id));
        if (hop) assert.ok(prior.has(1));
        return [[0], [0, 2], [0, 2, 3]][hop];
    });
    assert.deepEqual(calls, [[1], [1, 2], [1, 2, 3]]);
    assert.deepEqual(Array.from(result.sources, s => s.hop), [0, 1, 2]);
    assert.deepEqual(Array.from(result.sources, s => s.bridge), ["", "LX-810", "孔星云"]);
    assert.deepEqual(Array.from(result.sources, s => s.parent), [undefined, 1, 2]);
    assert.equal(result.partial, false);
    const linked = fixture(["Orchid research is LX-810.", "LX-810 is led by Mei Lin."]);
    const chain = await retrieve(linked, "Who leads Orchid research?", (_, hop) => hop ? [2, 3] : [3]);
    assert.deepEqual(Array.from(chain.sources, item => item.hop), [0, 1]);
    const mixed = fixture(["Photosynthesis stores energy.", "植物生长", "Unrelated"], [0.71, 0.1, 0.2]);
    const both = await retrieve(mixed, "植物", () => [3, 2]);
    assert.equal(both.sources.length, 2);
    const invalid = await retrieve(mixed, "植物", () => [true, -1]);
    assert.equal(invalid.partial, true);
    assert.equal(invalid.sources.length, 2);
    assert.equal((await retrieve(mixed, "植物", () => [0, 0])).sources.length, 0);
    const empty = await retrieve(index, "astronomy", () => assert.fail("unexpected judgment"));
    assert.equal(empty.sources.length, 0);
    const early = await retrieve(index, "天琴", () => [3]);
    assert.equal(early.sources.length, 1);
    const duplicate = fixture(["carbon carbon", "carbon carbon", "carbon energy"], [0.75, 0.75, 0.62]);
    const diverse = await retrieve(duplicate, "carbon", () => [3, 3, 3]);
    assert.equal(diverse.sources[1].snippet, "carbon energy");
}

async function cacheTest() {
    const cache = new Map();
    context.window = {caches: {open: async () => ({
        match: async key => cache.get(key)?.clone(),
        put: async (key, data) => cache.set(key, data)
    })}};
    const url = "https://example.org/model.gguf";
    const engine = {
        modelManager: {getModels: async () => []},
        loadModel: async ([blob]) => assert.equal(await blob.text(), "GGUF")
    };
    let calls = 0;
    context.fetch = async (path, options) => {
        assert.equal(path, url);
        assert.equal(options.headers.Range, "bytes=0-3");
        calls++;
        return new Response("GGUF", {status: 206, headers: {"Content-Range": "bytes 0-3/4"}});
    };
    const abort = new AbortController();
    const load = signal => context.loadWebModel(engine, url, 4, {signal, progressCallback: () => {}});
    await load(abort.signal);
    await load(abort.signal);
    abort.abort();
    await assert.rejects(load(abort.signal), {name: "AbortError"});
    assert.equal(calls, 1);
    assert.equal(cache.size, 1);
}

Promise.all([retrieval(), cacheTest()]).then(() => console.log("PASS browser SAG2, hybrid ranking, diversity, model cache and cancellation"))
    .catch(error => { console.error(error); process.exitCode = 1; });
