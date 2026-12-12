// Public edition. All card operations stay in the visitor's browser.
let currentLanguage = "zh";
const translations = {zh: {}, en: {}};
const browserLabels = {
    title: ["AI Study Assistant", "AI 学习助手"],
    portfolio: ["Portfolio", "返回作品集"],
    switchLanguage: ["中文", "EN"],
    welcome: ["Time to focus", "开始专注学习"],
    instructions: ["Set a timer and recall a concept in your own words.", "设定专注时长，用自己的话复述一个知识点。"],
    examples: ["Try 3 machine learning cards", "试练 3 张机器学习卡片"],
    getFull: ["Use local AI ↓", "使用 AI 完整版 ↓"],
    reviewIntro: ["Web edition · Cards are stored only in this browser.", "网页版 · 卡片仅保存在当前浏览器，清除网站数据会删除卡片。"],
    temporary: ["Storage unavailable. Changes last until you reload.", "浏览器限制了存储，刷新后本次修改将丢失。"],
    emptyDeck: ["Make a card or try the sample set above.", "写下想记住的问题，也可以先试练上方的示例卡片。"],
    journalCancel: ["Cancel", "取消"],
    sample: ["Example", "示例"],
    full: ["Full edition with local AI", "本机 AI 完整版"],
    fullHint: ["Start the full app and Ollama on this device for chat, document Q&A, quizzes and AI feedback. Web cards stay separate.", "在这台设备上启动学习助手和 Ollama 后，即可使用 AI 对话、资料问答、测验和点评。网页版卡片与本机版分开保存。"],
    openLocal: ["Open running app", "打开已启动的本机版"],
    setup: ["Setup guide", "查看安装步骤"]
};
for (const [key, [en, zh]] of Object.entries({...studyLabels, ...browserLabels})) {
    translations.en[key] = en;
    translations.zh[key] = zh;
}

function setLanguage(language) {
    currentLanguage = language;
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
    document.title = studyText("title");
    for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = studyText(node.dataset.i18n);
    for (const node of document.querySelectorAll("[data-i18n-placeholder]")) node.placeholder = studyText(node.dataset.i18nPlaceholder);
    for (const node of document.querySelectorAll("[data-i18n-aria-label]")) node.setAttribute("aria-label", studyText(node.dataset.i18nAriaLabel));
    saveTabValue("studyWebLanguage", language);
    refreshFocusTimer();
    renderReview();
}

function renderMarkdown(container, text) {
    container.textContent = text;
}

const deckKey = "studyWeb.cards.v1";
let temporaryCards = null;
try {
    localStorage.setItem("studyWeb.check", "1");
    localStorage.removeItem("studyWeb.check");
} catch {
    temporaryCards = [];
    byId("temporary").hidden = false;
}

function schedule(card, grade, now) {
    let days = grade === "again" ? 0 : grade === "hard" ? 1 : Math.min(90, Math.max(2, card.interval_days * 2));
    let due = now + (days * 86400 || 600);
    if (card.due > now) {
        due = grade === "good" ? card.due : Math.min(due, card.due);
        days = Math.min(days, card.interval_days);
    }
    card.due = due;
    card.interval_days = days;
    card.last_grade = grade;
    card.history.push({time: now, grade});
    card.revision++;
}

function browserCards(path, method = "GET", body) {
    const cards = temporaryCards ? structuredClone(temporaryCards) : JSON.parse(localStorage.getItem(deckKey) || "[]");
    const now = Math.floor(Date.now() / 1000);
    for (const card of cards) card.history = card.history.filter(item => item.time >= now - 7 * 86400);
    if (method === "GET") {
        return cards.sort((a, b) => a.due - b.due).map(card => ({
            ...card, weekly_attempts: card.history.length,
            weekly_struggles: card.history.filter(item => item.grade !== "good").length
        }));
    }
    const duplicate = data => cards.some(card => card.question === data.question && card.answer === data.answer);
    let result = {added: 0};
    if (path === "cards" && method === "POST") {
        for (const data of body) {
            if (duplicate(data)) continue;
            cards.push({...data, id: crypto.randomUUID(), due: now, revision: 0, interval_days: 0, history: []});
            result.added++;
        }
    } else {
        const [route, query] = path.split("?");
        const card = cards.find(item => item.id === route.split("/")[1]);
        const revision = body?.revision ?? Number(new URLSearchParams(query).get("revision"));
        if (!card || card.revision !== revision) throw new Error("stale");
        if (method === "DELETE") {
            cards.splice(cards.indexOf(card), 1);
        } else if (method === "PUT") {
            if (card.question === body.question && card.answer === body.answer) return;
            if (duplicate(body)) throw new Error("duplicate");
            Object.assign(card, body, {due: now, revision: revision + 1, interval_days: 0, history: [], last_grade: null});
        } else if (route.endsWith("/rate")) {
            schedule(card, body.grade, now);
            result = card;
        }
    }
    if (temporaryCards) temporaryCards = cards;
    else localStorage.setItem(deckKey, JSON.stringify(cards));
    return result;
}

const samples = {
    zh: [
        ["为什么要把验证集和测试集分开？", "验证集用于选择模型和调参。测试集留到最后评估，避免反复根据测试结果调整模型而高估它的泛化能力。"],
        ["训练准确率上升，验证准确率却下降，可能发生了什么？", "可能出现了过拟合。模型学到了训练样本中特有的噪声，可以尝试早停或正则化，再比较验证结果。"],
        ["学习率过大时，为什么损失反而可能变大？", "每次更新都可能越过更优的参数位置，导致损失震荡甚至发散。可以降低学习率并观察训练曲线。"]
    ],
    en: [
        ["Why keep validation and test sets separate?", "Use validation for model selection. Repeated tuning on test results can bias the final estimate of generalization."],
        ["Training accuracy rises while validation accuracy falls. What might be happening?", "The model may be overfitting the training data. Try early stopping or regularization and compare validation performance."],
        ["Why might a high learning rate increase the loss?", "The updates may overshoot a minimum. Try a smaller step size and inspect the loss curve."]
    ]
};
byId("examples").onclick = async () => {
    const examples = samples[currentLanguage].map(([question, answer]) => ({question, answer, source: "sample"}));
    try {
        browserCards("cards", "POST", examples);
        await loadCards();
        const matches = reviewCards.filter(card => examples.some(item => item.question === card.question && item.answer === card.answer));
        startRound("sample", matches);
    } catch { notifyStudy("error"); }
};
byId("language").onclick = () => setLanguage(currentLanguage === "zh" ? "en" : "zh");
window.addEventListener("storage", event => {
    if (event.key === deckKey || event.key === null) loadCards();
});
byId("reviewView").hidden = false;
setLanguage(readTabValue("studyWebLanguage") === "en" ? "en" : "zh");
setupTimer();
setupReview(browserCards);
