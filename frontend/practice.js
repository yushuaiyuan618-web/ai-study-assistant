// The tab remembers only a session ID and selected indexes. Answer keys stay on the server.
const quizDraftKey = "studyQuiz";
let loadingQuiz = false;

function rememberAnswers() {
    const choices = getSelectedQuizAnswers();
    saveTabValue(quizDraftKey, {id: currentQuiz.quiz_id, choices});
    updateQuizProgress();
}

function focusQuestion(index) {
    const question = quizQuestionList.children[index];
    if (!question) return;
    question.scrollIntoView({block: "start"});
    const input = question.querySelector("input:checked") || question.querySelector("input");
    input.focus({preventScroll: true});
}

function firstUnanswered() {
    return [...quizQuestionList.children].findIndex(item => !item.querySelector("input:checked"));
}

function updateQuizProgress() {
    const running = currentQuiz && !quizQuestionsState.hidden;
    byId("quizTask").hidden = !running;
    if (!running) return;
    const count = quizQuestionList.querySelectorAll("input:checked").length;
    const progress = count + "/" + currentQuiz.questions.length;
    byId("answeredCount").textContent = studyText("answered") + " " + progress;
    byId("quizHint").textContent = progress + " · " + currentQuiz.topic;
    const steps = byId("questionSteps");
    steps.replaceChildren();
    currentQuiz.questions.forEach((_, index) => {
        const step = studyElement("button", "", index + 1);
        step.type = "button";
        const done = Boolean(quizQuestionList.children[index].querySelector("input:checked"));
        step.classList.toggle("done", done);
        step.setAttribute("aria-label", formatQuizQuestionNumber(index + 1) + " " + studyText(done ? "answered" : "unanswered"));
        step.onclick = () => focusQuestion(index);
        steps.append(step);
    });
}

function startQuiz(quiz, choices = []) {
    currentQuiz = quiz;
    quizTopic.value = quiz.topic;
    selectQuizDifficulty(quiz.difficulty);
    const key = quiz.retry ? "retryMissed" : "quizQuestionsTitle";
    byId("quizMode").dataset.i18n = key;
    byId("quizMode").textContent = studyText(key);
    clearQuizMessage(quizSetupMessage);
    quizResultList.replaceChildren();
    byId("quizFollowUp").replaceChildren();
    renderQuizQuestions();
    for (const [index, choice] of choices.entries()) {
        if (!Number.isInteger(choice)) continue;
        const option = quizQuestionList.children[index]?.querySelectorAll("input")[choice];
        if (option) {
            option.checked = true;
            option.parentElement.classList.add("selected");
        }
    }
    rememberAnswers();
}

async function resumeQuiz(id, choices = []) {
    if (loadingQuiz || isGeneratingQuiz || isSubmittingQuiz) return;
    loadingQuiz = true;
    quizGenerateButton.disabled = true;
    quizNewButton.disabled = true;
    try {
        const response = await fetch("/api/quiz/" + encodeURIComponent(id));
        if (response.status === 404) {
            saveTabValue(quizDraftKey, null);
            if (currentQuiz) notifyStudy("quizExpired");
            else returnToQuizSetup("quizExpired", "error");
            return;
        }
        if (!response.ok) throw new Error();
        startQuiz(await response.json(), choices);
    } catch {
        notifyStudy("resumeFailed");
    } finally {
        loadingQuiz = false;
        quizGenerateButton.disabled = false;
        quizNewButton.disabled = false;
    }
}

function setupPractice() {
    const draft = readTabValue(quizDraftKey);
    if (typeof draft?.id === "string" && Array.isArray(draft.choices)) resumeQuiz(draft.id, draft.choices);
    byId("quizTask").onclick = () => {
        setActiveView("quiz");
        const index = firstUnanswered();
        if (index >= 0) focusQuestion(index);
        else quizSubmitButton.focus();
    };
    byId("exitQuiz").onclick = async () => {
        if (isSubmittingQuiz || !confirm(studyText("discardQuiz"))) return;
        const id = currentQuiz.quiz_id;
        saveTabValue(quizDraftKey, null);
        returnToQuizSetup();
        quizTopic.focus();
        // A disconnected server will evict abandoned sessions at the store limit.
        await fetch("/api/quiz/" + encodeURIComponent(id), {method: "DELETE"}).catch(() => {});
    };
}
