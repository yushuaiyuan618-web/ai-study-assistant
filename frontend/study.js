// Each pair is displayed in English or Simplified Chinese.
const studyLabels = {
    home: ["Study Home", "学习首页"], tools: ["Study tools", "学习工具"], library: ["My library", "我的学习"],
    review: ["Review Cards", "复习卡片"], localData: ["Stored on this device", "数据保存在本机"],
    toggleSidebar: ["Toggle sidebar", "展开或收起侧栏"], focus: ["Focus timer", "专注计时"],
    startTimer: ["Start timer", "开始专注"], pauseTimer: ["Pause timer", "暂停计时"],
    resetTimer: ["Reset timer", "重置计时"], timerDone: ["Session complete. Take a break!", "专注结束，休息一下吧！"],
    homeTitle: ["What shall we learn today?", "今天想学点什么？"],
    homeSubtitle: ["Enter a topic, then ask or choose a tool below.", "输入学习主题，直接提问或选择下方工具。"],
    homePrompt: ["Ask a question or enter a topic…", "输入问题或知识点…"],
    withTopic: ["Use this topic", "用这个主题开始"],
    showMore: ["Show more cards", "显示更多卡片"],
    newChat: ["New chat", "新对话"],
    clearChat: ["Start a fresh chat? Saved journal entries will stay.", "结束当前对话并清空上下文？已保存的学习记录会保留。"],
    resumeQuiz: ["Continue quiz", "继续测验"], retryMissed: ["Retry missed questions", "只练错题"],
    resumeFailed: ["Could not restore the quiz. Check the server and reload.", "暂时无法恢复测验，请检查服务后刷新页面。"],
    exitQuiz: ["Exit quiz", "退出测验"], discardQuiz: ["Discard this attempt and return to setup?", "放弃本次作答，返回测验设置吗？"],
    answered: ["Answered", "已答"], unanswered: ["Unanswered", "未答"],
    reviewOffline: ["Could not refresh. Showing your last loaded cards.", "刷新失败，已保留当前卡片和草稿。"],
    documentSyncError: ["Could not refresh materials. Reopen this view to retry.", "资料列表刷新失败，请重新进入学习资料重试。"],
    documentPending: ["Preparing materials…", "正在处理资料…"],
    quick: ["Quick start", "快速开始"], explainHint: ["Break down a concept", "拆解难懂的知识点"],
    quizHint: ["Test your understanding", "用 5 道题检验掌握程度"],
    planHint: ["Plan 7 or 30 days", "制定 7 天或 30 天计划"], docsHint: ["Ask about your notes", "上传资料，带着问题读"],
    recent: ["Recent learning", "最近学习"], viewAll: ["View all ›", "查看全部 ›"], starters: ["Try a question", "试试这些问题"],
    starter1: ["Why is dividing by zero undefined?", "为什么不能用零做除数？"],
    starter2: ["Explain binary search with an example", "用例子讲讲二分查找的原理"],
    starter3: ["How do plants turn light into energy?", "植物如何把光能转化成化学能？"],
    todayTasks: ["Today’s tasks", "今日任务"], newPlan: ["Create a study plan", "制定学习计划"],
    noPlan: ["Set a goal and get daily tasks", "设定目标，把学习拆成每天的小任务"],
    addReview: ["Make a card or save a tricky question", "自建卡片，或从错题和问答中添加"],
    due: ["Due now · {n}", "待复习 · {n} 张"], nextReview: ["Next review", "下次复习"], finished: ["Plan complete", "计划已完成"],
    createCard: ["+ New card", "＋ 新建卡片"], saveCard: ["Save card", "保存卡片"], addCard: ["+ Review card", "＋ 加入复习"],
    editCard: ["Edit card", "编辑卡片"], deleteCard: ["Delete", "删除"], deletePrompt: ["Delete this review card?", "确定要删除这张复习卡片吗？"],
    front: ["Question", "问题"], back: ["Reference answer", "参考答案"], yourRecall: ["Recall the answer before looking. Write it here if you like…", "先试着回忆，可以在这里写下你的答案…"],
    reveal: ["Show answer", "查看答案"], rate: ["How well did you recall it?", "对照答案，你记得怎么样？"],
    feedback: ["Check my reasoning", "AI 点评我的回答"], coach: ["Tutor feedback", "AI 点评"],
    feedbackHint: ["Write your answer first.", "请先写下你的答案。"],
    feedbackPending: ["Checking your reasoning…", "正在分析你的思路…"],
    feedbackError: ["Feedback unavailable. You can still compare and rate your answer.", "暂时无法获取点评，仍可对照答案并自评。"],
    again: ["Forgot · 10 min", "忘了 · 10 分钟"], hard: ["Unsure · 1 day", "模糊 · 1 天"], good: ["Got it · {n} days", "记住了 · {n} 天"],
    editHint: ["Changing the question or answer resets this card’s schedule and ratings.", "修改问题或答案会重置这张卡的复习时间和自评记录。"],
    cardUpdated: ["Card saved", "卡片已保存"],
    weekTotal: ["Last 7 days · {n} ratings", "近 7 天 · 自评 {n} 次"],
    weekGood: ["Got it × {n}", "记住了 {n} 次"],
    weakCards: ["Focus on weak cards · {n}", "巩固薄弱点 · {n} 张"],
    weakDue: ["{n} weak", "其中 {n} 张需巩固"],
    quizCards: ["Saved mistakes · {n}", "重练错题 · {n} 张"],
    matches: ["Practice matches · {n}", "练习搜索结果 · {n} 张"],
    singleCard: ["Single card", "单卡练习"],
    backToDue: ["Back to scheduled reviews", "返回到期复习"],
    lastAgain: ["Last time · Forgot", "上次忘了"],
    lastHard: ["Last time · Unsure", "上次模糊"],
    struggles: ["{n} difficult recalls in 7 days", "近 7 天忘了或模糊 {n} 次"],
    keepAgain: ["Forgot · keep date", "忘了 · 时间不变"],
    keepHard: ["Unsure · keep date", "模糊 · 时间不变"],
    keepGood: ["Got it · keep date", "记住了 · 时间不变"],
    earlyReview: ["Early practice · Scheduled for {n}", "提前练习 · 原定 {n} 复习"],
    reviewIntro: ["Recall first, then compare. Cards are saved locally and kept separately from your journal.", "先回忆，再对照答案。卡片单独保存在本机，清空学习记录不会删除卡片。"],
    emptyDeck: ["Save a question from a lesson or quiz, or write your first card.", "从讲解或测验中收藏一道题，也可以直接写下你的第一个问题。"],
    allDone: ["All caught up", "已完成本轮复习"], deck: ["My cards · {n}", "全部卡片 · {n} 张"],
    findCard: ["Search cards", "搜索问题或答案"], noMatch: ["No matching cards", "没有匹配的卡片"],
    practiceNow: ["Practice", "练习"], dueNow: ["Due now", "待复习"], manual: ["My card", "手动创建"],
    savedCards: ["Added to review · {n}", "已加入复习 · {n} 张"], duplicate: ["Already in review", "卡片已存在"],
    error: ["Could not save or load your progress. Try again.", "暂时无法保存或读取学习进度，请重试。"],
    stale: ["Progress changed elsewhere. Reload to see updates.", "进度已在其他页面更改，请刷新后重试。"],
    invalidCard: ["Enter a question and an answer.", "请填写问题和答案。"],
    missed: ["Save mistakes · {n}", "收藏错题 · {n} 道"], practiceQuiz: ["Quiz me", "测一测"], explainAgain: ["Explain with an example", "举例讲解"],
    activeQuiz: ["Finish your current quiz first.", "请先完成当前测验。"], busy: ["A request is in progress.", "正在生成内容，请稍候。"],
    planStorage: ["One active plan and its checklist are saved locally.", "当前计划和勾选进度会保存在本机，一次保留一份计划。"],
    replacePlan: ["Replace your saved plan and progress once the new plan is ready?", "新计划生成成功后将替换原计划和进度，确认继续吗？"],
    deletePlan: ["Delete plan", "删除计划"], deletePlanPrompt: ["Delete your saved plan and progress?", "确定删除当前计划和进度吗？"],
    resumePlan: ["Return to saved plan", "返回已有计划"], nextTask: ["Next task ↓", "定位到下一项 ↓"],
    completed: ["Tasks done", "已完成任务"], retry: ["Retry", "重试"], planNotSaved: ["Plan not saved", "计划未保存"],
    discardDraft: ["Replace your current draft?", "要替换当前输入框里的草稿吗？"]
};

function studyText(key, count) {
    return translations[currentLanguage][key].replace("{n}", count);
}

function byId(id) {
    return document.getElementById(id);
}

function readTabValue(key) {
    try {
        return JSON.parse(sessionStorage.getItem(key));
    } catch {
        return null;
    }
}

function saveTabValue(key, value) {
    try {
        if (value === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
        // A private tab can still use the current page without restoring it.
    }
}

async function checkGeneration(response, fallback) {
    if (response.ok) return;
    const data = await response.json().catch(() => ({}));
    const error = new Error("Generation failed");
    error.translationKey = errorTranslationKeyByCode[data.detail] || fallback;
    throw error;
}

function studyElement(tag, className, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

function studyButton(key, action, className = "secondary") {
    const button = studyElement("button", className, studyText(key));
    button.type = "button";
    button.dataset.i18n = key;
    button.addEventListener("click", action);
    return button;
}

let noticeTimeout;
function notifyStudy(key, count) {
    const notice = byId("studyNotice");
    notice.textContent = studyText(key, count);
    notice.hidden = false;
    clearTimeout(noticeTimeout);
    noticeTimeout = setTimeout(() => { notice.hidden = true; }, 4200);
}

async function studyApi(path, method = "GET", body) {
    const response = await fetch("/api/study/" + path, {
        method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)
    });
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data.detail === "duplicate_card") throw new Error("duplicate");
        throw new Error(response.status === 409 ? "stale" : "error");
    }
    return response.json();
}

function studyError(error) {
    return ["stale", "duplicate"].includes(error.message) ? error.message : "error";
}

function openTopic(view, topic, useExample = true) {
    if ((view === "quiz" && loadingQuiz) || (view === "study-plan" && (planLoading || isGeneratingStudyPlan)) ||
        (view === "documents" && isAskingDocuments)) {
        notifyStudy("busy");
        return;
    }
    if (view === "quiz" && currentQuiz && !quizQuestionsState.hidden) {
        setActiveView("quiz");
        notifyStudy("activeQuiz");
        return;
    }
    if ((view === "quiz" && isGeneratingQuiz) || (view === "explain" && isExplaining) ||
        (view === "chat" && isSending)) {
        notifyStudy("busy");
        return;
    }
    const input = {quiz: quizTopic, explain: explainTopic, chat: messageInput,
        "study-plan": studyPlanGoal, documents: documentQuestion}[view];
    if (view === "quiz" && currentQuiz) resetQuiz();
    if (view === "study-plan" && currentStudyPlan) resetStudyPlan();
    if (input.value.trim() && input.value !== topic && !confirm(studyText("discardDraft"))) return;
    input.value = topic;
    if (view === "explain") {
        if (useExample) selectExplainStyle("example");
        explainResult.hidden = true;
        clearExplainMessage();
    } else if (view === "documents") {
        clearDocumentAnswer();
        clearDocumentAskMessage();
    } else if (view === "quiz") {
        clearQuizMessage(quizSetupMessage);
    } else if (view === "study-plan") {
        clearStudyPlanMessage();
    }
    setActiveView(view);
    if (view === "chat") {
        resizeMessageInput();
        sendMessage();
    }
    return true;
}

function addStudyActions(container, question, answer, source) {
    const actions = studyElement("div", "study-actions");
    actions.append(
        studyButton("addCard", () => openCardEditor({question, answer, source})),
        studyButton("practiceQuiz", () => openTopic("quiz", question))
    );
    container.append(actions);
}

let recentEntries = [];
let recentVersion = 0;

async function loadRecent() {
    const version = ++recentVersion;
    try {
        const response = await journalFetch("?limit=3");
        const data = await response.json();
        if (version !== recentVersion) return;
        recentEntries = data.entries;
    } catch {
        if (version !== recentVersion) return;
        recentEntries = null;
    }
    renderRecent();
}

function renderRecent() {
    const list = byId("recentList");
    list.replaceChildren();
    const starters = recentEntries?.length === 0;
    byId("recentTitle").textContent = studyText(starters ? "starters" : "recent");
    byId("recentMore").hidden = starters;
    if (!recentEntries) {
        list.append(studyButton("retry", loadRecent));
        return;
    }
    const entries = starters ? [1, 2, 3].map(n => ({question: studyText("starter" + n)})) : recentEntries;
    for (const entry of entries) {
        const button = studyElement("button", "recent-row");
        button.title = entry.question;
        button.append(studyElement("span", "", entry.question));
        if (starters) {
            button.append(studyElement("small", "", "↗"));
            button.onclick = () => openTopic("chat", entry.question);
        } else {
            const date = new Date(entry.created_at).toLocaleDateString(currentLanguage, {month: "short", day: "numeric"});
            button.append(studyElement("small", "", date));
            button.onclick = () => {
                journalKind.value = "all";
                journalSearch.value = "";
                journalFrom.value = "";
                journalTo.value = "";
                journalOrder.value = "newest";
                journalOffset = 0;
                setActiveView("journal", entry.id);
            };
        }
        list.append(button);
    }
}

function updateStudyLanguage() {
    byId("today").textContent = new Date().toLocaleDateString(currentLanguage, {
        weekday: "short", month: "long", day: "numeric"
    });
    renderRecent();
    updatePlanProgress();
    renderReview();
    updateQuickTitle();
}

function updateQuickTitle() {
    document.querySelector(".dash-title").textContent = studyText(byId("homeInput").value.trim() ? "withTopic" : "quick");
}

function setupTimer() {
    let remaining = 1500;
    let interval;
    let end = 0;
    const play = byId("playTimer");
    function tick() {
        if (end) {
            remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
            if (!remaining) {
                end = 0;
                clearInterval(interval);
                notifyStudy("timerDone");
            }
        }
        byId("timer").textContent = [Math.floor(remaining / 60), remaining % 60]
            .map(n => String(n).padStart(2, "0")).join(":");
        play.querySelector("path").setAttribute("d", end ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3v18l15-9z");
        play.dataset.i18nAriaLabel = end ? "pauseTimer" : "startTimer";
        play.setAttribute("aria-label", studyText(play.dataset.i18nAriaLabel));
    }
    play.onclick = () => {
        clearInterval(interval);
        end = end ? 0 : Date.now() + (remaining || 1500) * 1000;
        if (end) interval = setInterval(tick, 1000);
        tick();
    };
    byId("resetTimer").onclick = () => {
        clearInterval(interval);
        remaining = 1500;
        end = 0;
        tick();
    };
}

function initializeStudy() {
    byId("toggleSidebar").onclick = event => {
        const collapsed = document.body.classList.toggle("collapsed");
        event.currentTarget.setAttribute("aria-expanded", !collapsed);
    };
    document.querySelectorAll("[data-open]").forEach(button => {
        button.onclick = () => {
            const input = byId("homeInput");
            const view = button.dataset.open;
            if (button.closest(".quick-tools") && input.value.trim()) {
                if (openTopic(view, input.value.trim(), false)) input.value = "";
            } else setActiveView(view);
        };
    });
    byId("homeInput").oninput = updateQuickTitle;
    byId("newChat").onclick = () => {
        if (isSending) return notifyStudy("busy");
        if (!confirm(studyText("clearChat"))) return;
        messageList.replaceChildren();
        conversationHistory.length = 0;
        welcomeSection.hidden = false;
        byId("newChat").hidden = true;
        messageInput.focus();
    };
    document.querySelectorAll(".suggestion-card").forEach((card, i) => {
        card.onclick = () => setActiveView(["explain", "quiz", "study-plan", "documents"][i]);
    });
    byId("homeForm").onsubmit = event => {
        event.preventDefault();
        const input = byId("homeInput");
        if (input.value.trim()) {
            openTopic("chat", input.value.trim());
            if (!byId("homeView").hidden) return;
            input.value = "";
        }
    };
    setupTimer();
    setupPractice();
    setupReview();
    setupPlan();
    loadRecent();
}
