// Store each visitor's records in their own browser. Only quiz and document state is tab-scoped.
const volatileRecords = new Map();

function webRead(key, fallback, tab = false) {
    if (volatileRecords.has(key)) return structuredClone(volatileRecords.get(key));
    try {
        const store = tab ? sessionStorage : localStorage;
        return JSON.parse(store.getItem("studyWeb." + key)) ?? fallback;
    } catch { return fallback; }
}

function webSave(key, value, tab = false) {
    try {
        const store = tab ? sessionStorage : localStorage;
        if (value === null) store.removeItem("studyWeb." + key);
        else store.setItem("studyWeb." + key, JSON.stringify(value));
        volatileRecords.delete(key);
    } catch (error) {
        if (error.name === "QuotaExceededError" && !tab && !temporaryCards) throw error;
        volatileRecords.set(key, structuredClone(value));
        byId("temporary").hidden = false;
    }
    if (key === "entries") mapState.loaded = false;
    return value;
}

function planRequest(path, method, body) {
    const current = webRead("plan", null);
    if (method === "GET") return current;
    if (method === "PUT") {
        if (body.previous_id !== current?.id) throw new Error("stale");
        const {plan, daily_minutes, level} = body;
        return webSave("plan", {id: crypto.randomUUID(), plan, daily_minutes, level, completed: []});
    }
    if (!current || path !== "plan/" + current.id) throw new Error("stale");
    if (method === "DELETE") return webSave("plan", null);
    const key = body.day + "-" + body.index;
    current.completed = current.completed.filter(item => item !== key);
    if (body.done) current.completed.push(key);
    return webSave("plan", current);
}

function saveAnswer(question, answer, module, sources = []) {
    if (!webRead("auto", true)) return "disabled";
    const entries = webRead("entries", []);
    entries.unshift({id: crypto.randomUUID(), question, answer, module, sources, starred: false, created_at: new Date().toISOString()});
    try {
        webSave("entries", entries);
        return "saved";
    } catch { return "error"; }
}

function journalRequest(path, method, params, body) {
    if (path === "settings") {
        if (method === "PUT") webSave("auto", body.auto_record);
        return {auto_record: webRead("auto", true)};
    }
    const entries = webRead("entries", []);
    if (method === "DELETE") {
        if (!path && !body?.confirmed) throw new Error("confirmation");
        return webSave("entries", path ? entries.filter(entry => entry.id !== path) : []);
    }
    if (method === "PATCH") {
        const entry = entries.find(item => item.id === path);
        if (!entry) throw new Error("stale");
        entry.starred = body.starred;
        return webSave("entries", entries);
    }
    const term = body?.search?.trim().toLowerCase();
    const kind = params.get("kind");
    const start = Date.parse(params.get("start"));
    const end = Date.parse(params.get("end"));
    const matches = entries.filter(entry => {
        const time = Date.parse(entry.created_at);
        if (time < start || time >= end) return false;
        if (kind === "starred" && !entry.starred || kind === "normal" && entry.starred) return false;
        return !term || [entry.question, entry.answer].some(text => text.toLowerCase().includes(term));
    });
    if (params.get("order") === "oldest") matches.reverse();
    if (path.startsWith("export")) return journalDownload(matches, params.get("language"));
    const offset = Number(params.get("offset"));
    const total = entries.length;
    const starred = entries.filter(entry => entry.starred).length;
    return {entries: matches.slice(offset, offset + Number(params.get("limit") || 50)),
        filtered_count: matches.length, stats: {total, starred, normal: total - starred}};
}

// Only connect concepts that the saved answer actually mentions. Removing the
// record also removes its evidence when the graph is refreshed.
function knowledgeRequest(path) {
    const entries = webRead("entries", []);
    const groups = new Map();
    for (const entry of entries) {
        const id = entry.module;
        const key = {chat: "aiChat", explain: "explain", rag: "documents"}[id];
        groups.set(id, {id, name: studyText(key)});
    }
    if (path === "topics") return {items: [...groups.values()]};
    const [type, key, view] = path.split("/");
    const group = type === "topics" ? key : key.split("-")[0];
    const nodes = new Map();
    const edges = new Map();
    function concept(name, definition, entry, index) {
        const normalized = name.trim().toLowerCase();
        if (!nodes.has(normalized)) nodes.set(normalized, {
            id: group + "-" + entry.id + "-" + index, name, definition,
            topic_name: groups.get(group)?.name, aliases: [], keywords: []
        });
        return nodes.get(normalized);
    }
    for (const entry of entries) {
        if (entry.module !== group) continue;
        const main = concept(entry.question.slice(0, 120), entry.answer, entry, 0);
        const terms = Array.from(entry.answer.matchAll(/\*\*([^*\n]{2,45})\*\*/g)).slice(0, 8);
        // Smaller models sometimes omit emphasis. Also accept clearly stated
        // definitions, without inferring prerequisite relationships.
        const definition = entry.answer.match(/^([^，。！？,.?!*\n]{2,32}?)(?:是指|是一|指的是| refers to | is a | is the )/i);
        if (definition) terms.push([definition[1], definition[1]]);
        for (const [i, match] of terms.entries()) {
            const name = match[1].trim();
            if (!name) continue;
            const text = entry.answer.split(/[。！？\n]|(?<=\.)\s/).find(line => line.includes(match[0]));
            const other = concept(name, (text || entry.answer).replaceAll("**", ""), entry, i + 1);
            if (main === other) continue;
            const id = [main.id, other.id].sort().join("_");
            edges.set(id, {id, source_id: main.id, target_id: other.id, relation_type: "related_to"});
        }
    }
    const items = [...nodes.values()];
    if (view === "relations") {
        const relations = [...edges.values()].filter(edge => type === "topics" || [edge.source_id, edge.target_id].includes(key));
        return {items: relations.slice(0, 2000), truncated: relations.length > 2000};
    }
    if (type === "concepts") return items.find(node => node.id === key);
    return {items: items.slice(0, 500), total: items.length};
}
