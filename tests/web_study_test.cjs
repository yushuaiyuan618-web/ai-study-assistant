// Node-only contract tests for the public Pages edition.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const {randomUUID} = require("node:crypto");

function store() {
    const data = new Map();
    return {
        setItem: (key, value) => data.set(key, value),
        getItem: key => data.get(key) ?? null,
        removeItem: key => data.delete(key)
    };
}

function app() {
    const context = vm.createContext({
        URL, Response, URLSearchParams, TextDecoder, structuredClone, crypto: {randomUUID},
        document: {baseURI: "https://example.org/study/"}, localStorage: store(), sessionStorage: store(),
        mapState: {}, studyText: key => key, webAI: {run: fn => fn(context.generate), onDevice: false}
    });
    for (const name of ["records", "lessons", "materials", "requests"]) {
        vm.runInContext(fs.readFileSync("web/" + name + ".js", "utf8"), context);
    }
    context.call = async (path, method = "GET", body, status = 200) => {
        const response = await context.webRequest("/api/" + path, {method, body});
        const result = await response.json();
        assert.equal(response.status, status, JSON.stringify(result));
        return result;
    };
    return context;
}

async function run() {
    const demo = app();
    const nodes = {};
    const byId = id => nodes[id] ??= {focus() {}};
    Object.assign(demo, {
        byId, File, FormData, currentLanguage: "zh", studyLabels: {}, window: {addEventListener() {}},
        isUploadingDocument: false, isAskingDocuments: false, syncDocuments: async () => {}
    });
    vm.runInContext(fs.readFileSync("web/browser.js", "utf8"), demo);
    const sample = byId("sampleNotes");
    await sample.onclick({currentTarget: sample});
    await sample.onclick({currentTarget: sample});
    assert.equal((await demo.call("documents")).items.length, 2);
    assert.match(byId("documentQuestion").value, /蓝色小车/);
    assert.equal(sample.disabled, false);

    const a = app();
    const b = app();
    a.generate = () => "A **binary search** halves the search interval.";
    await a.call("chat", "POST", {message: "How does search work?", language: "en"});
    const records = await a.call("journal/search", "POST", {search: "BINARY"});
    assert.equal(records.filtered_count, 1);
    assert.equal((await b.call("journal")).stats.total, 0);
    const relations = await a.call("knowledge/topics/chat/relations");
    assert.equal(relations.items.length, 1);
    assert.equal((await a.call("knowledge/concepts/" + relations.items[0].target_id)).name, "binary search");
    await a.call("journal/" + records.entries[0].id, "DELETE");
    assert.equal((await a.call("knowledge/topics")).items.length, 0);
    await a.call("journal/settings", "PUT", {auto_record: false});
    assert.equal((await a.call("explain", "POST", {topic: "Q", style: "simple"})).journal_status, "disabled");

    const data = {topic: "Math", difficulty: "easy", language: "en"};
    let calls = 0;
    const question = i => ({question: "Q" + i, wrong: ["a", "b", "c"], answer: "x", explanation: "Reason"});
    a.generate = () => { calls++; return {questions: Array.from({length: 5}, (_, i) => question(i))}; };
    const quiz = await a.call("quiz/generate", "POST", data);
    assert.equal(calls, 1);
    assert.equal(quiz.questions.length, 5);
    assert.equal(quiz.questions[0].correct, undefined);
    await b.call("quiz/" + quiz.quiz_id, "GET", null, 404);
    const answers = quiz.questions.map((q, i) => q.options.indexOf(i === 0 ? "a" : "x"));
    const score = await a.call("quiz/submit", "POST", {quiz_id: quiz.quiz_id, answers});
    assert.equal(score.score, 4);
    assert.equal((await a.call("quiz/" + score.retry_id)).questions.length, 1);
    assert.equal(calls, 1);
    a.webAI.onDevice = true;
    a.generate = () => ({questions: [question(calls++ < 3 ? 1 : calls)]});
    assert.equal((await a.call("quiz/generate", "POST", data)).questions.length, 5);

    a.generate = () => ({overview: "Algebra", units: Array.from({length: 10}, (_, i) => ({focus: "Unit " + i, exercise: "Try it"}))});
    const plan = await a.call("study-plan", "POST", {goal: "Math", duration_days: 30, daily_minutes: 20});
    assert.equal(plan.days.length, 30);
    const {id} = await a.call("study/plan", "PUT", {plan});
    await a.call("study/plan", "PUT", {plan}, 409);
    await a.call("study/plan/" + id, "PATCH", {day: 1, index: 0, done: true});
    assert.deepEqual((await a.call("study/plan")).completed, ["1-0"]);
    assert.equal(await b.call("study/plan"), null);
    const file = text => ({get: () => ({name: "test.md", size: text.length, arrayBuffer: () => new TextEncoder().encode(text)})});
    const note = await a.call("documents/upload", "POST", file("Chapter one. Apples grow on trees."));
    await a.call("documents/upload", "POST", file("Unselected private material."));
    assert.equal((await b.call("documents")).items.length, 0);
    a.generate = messages => {
        assert.ok(messages[1].content.includes("Apples"));
        assert.ok(!messages[1].content.includes("private"));
        return "Trees";
    };
    const result = await a.call("documents/ask", "POST", {question: "Apples?", document_ids: [note.document_id]});
    assert.equal(result.sources[0].document_id, note.document_id);
    await a.call("documents/" + note.document_id, "DELETE");
    assert.equal((await a.call("documents")).items.length, 1);
    const ids = [];
    for (const text of ["天琴小组代号为 LX-810。", "LX-810 由孔星云负责。", "孔星云就读于新湖大学。"]) {
        ids.push((await a.call("documents/upload", "POST", file(text))).document_id);
    }
    let requests = 0;
    a.generate = messages => {
        requests++;
        assert.ok(messages[1].content.includes("新湖大学"));
        assert.ok(!messages[1].content.includes("private"));
        return "新湖大学 [3]";
    };
    const ask = question => a.call("documents/ask", "POST", {question, language: "zh", document_ids: ids});
    const chain = await ask("天琴小组");
    assert.deepEqual(chain.sources.map(source => source.hop), [0, 1, 2]);
    assert.deepEqual(chain.sources.slice(1).map(source => source.bridge), ["LX-810", "孔星云"]);
    assert.deepEqual((await ask("古希腊哲学")).sources, []);
    assert.equal(requests, 1);
    console.log("PASS web AI workflows, isolated sessions, document selection, journal, graph and saved plan");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
