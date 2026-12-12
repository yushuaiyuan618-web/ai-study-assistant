let reviewCards = [];
let reviewVersion = 0;
let activeCard = null;
let editingCard = null;
let reviewFailed = false;
let ratingPending = false;
let feedback = null;
const deckPageSize = 20;
let deckLimit = deckPageSize;

function dueCards() {
    return reviewCards.filter(card => card.due <= Date.now() / 1000);
}

async function loadCards() {
    const version = ++reviewVersion;
    try {
        const cards = await studyApi("cards");
        if (version !== reviewVersion) return;
        reviewCards = cards;
        reviewFailed = false;
        if (activeCard) {
            activeCard = cards.find(card => card.id === activeCard.id && card.revision === activeCard.revision);
        }
    } catch {
        if (version !== reviewVersion) return;
        reviewFailed = true;
    }
    renderReview();
}

function dueDate(card) {
    return new Date(card.due * 1000).toLocaleString(currentLanguage, {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
}

function renderReview() {
    const due = dueCards();
    const badge = byId("dueBadge");
    badge.textContent = due.length;
    badge.hidden = !due.length || reviewFailed;
    const next = reviewCards.length ? studyText("nextReview") + " · " + dueDate(reviewCards[0]) : studyText("addReview");
    byId("reviewHint").textContent = reviewFailed ? studyText("retry") : due.length ? studyText("due", due.length) : next;
    if (byId("reviewView").hidden) return;
    const practice = byId("practice");
    byId("deckTitle").textContent = studyText("deck", reviewCards.length);
    byId("reviewWarning").hidden = !reviewFailed || !reviewCards.length;
    if (reviewFailed && !reviewCards.length) {
        practice.replaceChildren(studyElement("p", "", studyText("error")), studyButton("retry", loadCards));
        byId("deck").replaceChildren();
        return;
    }
    activeCard = activeCard || due[0];
    if (activeCard) {
        renderPractice(activeCard, due.length);
    } else if (reviewCards.length) {
        practice.replaceChildren(studyElement("h3", "", studyText("allDone")), studyElement("p", "muted", next));
    } else {
        practice.replaceChildren(studyElement("p", "", studyText("emptyDeck")),
            studyButton("createCard", () => openCardEditor(), "primary"));
    }
    renderDeck();
}

function renderDeck() {
    const deck = byId("deck");
    deck.replaceChildren();
    const search = byId("cardSearch").value.trim().toLowerCase();
    const labels = {rag: "documents", chat: "aiChat"};
    byId("moreCards").hidden = true;
    for (const card of reviewCards) {
        if (search && ![card.question, card.answer].some(text => text.toLowerCase().includes(search))) continue;
        if (deck.childElementCount >= deckLimit) {
            byId("moreCards").hidden = false;
            break;
        }
        const row = studyElement("article", "study-row");
        const info = studyElement("div", "card-info");
        const date = card.due <= Date.now() / 1000 ? studyText("dueNow") : dueDate(card);
        info.append(studyElement("strong", "", card.question),
            studyElement("small", "muted", studyText(labels[card.source] || card.source) + " · " + date));
        const actions = studyElement("div", "study-actions");
        actions.append(
            studyButton("practiceNow", () => {
                activeCard = card;
                renderReview();
                byId("reviewView").scrollTop = 0;
            }),
            studyButton("editCard", () => openCardEditor(card)),
            studyButton("deleteCard", async () => {
                if (!confirm(studyText("deletePrompt"))) return;
                try {
                    await studyApi("cards/" + card.id + "?revision=" + card.revision, "DELETE");
                    await loadCards();
                } catch (error) { notifyStudy(studyError(error)); }
            }, "text-link danger")
        );
        row.append(info, actions);
        deck.append(row);
    }
    if (search && !deck.childElementCount) deck.textContent = studyText("noMatch");
}

function renderPractice(card, count) {
    const practice = byId("practice");
    const sameCard = practice.dataset.card === card.id + "-" + card.revision;
    if (!sameCard) feedback = null;
    const draft = sameCard ? byId("recall")?.value : "";
    const shown = sameCard && byId("reference") && !byId("reference").hidden;
    practice.dataset.card = card.id + "-" + card.revision;
    const question = studyElement("div", "markdown-content practice-question");
    renderMarkdown(question, card.question);
    const recall = studyElement("textarea", "");
    recall.id = "recall";
    recall.maxLength = 2000;
    recall.placeholder = studyText("yourRecall");
    recall.setAttribute("aria-label", recall.placeholder);
    recall.value = draft || "";
    const coach = studyElement("div", "coach markdown-content");
    coach.setAttribute("role", "status");
    const check = studyButton("feedback", async () => {
        const attempt = recall.value.trim();
        if (!attempt) {
            notifyStudy("feedbackHint");
            recall.focus();
            return;
        }
        const request = {pending: true};
        feedback = request;
        renderReview();
        try {
            const result = await studyApi("feedback", "POST", {
                card_id: card.id, revision: card.revision, attempt, language: currentLanguage
            });
            request.reply = result.reply;
        } catch (error) {
            request.error = error.message === "stale" ? "stale" : "feedbackError";
        } finally {
            request.pending = false;
            if (feedback === request) renderReview();
        }
    });
    recall.oninput = () => { feedback = null; coach.hidden = true; };
    check.disabled = recall.readOnly = Boolean(feedback?.pending);
    coach.hidden = !feedback;
    if (feedback?.reply) {
        const body = studyElement("div", "");
        renderMarkdown(body, feedback.reply);
        coach.append(studyElement("strong", "", studyText("coach")), body);
    } else if (feedback) {
        coach.textContent = studyText(feedback.error || "feedbackPending");
    }
    const reference = studyElement("div", "reference");
    reference.id = "reference";
    const answer = studyElement("div", "markdown-content");
    renderMarkdown(answer, card.answer);
    const ratings = studyElement("div", "study-actions");
    for (const grade of ["again", "hard", "good"]) {
        const button = studyButton(grade, () => rateCard(card, grade), "secondary " + grade);
        button.textContent = studyText(grade, Math.min(90, Math.max(2, card.interval_days * 2)));
        button.disabled = ratingPending;
        ratings.append(button);
    }
    reference.append(studyElement("strong", "", studyText("back")), answer, studyElement("p", "", studyText("rate")), ratings);
    const reveal = studyButton("reveal", () => {
        reference.hidden = false;
        reveal.hidden = true;
        reference.scrollIntoView({block: "nearest"});
    }, "primary");
    reveal.hidden = Boolean(shown);
    reference.hidden = !shown;
    const actions = studyElement("div", "study-actions");
    actions.append(reveal, check);
    practice.replaceChildren(studyElement("small", "count-label", studyText("due", count)), question, recall, actions, coach, reference);
}

async function rateCard(card, grade) {
    if (ratingPending) return;
    ratingPending = true;
    renderReview();
    try {
        const result = await studyApi("cards/" + card.id + "/rate", "POST", {grade, revision: card.revision});
        // Keep a successful rating even if the follow-up refresh fails.
        card.due = result.due;
        card.revision += 1;
        card.interval_days = result.interval_days;
        reviewCards.sort((a, b) => a.due - b.due);
        activeCard = null;
        await loadCards();
        byId("reviewView").scrollTop = 0;
    } catch (error) {
        notifyStudy(studyError(error));
        if (error.message === "stale") await loadCards();
    } finally {
        ratingPending = false;
        renderReview();
    }
}

function openCardEditor(card = {source: "manual"}) {
    editingCard = card;
    byId("cardTitle").textContent = studyText(card.id ? "editCard" : "addCard");
    byId("front").value = card.question || "";
    byId("back").value = card.answer || "";
    byId("cardError").textContent = "";
    byId("cardDialog").showModal();
}

async function saveCard(event) {
    event.preventDefault();
    const card = editingCard;
    const question = byId("front").value.trim();
    const answer = byId("back").value.trim();
    if (!question || !answer) {
        byId("cardError").textContent = studyText("invalidCard");
        return;
    }
    const button = byId("cardForm").querySelector(".primary");
    button.disabled = true;
    try {
        if (card.id) {
            await studyApi("cards/" + card.id, "PUT", {question, answer, revision: card.revision});
        } else {
            const result = await studyApi("cards", "POST", [{question, answer, source: card.source}]);
            if (!result.added) throw new Error("duplicate");
        }
        byId("cardDialog").close();
        notifyStudy("savedCards", 1);
        await loadCards();
    } catch (error) {
        byId("cardError").textContent = studyText(studyError(error));
    } finally {
        button.disabled = false;
    }
}

function quizFollowUp(mistakes, retryId) {
    const actions = byId("quizFollowUp");
    actions.replaceChildren();
    if (!mistakes.length) return;
    if (retryId) actions.append(studyButton("retryMissed", () => resumeQuiz(retryId), "primary"));
    const save = studyButton("missed", async () => {
        save.disabled = true;
        try {
            const {added} = await studyApi("cards", "POST", mistakes);
            notifyStudy(added ? "savedCards" : "duplicate", added);
            await loadCards();
        } catch (error) {
            notifyStudy(studyError(error));
        } finally {
            save.disabled = false;
        }
    }, "secondary");
    save.removeAttribute("data-i18n");
    save.dataset.missed = mistakes.length;
    save.textContent = studyText("missed", mistakes.length);
    actions.append(save, studyButton("review", () => setActiveView("review"), "text-link"));
}

function setupReview() {
    byId("refreshReview").onclick = loadCards;
    byId("createCard").onclick = () => openCardEditor();
    byId("cancelCard").onclick = () => byId("cardDialog").close();
    byId("cardForm").onsubmit = saveCard;
    byId("cardSearch").oninput = () => {
        deckLimit = deckPageSize;
        renderDeck();
    };
    byId("moreCards").onclick = () => {
        deckLimit += deckPageSize;
        renderDeck();
    };
    loadCards();
    // Update due times without interrupting a typed recall attempt.
    setInterval(() => {
        const count = dueCards().length;
        if (Number(byId("dueBadge").textContent) !== count) renderReview();
    }, 15000);
}
