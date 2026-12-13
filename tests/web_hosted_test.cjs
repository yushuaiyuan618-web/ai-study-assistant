// Run from the repository root with Node 22.13+. Pass --live to use the public Space.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {DatabaseSync} = require("node:sqlite");
const live = process.argv.includes("--live");
const elements = {};
const byId = id => elements[id] ??= {
    dataset: {}, classList: {toggle() {}}, querySelector() { return this; },
    addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; this.onclose(); }
};
const calls = [];
const docs = ["Orchid research was assigned code LX-810.", "LX-810 is led by Mei Lin.", "Private text"].map((snippet, i) => ({
    info: {document_id: i, filename: "file-" + i}, chunks: [{chunk_index: 0, snippet}]
}));
const body = {question: "Who leads Orchid research?", language: "en", document_ids: [0, 1]};
let last;
function result(value) {
    return new Response("event: heartbeat\ndata: null\n\nevent: complete\ndata: " + JSON.stringify([value]) + "\n\n");
}
async function request(url, options) {
    assert.equal(options.credentials, "omit");
    assert.match(url, /^https:\/\/yushuaiyuan618-ai-study-assistant-rag\.hf\.space\/gradio_api\/call\/(generate|embed)/);
    if (options.body) {
        last = JSON.parse(JSON.parse(options.body).data[0]);
        assert.doesNotMatch(options.body, /Private text|file-\d/);
        calls.push(last);
    }
    if (live) {
        const response = await fetch(url, options);
        if (!options.body) {
            const message = await response.clone().text();
            console.log(url.split("/").at(-2), response.status, message.includes("event: error") ? message.slice(-300) : "complete");
        }
        return response;
    }
    if (options.body) return Response.json({event_id: "abc12345"});
    if (last.texts) return result(JSON.stringify(last.texts.map(() => Array(1024).fill(1))));
    if (last.max_tokens === 140) return result('{"p0":2,"p1":3}');
    return result("Mei Lin");
}

// Use native SQLite FTS5 for the same statements as the browser WebAssembly build.
class DB {
    db = new DatabaseSync(":memory:");
    exec(sql) { this.db.exec(sql); }
    prepare(sql) {
        const stmt = this.db.prepare(sql);
        return {bind: args => ({stepReset: () => stmt.run(...args)}), finalize() {}};
    }
    selectValues(sql, args) { return this.db.prepare(sql).all(...args).map(row => row.rowid); }
    close() { this.db.close(); }
}
const context = vm.createContext({
    byId, fetch: request, AbortController, setTimeout, clearTimeout,
    readTabValue: () => null, saveTabValue() {}, saveAnswer() {}, studyText: key => key,
    window: {addEventListener() {}}, webRead: () => docs, DB
});
for (const file of ["hosted", "inference", "lessons", "materials", "sag2", "retrieval"]) {
    const code = fs.readFileSync("web/" + file + ".js", "utf8");
    vm.runInContext(code.replace("let sqlite;", "let sqlite = {oo1: {DB}};"), context);
}
const ai = vm.runInContext("webAI", context);
const deep = vm.runInContext("deepRetrieval", context);
async function test() {
    assert.equal(deep.toggle.checked, true);
    const declined = context.answerMaterials(body);
    assert.ok(byId("engineDialog").open);
    byId("closeEngine").onclick();
    await assert.rejects(declined, /aiCancelled/);
    const pending = context.answerMaterials(body);
    assert.equal(calls.length, 0);
    byId("useHosted").onclick();
    const answer = await pending;
    assert.equal(calls[0].texts.length, 3);
    assert.ok(calls[1].messages[0].content.includes("JSON Schema"));
    assert.equal(calls[1].format, "scores");
    assert.ok(calls[1].count >= 1);
    assert.equal(answer.sources.length, 2);
    assert.match(answer.reply, /Mei Lin/i);
    if (live) return console.log(answer.reply, calls.length, "anonymous calls");
    await context.answerMaterials(body);
    assert.deepEqual(calls[3].texts, [body.question]);
    deep.remove(0);
    await context.answerMaterials(body);
    assert.equal(calls[6].texts.length, 2);
    const ask = () => context.answerMaterials(body);
    context.fetch = async () => new Response("", {status: 429});
    await assert.rejects(ask(), /hostedQuota/);
    context.fetch = async (url, opts) => opts.body ? Response.json({event_id: "abc12345"}) :
        new Response("event: error\ndata: null\n\n");
    await assert.rejects(ai.run(g => g([])), /hostedBusy/);
    const endpoints = [];
    context.fetch = async (url, opts) => {
        if (opts.body) endpoints.push(url.split("/").at(-1));
        if (url.endsWith("generate/abc12345")) return new Response("event: error\ndata: {\"title\":\"ZeroGPU quota exceeded\"}\n\n");
        return request(url, opts);
    };
    await ask();
    await ask();
    assert.deepEqual(endpoints, ["embed", "generate_cpu", "generate", "generate_cpu", "embed", "generate_cpu", "generate_cpu"]);
    assert.equal(byId("engineButton").dataset.i18n, "cpuActive");
    context.fetch = async (url, opts) => opts.body ? Response.json({event_id: "abc12345"}) : result("[[0]]");
    await assert.rejects(ask(), /deepFailure/);
    context.fetch = (_, opts) => new Promise((_, reject) => opts.signal.onabort = () => reject(opts.signal.reason));
    const cancelled = ask();
    byId("stopAI").onclick();
    await assert.rejects(cancelled, /aiCancelled/);
    assert.ok(ai.hosted && !byId("engineButton").disabled && !deep.toggle.disabled);
    console.log("Hosted AI consent, hybrid retrieval, cache, failure and cancel checks passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; });
