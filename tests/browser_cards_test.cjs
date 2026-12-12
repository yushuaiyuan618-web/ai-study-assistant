// Exercise the portfolio edition's storage using a clean in-memory browser store.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {randomUUID} = require("node:crypto");

const values = new Map();
const localStorage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
};
const context = vm.createContext({
    crypto: {randomUUID}, localStorage, structuredClone, URLSearchParams,
    studyLabels: {}, byId: () => ({}), now: 1800000000
});
const source = fs.readFileSync("web/browser.js", "utf8");
vm.runInContext("Date.now = () => now * 1000;", context);
vm.runInContext(source.slice(0, source.indexOf("const samples =")), context);
const cards = context.browserCards;
const item = {question: "Q", answer: "A", source: "manual"};
assert.equal(cards("cards", "POST", [item, item]).added, 1);
const path = "cards/" + cards("cards")[0].id;
const rate = (revision, grade) => cards(path + "/rate", "POST", {revision, grade});
assert.equal(rate(0, "good").due, context.now + 172800);
assert.throws(() => rate(0, "again"), /stale/);
assert.equal(rate(1, "good").interval_days, 2);
assert.equal(rate(2, "again").due, context.now + 600);
assert.equal(rate(3, "hard").due, context.now + 600);
assert.equal(cards("cards")[0].weekly_struggles, 2);
cards(path, "PUT", {...item, revision: 4});
assert.equal(cards("cards")[0].weekly_attempts, 4);
context.now += 8 * 86400;
assert.equal(cards("cards")[0].weekly_attempts, 0);
assert.equal(cards("cards")[0].last_grade, "hard");
cards(path, "PUT", {...item, answer: "New", revision: 4});
assert.equal(cards("cards")[0].last_grade, null);
assert.throws(() => cards(path + "?revision=4", "DELETE"), /stale/);
cards(path + "?revision=5", "DELETE");
assert.equal(cards("cards").length, 0);
console.log("PASS web deck scheduling, weekly totals, deduplication and stale edits");
