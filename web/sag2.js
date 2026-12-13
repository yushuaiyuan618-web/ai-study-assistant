// Browser adaptation of Zleap-AI/SAG-Benchmark, sag2/scripts/sag2.py.
// Copyright (c) 2026 Zleap Team. MIT license in vendor/SAG2-LICENSE.txt.
const sag2 = (() => {
    function firstRound(rows, lexical) {
        const dense = rows.filter(row => row.cosine >= 0.45).sort((a, b) => b.cosine - a.cosine);
        const scores = new Map();
        for (const list of [dense, lexical]) {
            list.slice(0, 12).forEach((row, i) => scores.set(row, (scores.get(row) || 0) + 1 / (61 + i)));
        }
        return [...scores].sort((a, b) => b[1] - a[1]).slice(0, 4)
            .map(([row, score]) => ({row, score, hop: 0, bridge: "", grade: 0}));
    }

    function expansionTerms(index, original, seeds) {
        const best = Math.max(...seeds.map(seed => seed.grade));
        const terms = new Map();
        for (const seed of seeds) {
            const context = new Map();
            for (const sentence of seed.row.chunk.snippet.split(/[。！？!?\n]|\.\s/)) {
                const words = materialTokens(sentence);
                let overlap = 0;
                for (const word of words.keys()) if (original.has(word)) overlap += index.idf(word);
                for (const word of words.keys()) context.set(word, Math.max(context.get(word) || 0, overlap));
            }
            const weight = 0.5 + 0.5 * seed.grade / best;
            for (const [word, count] of seed.row.counts) {
                if (original.has(word) || index.frequency(word) < 2) continue;
                const score = weight * (1 + Math.log(count)) * index.idf(word) * (1 + (context.get(word) || 0));
                if (!terms.has(word) || terms.get(word).score < score) terms.set(word, {word, seed, score});
            }
        }
        return [...terms.values()].sort((a, b) => b.score - a.score || a.word.localeCompare(b.word)).slice(0, 16);
    }

    function expand(index, original, seeds, seen, hop) {
        const terms = expansionTerms(index, original, seeds);
        const ranking = [...terms.map(term => term.word), ...original];
        const lists = terms.map(term => index.search(ranking, 4, term.word, seen));
        const found = new Map();
        for (let i = 0; i < 4; i++) {
            for (const [j, list] of lists.entries()) {
                const row = list[i];
                if (!row || found.has(row.id)) continue;
                const {word, seed} = terms[j];
                const bridge = materialBridge(word, [seed.row], row.chunk.snippet);
                found.set(row.id, {row, parent: seed, score: 1 / (61 + found.size), hop, bridge, grade: 0});
                if (found.size === 4) return [...found.values()];
            }
        }
        return [...found.values()];
    }

    // Greedy DPP diversity via orthogonal projection of sparse TF-IDF vectors.
    function diversify(ranked, idf) {
        const candidates = ranked.map(hit => {
            const vector = new Map();
            let norm = 0;
            for (const [term, tf] of hit.row.counts) {
                const value = (1 + Math.log(tf)) * idf(term);
                vector.set(term, value);
                norm += value * value;
            }
            const score = hit.grade + hit.score;
            for (const [term, value] of vector) vector.set(term, value * score / Math.sqrt(norm));
            return {hit, vector, residual: score * score};
        });
        const order = [];
        while (candidates.length) {
            candidates.sort((a, b) => b.residual - a.residual);
            const winner = candidates.shift();
            order.push(winner.hit);
            if (winner.residual < 1e-12) continue;
            for (const item of candidates) {
                let dot = 0;
                for (const [term, value] of winner.vector) dot += value * (item.vector.get(term) || 0);
                const scale = dot / winner.residual;
                if (!scale) continue;
                for (const [term, value] of winner.vector) {
                    item.vector.set(term, (item.vector.get(term) || 0) - scale * value);
                }
                item.residual = Math.max(0, item.residual - scale * dot);
            }
        }
        return order;
    }

    function select(ranked, index, original, initial) {
        const chosen = new Map();
        for (let hit of diversify(ranked, index.idf)) {
            while (hit && chosen.size < 4 && !chosen.has(hit.row.id)) {
                chosen.set(hit.row.id, hit);
                hit = hit.parent;
            }
        }
        // All parts of a chain may already be in round one. Keep a strong query
        // anchor when it shares a rare identifier with a positively graded result.
        const anchor = initial[0];
        if (anchor && chosen.size && chosen.size < 4 && !chosen.has(anchor.row.id) && anchor.score > 0.025) {
            const links = [...anchor.row.counts.keys()].filter(word =>
                !original.has(word) && index.frequency(word) === 2 && /[a-z].*\d/i.test(word));
            if ([...chosen.values()].some(hit => links.some(word => hit.row.counts.has(word)))) {
                chosen.set(anchor.row.id, anchor);
            }
        }
        const order = [...chosen.values()].sort((a, b) => a.hop - b.hop);
        return order.map(hit => {
            const source = {...hit.row.chunk, hop: hit.hop, bridge: hit.bridge};
            const parent = order.findIndex(item => item.row.id === hit.parent?.row.id);
            if (parent >= 0) source.parent = parent + 1;
            return source;
        });
    }

    async function retrieve(index, question, judge) {
        const original = new Set([...materialTokens(question).keys()].slice(0, 64));
        const initial = firstRound(index.rows, index.search([...original], 12));
        const retained = new Map(initial.slice(0, 2).map(hit => [hit.row.id, hit]));
        const seen = new Set();
        const expanded = new Set();
        let pool = initial;
        let ranked = [];
        for (let hop = 0; hop <= 2 && pool.length; hop++) {
            const grades = await judge(pool, hop, expanded);
            if (!grades || grades.length !== pool.length ||
                !grades.every(g => Number.isInteger(g) && g >= 0 && g <= 3)) {
                return {sources: select(hop ? ranked : initial, index, original, initial), partial: true};
            }
            ranked = pool.map((hit, i) => ({...hit, grade: grades[i]})).filter(hit => hit.grade > 0)
                .sort((a, b) => b.grade - a.grade || b.score - a.score);
            for (const hit of pool) seen.add(hit.row.id);
            if (hop === 2 || seen.size === index.rows.length) break;
            // A high score on a single clue can hide a second note linked by an exact ID.
            const linked = !hop && ranked.length === 1 && [...ranked[0].row.counts.keys()].some(word =>
                !original.has(word) && index.frequency(word) === 2 && /[a-z].*\d/i.test(word));
            if (grades.includes(3) && !grades.includes(2) && !linked) break;
            let seeds = ranked.filter(hit => !expanded.has(hit.row.id)).slice(0, 2);
            if (!hop && !ranked.length) seeds = initial.slice(0, 2).map(hit => ({...hit, grade: 1}));
            if (!seeds.length) break;
            for (const seed of seeds) {
                expanded.add(seed.row.id);
                retained.set(seed.row.id, seed);
            }
            const incoming = expand(index, original, seeds, seen, hop + 1);
            if (!incoming.length) break;
            pool = [...retained.values(), ...incoming];
        }
        return {sources: select(ranked, index, original, initial), partial: false};
    }
    return {retrieve};
})();
