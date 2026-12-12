// The web export uses the same response shapes as FastAPI without exposing a
// shared server, uploading files or intercepting third-party requests.
async function webRoute(path, method, body, params) {
    if (path.startsWith("study/cards")) return browserCards(path.slice(6) + (params.size ? "?" + params : ""), method, body);
    if (path.startsWith("study/plan")) return planRequest(path.slice(6), method, body);
    if (path.startsWith("journal")) return journalRequest(path.slice(8), method, params, body);
    if (path.startsWith("knowledge/")) return knowledgeRequest(path.slice(10));
    if (path === "documents/ask") return webAI.run(generate => answerMaterials(generate, body));
    if (path.startsWith("documents")) return documentRequest(path.slice(10), method, body);
    if (path === "quiz/generate") return webAI.run(generate => makeQuiz(generate, body));
    if (path.startsWith("quiz/")) return quizAction(path.slice(5), method, body);
    if (path === "study-plan") return webAI.run(generate => makePlan(generate, body));
    if (path === "study/feedback") return webAI.run(generate => recallFeedback(generate, body));
    if (path === "chat" || path === "explain") {
        const reply = await webAI.run(generate => tutorReply(generate, path, body));
        return {reply, journal_status: saveAnswer(body.message || body.topic, reply, path)};
    }
    throw new Error("unknown_route");
}

async function webRequest(path, options = {}) {
    const url = new URL(path, document.baseURI);
    try {
        options.signal?.throwIfAborted();
        const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
        const result = await webRoute(url.pathname.slice(5), options.method || "GET", body, url.searchParams);
        return result instanceof Response ? result : Response.json(result ?? null);
    } catch (error) {
        const detail = error.message === "duplicate" ? "duplicate_card" : error.message;
        const status = detail === "stale" || detail === "duplicate_card" ? 409 : detail === "quiz_not_found" ? 404 : 400;
        return Response.json({detail}, {status});
    }
}
