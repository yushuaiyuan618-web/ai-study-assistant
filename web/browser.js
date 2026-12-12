// Public edition. Keep the previous web deck and its storage key.
Object.assign(studyLabels, {
    deepSearch: ["Deep search", "深度检索"],
    deepInfo: ["Find links across notes and languages. First use downloads BGE-M3 (438 MB) and Qwen3 (397 MB) from Hugging Face. Use Wi-Fi on a computer. Turn off for fast keyword search.", "跨语言、跨资料查找证据。启用后首次提问从 Hugging Face 下载 BGE-M3（438 MB）和 Qwen3（397 MB），建议使用电脑和 Wi-Fi。关闭后使用快速关键词检索。"],
    deepDevice: ["Free on this device. No account needed.", "本机免费运行，无需登录。"],
    deepCloud: ["Local search. The final question and excerpts use your Puter balance.", "本机检索。最终问题和引用片段会发给 Puter，使用你的云端额度。"],
    deepFailure: ["Deep search unavailable. Check network, storage and memory, or turn it off to use keyword search.", "深度检索暂不可用。请检查网络、存储空间和内存，或关闭深度检索使用关键词模式。"],
    deepLoading: ["Loading BGE-M3", "加载 BGE-M3"],
    deepIndex: ["Encoding passages", "生成段落向量"],
    deepQuery: ["Searching your materials", "匹配问题与资料"],
    deepJudge: ["Checking evidence · round {n}", "核对证据 · 第 {n} 轮"],
    deepResult: ["Deep search · {n} passage(s) indexed", "深度检索 · 已索引 {n} 段"],
    deepPartial: ["Evidence scoring incomplete. Check the retrieved sources.", "证据评分未完成，请核对检索到的原文。"],
    portfolio: ["Portfolio", "返回作品集"], sample: ["Sample", "示例"],
    examples: ["Try three machine learning cards", "试练 3 张机器学习卡片"],
    temporary: ["Storage blocked. Changes last until reload.", "浏览器限制了存储，刷新后本次修改会丢失。"],
    chooseAI: ["Choose AI", "选择 AI"], stopAI: ["Cancel", "取消"],
    aiHint: ["No installation. Check important facts and calculations yourself.", "无需安装软件。AI 可能答错，请核对重要知识和计算。"],
    deviceTitle: ["On this device · Qwen3 0.6B", "浏览器运行 · Qwen3 0.6B"],
    deviceInfo: ["No account needed. The first use downloads about 397 MB from Hugging Face. Use Wi-Fi and keep this tab open. Your prompts stay here. Smaller devices may run slowly.", "免登录，问题留在本设备。首次从 Hugging Face 下载约 397 MB 模型，建议使用 Wi-Fi 并保持页面打开。手机可能较慢或内存不足。"],
    deviceStart: ["Use browser AI", "使用浏览器 AI"], deviceActive: ["Browser AI", "浏览器 AI"],
    cloudTitle: ["Cloud · Puter", "云端运行 · Puter"],
    cloudInfo: ["Sign in with Puter. Requests send the question, relevant chat history, card content or document excerpts to Puter and its model provider. Your Puter allowance or balance is used. Avoid sensitive content.", "需登录 Puter。提问、相关聊天上下文、练习卡片或资料片段会发往 Puter 及其模型提供方，消耗你个人账号的额度或余额。请勿提交敏感内容。"],
    cloudTerms: ["Usage and costs", "额度和费用说明"], cloudStart: ["Connect Puter", "连接 Puter"], cloudActive: ["Puter AI", "云端 AI · Puter"],
    cloudReady: ["Click again to sign in with Puter.", "请再次点击，打开 Puter 登录窗口。"],
    cloudFailed: ["Could not connect. Check sign-in and pop-up permissions.", "连接失败，请检查网络、登录状态和弹窗权限。"],
    fullSetup: ["Desktop setup & source", "桌面版安装与项目源码"],
    engineFailed: ["AI unavailable. Check the network or switch AI above and retry.", "AI 暂时不可用。请检查网络、设备内存或切换上方的 AI 后重试。"],
    aiCancelled: ["Cancelled. You can retry when ready.", "已取消，准备好后可重试。"],
    aiFormat: ["Incomplete result. Please try a narrower topic or switch AI.", "生成结果不完整，请缩小主题范围或切换 AI 后重试。"],
    aiWorking: ["Generating…", "正在生成…"], aiLoading: ["Loading model", "正在加载模型"],
    aiBusy: ["Another request is running. Please wait.", "已有生成任务，请等待完成。"],
    localData: ["Saved in this browser", "数据保存在浏览器"],
    resumeFailed: ["Quiz recovery failed. Please reload this tab.", "暂时无法恢复测验，请刷新当前标签页重试。"],
    documentsViewSubtitle: ["Files are processed in this tab. Remove them or close the tab to clear them.", "资料在当前标签页处理，移除或关闭标签页后清除。"],
    journalLocalHint: ["Answers are stored in this browser. Clear records on shared devices.", "记录保存在本浏览器。共用设备请在离开前清除记录。"],
    journalRag: ["Document Q&A", "资料问答"], reviewIntro: ["Recall first, then compare. Cards are saved separately in this browser.", "先回忆，再对照答案。复习卡片单独保存在本浏览器。"],
    mapSubtitle: ["Questions and key ideas from saved answers. Links indicate co-occurrence.", "从已保存的问答提取知识点，连线表示在同一条记录中出现。"],
    aiGenerationError: ["AI generation failed. Check your AI selection and retry.", "生成失败，请检查 AI 选择后重试。"],
    connectionError: ["Unable to complete the request. Please retry.", "请求未完成，请重试。"]
});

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

window.addEventListener("storage", event => {
    if (event.key === deckKey || event.key === null) loadCards();
    if (event.key === "studyWeb.entries" || event.key === null) {
        mapState.loaded = false;
        loadRecent();
        if (!journalView.hidden) loadJournal();
    }
});
