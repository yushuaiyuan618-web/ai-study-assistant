let reviewCards = [];
let cardRequest = studyApi;
let reviewVersion = 0;
let activeCard = null;
let editingCard = null;
let reviewFailed = false;
let ratingPending = false;
let feedback = null;
const deckPageSize = 20;
let deckLimit = deckPageSize;
let reviewRound = null;
const recallDrafts = new Map();

function isWeak(card) {
    return card.last_grade === "again" || card.last_grade === "hard";
}

function reviewPriority(a, b) {
    const rank = {again: 2, hard: 1};
    return (rank[b.last_grade] || 0) - (rank[a.last_grade] || 0)
        || (b.weekly_struggles || 0) - (a.weekly_struggles || 0)
        || a.due - b.due;
}

function dueCards() {
    return reviewCards.filter(card => card.due <= Date.now() / 1000).sort(reviewPriority);
}

function startRound(label, cards) {
    if (ratingPending) return;
    reviewRound = cards ? {label, ids: cards.map(card => card.id), total: cards.length} : null;
    activeCard = null;
    delete byId("practice").dataset.card;
    renderReview();
    showActivePractice();
}

function showActivePractice() {
    if (byId("reviewView").hidden) return;
    byId("reviewView").scrollTop = 0;
    byId("practice").scrollIntoView({block: "nearest"});
}

function renderReviewSummary() {
    const shortcuts = byId("reviewShortcuts");
    shortcuts.replaceChildren();
    const attempts = reviewCards.reduce((sum, card) => sum + (card.weekly_attempts || 0), 0);
    const struggles = reviewCards.reduce((sum, card) => sum + (card.weekly_struggles || 0), 0);
    byId("reviewStats").textContent = attempts
        ? studyText("weekTotal", attempts) + " · " + studyText("weekGood", attempts - struggles) : "";
    const weak = reviewCards.filter(isWeak);
    const mistakes = reviewCards.filter(card => card.source === "quiz");
    byId("reviewSummary").hidden = !attempts && !weak.length && !mistakes.length;
    for (const [label, cards] of [["weakCards", weak], ["quizCards", mistakes]]) {
        if (!cards.length) continue;
        const button = studyButton(label, () => startRound(label, cards.sort(reviewPriority)));
        button.textContent = studyText(label, cards.length);
        button.disabled = ratingPending;
        shortcuts.append(button);
    }
}

async function loadCards() {
    const version = ++reviewVersion;
    try {
        const cards = await cardRequest("cards");
        if (version !== reviewVersion) return;
        reviewCards = cards;
        const revisions = new Map(cards.map(card => [card.id, card.revision]));
        for (const [id, draft] of recallDrafts) {
            if (revisions.get(id) !== draft.revision) recallDrafts.delete(id);
        }
        if (reviewRound) reviewRound.ids = reviewRound.ids.filter(id => revisions.has(id));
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
    const weakDue = due.filter(isWeak).length;
    const priority = weakDue ? " · " + studyText("weakDue", weakDue) : "";
    byId("reviewHint").textContent = reviewFailed ? studyText("retry") : due.length ? studyText("due", due.length) + priority : next;
    if (byId("reviewView").hidden) return;
    const practice = byId("practice");
    renderReviewSummary();
    byId("deckTitle").textContent = studyText("deck", reviewCards.length);
    byId("reviewWarning").hidden = !reviewFailed || !reviewCards.length;
    if (reviewFailed && !reviewCards.length) {
        practice.replaceChildren(studyElement("p", "", studyText("error")), studyButton("retry", loadCards));
        byId("deck").replaceChildren();
        return;
    }
    activeCard = reviewRound ? reviewCards.find(card => card.id === reviewRound.ids[0]) : activeCard || due[0];
    if (activeCard) {
        renderPractice(activeCard, due.length);
    } else if (reviewRound) {
        practice.replaceChildren(studyElement("h3", "", studyText("allDone")),
            studyButton("backToDue", () => startRound(), "text-link"));
    } else if (reviewCards.length) {
        practice.replaceChildren(studyElement("h3", "", studyText("allDone")), studyElement("p", "muted", next));
    } else {
        practice.replaceChildren(studyElement("p", "", studyText("emptyDeck")));
    }
    renderDeck();
}

function renderDeck() {
    const deck = byId("deck");
    deck.replaceChildren();
    const search = byId("cardSearch").value.trim().toLowerCase();
    const labels = {rag: "documents", chat: "aiChat", map: "knowledgeMap"};
    const matches = search ? reviewCards.filter(card =>
        [card.question, card.answer].some(text => text.toLowerCase().includes(search))) : reviewCards;
    const practice = byId("practiceMatches");
    practice.hidden = !search || !matches.length;
    practice.textContent = studyText("matches", matches.length);
    practice.onclick = () => startRound("matches", matches);
    byId("moreCards").hidden = matches.length <= deckLimit;
    for (const card of matches.slice(0, deckLimit)) {
        const row = studyElement("article", "study-row");
        const info = studyElement("div", "card-info");
        const date = card.due <= Date.now() / 1000 ? studyText("dueNow") : dueDate(card);
        info.append(studyElement("strong", "", card.question),
            studyElement("small", "muted", studyText(labels[card.source] || card.source) + " · " + date));
        if (isWeak(card)) info.append(studyElement("small", "review-reason", lastDifficulty(card)));
        const actions = studyElement("div", "study-actions");
        actions.append(
            studyButton("practiceNow", () => startRound("singleCard", [card])),
            studyButton("editCard", () => openCardEditor(card)),
            studyButton("deleteCard", async () => {
                if (!confirm(studyText("deletePrompt"))) return;
                try {
                    await cardRequest("cards/" + card.id + "?revision=" + card.revision, "DELETE");
                    await loadCards();
                } catch (error) { notifyStudy(studyError(error)); }
            }, "text-link danger")
        );
        row.append(info, actions);
        deck.append(row);
    }
    if (search && !matches.length) deck.textContent = studyText("noMatch");
}

function lastDifficulty(card) {
    const reason = studyText(card.last_grade === "again" ? "lastAgain" : "lastHard");
    return card.weekly_struggles ? reason + " · " + studyText("struggles", card.weekly_struggles) : reason;
}

function practiceHeading(card, count) {
    const heading = studyElement("div", "");
    const progress = reviewRound && (reviewRound.total - reviewRound.ids.length + 1) + "/" + reviewRound.total;
    const label = reviewRound ? studyText(reviewRound.label, progress) : studyText("due", count);
    heading.append(studyElement("small", "count-label", label));
    if (reviewRound) {
        const exit = studyButton("backToDue", () => startRound(), "text-link");
        exit.id = "roundExit";
        exit.disabled = ratingPending;
        heading.append(exit);
    }
    if (isWeak(card)) heading.append(studyElement("small", "review-reason", lastDifficulty(card)));
    if (card.due > Date.now() / 1000) heading.append(studyElement("div", "muted", studyText("earlyReview", dueDate(card))));
    return heading;
}

function ratingButtons(card) {
    const ratings = studyElement("div", "study-actions");
    ratings.id = "ratings";
    const remaining = card.due - Date.now() / 1000;
    for (const grade of ["again", "hard", "good"]) {
        const keep = remaining > 0 && remaining <= {again: 600, hard: 86400, good: Infinity}[grade];
        const key = keep ? {again: "keepAgain", hard: "keepHard", good: "keepGood"}[grade] : grade;
        const button = studyButton(key, () => rateCard(card, grade), "secondary " + grade);
        button.textContent = studyText(key, Math.min(90, Math.max(2, card.interval_days * 2)));
        button.disabled = ratingPending;
        ratings.append(button);
    }
    return ratings;
}

function renderPractice(card, count) {
    const practice = byId("practice");
    const sameCard = practice.dataset.card === card.id + "-" + card.revision;
    const heading = practiceHeading(card, count);
    const ratings = ratingButtons(card);
    // A background refresh must not interrupt the cursor or an active IME composition.
    if (sameCard && document.activeElement === byId("recall") && practice.lang === currentLanguage
        && !feedback?.pending && !byId("recall").readOnly) {
        practice.firstElementChild.replaceWith(heading);
        byId("ratings").replaceWith(ratings);
        return;
    }
    practice.lang = currentLanguage;
    if (!sameCard) feedback = null;
    const draft = sameCard ? byId("recall")?.value : recallDrafts.get(card.id)?.value;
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
    recall.oninput = () => {
        feedback = null;
        coach.hidden = true;
        recallDrafts.set(card.id, {revision: card.revision, value: recall.value});
    };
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
    reference.append(studyElement("strong", "", studyText("back")), answer, studyElement("p", "", studyText("rate")), ratings);
    const reveal = studyButton("reveal", () => {
        reference.hidden = false;
        reveal.hidden = true;
        reference.scrollIntoView({block: "nearest"});
    }, "primary");
    reveal.hidden = Boolean(shown);
    reference.hidden = !shown;
    const actions = studyElement("div", "study-actions");
    actions.append(reveal);
    if (cardRequest === studyApi) actions.append(check);
    practice.replaceChildren(heading, question, recall, actions, coach, reference);
}

async function rateCard(card, grade) {
    if (ratingPending) return;
    ratingPending = true;
    renderReview();
    try {
        const result = await cardRequest("cards/" + card.id + "/rate", "POST", {grade, revision: card.revision});
        // Keep a successful rating even if the follow-up refresh fails.
        card.due = result.due;
        card.revision += 1;
        card.interval_days = result.interval_days;
        card.last_grade = grade;
        card.weekly_attempts = (card.weekly_attempts || 0) + 1;
        card.weekly_struggles = (card.weekly_struggles || 0) + Number(grade !== "good");
        recallDrafts.delete(card.id);
        if (reviewRound) reviewRound.ids = reviewRound.ids.filter(id => id !== card.id);
        reviewCards.sort((a, b) => a.due - b.due);
        activeCard = null;
        await loadCards();
        showActivePractice();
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
    byId("editHint").hidden = !card.id;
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
            await cardRequest("cards/" + card.id, "PUT", {question, answer, revision: card.revision});
        } else {
            const result = await cardRequest("cards", "POST", [{question, answer, source: card.source}]);
            if (!result.added) throw new Error("duplicate");
        }
        byId("cardDialog").close();
        notifyStudy(card.id ? "cardUpdated" : "savedCards", 1);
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

function setupReview(request = studyApi) {
    cardRequest = request;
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
