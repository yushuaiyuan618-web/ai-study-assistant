// Run with node tests/study_frontend_test.cjs from the project root.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const elements = new Map();
class Element {
    constructor() {
        this.dataset = {};
        this.children = [];
        this.textContent = "";
        this.value = "";
    }
    set id(value) { elements.set(value, this); }
    set textContent(value) { this.text = String(value); }
    get textContent() { return this.text; }
    setAttribute(name, value) { this[name] = value; }
    addEventListener(event, action) { this[event] = action; }
    append(...children) { this.children.push(...children); }
    appendChild(node) { this.append(node); }
    replaceChildren(...children) { this.children = children; }
    scrollIntoView() {}
}
const document = {
    createElement: () => new Element(),
    createTextNode: text => ({textContent: text}),
    getElementById: id => {
        if (!elements.has(id)) elements.set(id, new Element());
        return elements.get(id);
    }
};

const context = vm.createContext({ document });
const run = code => vm.runInContext(code, context, {timeout: 1500});
const source = fs.readFileSync("frontend/script.js", "utf8");
for (const file of ["study", "focus", "review", "plan", "practice"]) run(fs.readFileSync("frontend/" + file + ".js", "utf8"));
run("let currentLanguage = 'en'; const translations = {en: {}, zh: {}};");
run(source.slice(source.indexOf("for (const [key, [en, zh]]"), source.lastIndexOf("applyLanguage(currentLanguage);")));
run(source.slice(source.indexOf("function appendMath"), source.indexOf("function rememberSuccessfulTurn")));

const html = fs.readFileSync("frontend/index.html", "utf8");
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length);
const views = [...html.matchAll(/data-view="([^"]+)"/g)].map(match => match[1]);
assert.equal(views.length, 9);
for (const view of views) assert.ok(html.includes('<option value="' + view + '"'));
for (const pair of Object.values(run("studyLabels"))) assert.ok(pair.length === 2 && pair.every(Boolean));
console.log("PASS unique IDs, matching desktop/mobile navigation and bilingual labels");

assert.equal(run("formatFocus(focusDuration(93, 12))"), "01:33:12");
assert.equal(run("formatFocus(focusDuration(0, 1))"), "00:01");
assert.equal(run("formatFocus(focusDuration(25, 0))"), "25:00");
for (const input of ["0,0", "-1,0", "0,60", "0,0.3", "NaN,1", "1.5,2", "1e90,4"]) {
    assert.equal(run("focusDuration(" + input + ")"), 0);
}
console.log("PASS focus duration validation and clock formatting");

run("renderMarkdown(byId('test'), 'Strong **text**\\n```c++\\n- ')");
assert.ok(elements.get("test").children.length);
console.log("PASS unsupported Markdown fences and blank list items terminate");

run(`
    const sample = {id: "a", revision: 0, question: "Two plus two?", answer: "Four",
        due: 0, interval_days: 2, source: "manual"};
    reviewCards = [sample, {...sample, id: "b", due: Date.now() / 1000 + 3600}];
    renderReview();
`);
assert.equal(elements.get("dueBadge").textContent, "1");
assert.equal(elements.get("reference").hidden, true);
elements.get("recall").value = "My draft";
elements.get("practice").children[3].children[0].click();
assert.equal(elements.get("reference").hidden, false);
run("currentLanguage = 'zh'; renderReview();");
assert.equal(elements.get("recall").value, "My draft");
assert.equal(elements.get("reference").hidden, false);
assert.match(elements.get("reference").children[3].children[2].textContent, /4 天/);
run("activeCard = reviewCards[1]; renderReview();");
assert.equal(elements.get("recall").value, "");
assert.equal(elements.get("reference").hidden, true);
console.log("PASS recall draft isolation, answer visibility, scheduling labels and language switching");

run(`
    const currentStudyPlan = {id: "p", completed: ["1-0"], plan: {title: "Math", days: [
        {day: 1, focus: "Addition", tasks: ["Add"]}, {day: 2, focus: "Division", tasks: ["Divide"]}
    ]}};
    function formatStudyPlanDayNumber(day) { return String(day); }
    updatePlanProgress();
`);
assert.equal(elements.get("taskProgress").value, 1);
assert.equal(elements.get("taskProgress").max, 2);
assert.match(elements.get("planHint").textContent, /Division/);
run("currentStudyPlan.completed.push('2-0'); updatePlanProgress();");
assert.equal(elements.get("nextTask").hidden, true);
console.log("PASS plan progress and next unfinished day");

run(`
    reviewFailed = true;
    byId("recall").value = "offline attempt";
    renderReview();
`);
assert.equal(elements.get("reviewWarning").hidden, false);
assert.equal(elements.get("recall").value, "offline attempt");
console.log("PASS network errors keep the current review draft");

run(`
    reviewFailed = false;
    reviewCards = [sample,
        {...sample, id: "hard", weekly_attempts: 2, weekly_struggles: 1, last_grade: "hard"},
        {...sample, id: "miss", weekly_attempts: 1, weekly_struggles: 1, last_grade: "again"}];
    activeCard = null;
    renderReview();
`);
assert.equal(run("activeCard.id"), "miss");
assert.match(elements.get("reviewStats").textContent, /自评 3 次.*记住了 1 次/);
elements.get("recall").value = "try again";
elements.get("recall").oninput();
elements.get("reviewShortcuts").children[0].click();
assert.equal(run("reviewRound.ids.join(',')"), "miss,hard");
run("startRound('singleCard', [reviewCards[0]])");
assert.equal(elements.get("recall").value, "");
run("startRound()");
assert.equal(elements.get("recall").value, "try again");
run("startRound('matches', [sample]); reviewRound.ids.shift(); renderReview();");
assert.equal(elements.get("practice").children[0].textContent, "已完成本轮复习");
assert.equal(run("ratingButtons({...sample, due: Date.now()/1000 + 100}).children[2].textContent"), "记住了 · 时间不变");
console.log("PASS priority, weekly ratings, scoped rounds, early practice and returning to a draft");

const storage = new Map();
context.sessionStorage = {
    setItem: (key, value) => storage.set(key, value),
    getItem: key => storage.get(key),
    removeItem: key => storage.delete(key)
};
run(source.slice(source.indexOf("function getSelectedQuizAnswers"), source.indexOf("function appendResultDetail")));
run(`
    const currentQuiz = {quiz_id: "attempt", questions: [{question: "Private question"}, {}, {}]};
    const quizQuestionList = {
        querySelector: selector => selector.includes("-0") ? {value: "0"} : selector.includes("-2") ? {value: "3"} : null,
        children: [true, false, true].map(checked => ({querySelector: () => checked}))
    };
    const quizQuestionsState = {hidden: true};
    rememberAnswers();
`);
assert.deepEqual(JSON.parse(storage.get("studyQuiz")), {id: "attempt", choices: [0, null, 3]});
assert.equal(run("firstUnanswered()"), 1);
run("saveTabValue(quizDraftKey, null)");
assert.equal(storage.size, 0);
context.sessionStorage = null;
run("rememberAnswers()");
assert.equal(run("readTabValue(quizDraftKey)"), null);
console.log("PASS quiz recovery data, unanswered navigation and unavailable storage");
