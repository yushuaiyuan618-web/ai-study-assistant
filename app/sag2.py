"""Local adaptation of Zleap-AI/SAG-Benchmark, sag2/scripts/sag2.py.
Copyright (c) 2026 Zleap Team. See docs/SAG2-LICENSE.txt and docs/ARCHITECTURE.md.
"""
import logging
import math
import os
import re
from collections import Counter
from dataclasses import dataclass, replace
from functools import cache
from itertools import zip_longest

from app.ai_service import AIServiceError, judge_evidence
from app.keyword_index import tokenize

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RagChunk:
    chunk_id: str
    document_id: str
    filename: str
    text: str
    chunk_index: int
    page_number: int | None


@dataclass(frozen=True)
class RetrievedChunk:
    chunk: RagChunk
    score: float
    hop: int = 0
    bridge: str = ""
    grade: int = 0
    parent: str = ""


def excerpt(text, terms, limit):
    """Keep a matching region visible even when it occurs late in a long chunk."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    folded = text.lower()
    positions = [folded.find(term.lower()) for term in terms]
    anchor = next((pos for pos in positions if pos >= 0), 0)
    start = max(0, min(anchor - limit // 3, len(text) - limit + 2))
    end = start + limit - 2
    return ("…" if start else "") + text[start:end] + ("…" if end < len(text) else "")


def expansion_terms(original, seeds, idf, frequency):
    """SAG2 seed confidence × log-TF × IDF × sentence-level question overlap."""
    best = max(seed.grade for seed in seeds)
    ranked = {}
    for seed in seeds:
        counts = Counter()
        context = {}
        for sentence in re.split(r"[。！？.!?\n]+", seed.chunk.text):
            words = list(tokenize(sentence))
            counts.update(words)
            overlap = sum(idf(word) for word in dict.fromkeys(words) if word in original)
            for word in words:
                context[word] = max(context.get(word, 0), overlap)
        weight = 0.5 + 0.5 * seed.grade / best
        for word, count in counts.items():
            # A term found only in this passage cannot link to another passage.
            if word in original or frequency(word) < 2:
                continue
            score = weight * (1 + math.log(count)) * idf(word) * (1 + context[word])
            if word not in ranked or score > ranked[word][0]:
                ranked[word] = (score, seed)
    terms = sorted(ranked, key=lambda term: (-ranked[term][0], term))[:16]
    return {term: ranked[term][1] for term in terms}


def bridge_label(term, parent, child):
    # Extend a Chinese bigram to a shared phrase for readable source labels.
    match = re.search(re.escape(term), child, re.IGNORECASE)
    if not match:
        return term
    start, end = match.span()
    if "\u3400" <= term[0] <= "\u9fff":
        while start and end - start < 12 and child[start - 1:end] in parent:
            start -= 1
        while end < len(child) and end - start < 12 and child[start:end + 1] in parent:
            end += 1
    return child[start:end].strip()


def expand(index, scope, original, terms, excluded, chunks, hop, limit):
    ranking = list(terms) + list(original)
    lists = [
        index.search(scope, ranking, limit, required=term, exclude=excluded)
        for term in terms
    ]
    # Interleave term-specific BM25 lists so one common bridge cannot fill the pool.
    found = {}
    for row in zip_longest(*lists):
        for term, key in zip(terms, row):
            if key is None or key in found or key not in chunks:
                continue
            parent = terms[term].chunk
            label = bridge_label(term, parent.text, chunks[key].text)
            found[key] = RetrievedChunk(chunks[key], 1 / (61 + len(found)), hop,
                                        label, parent=parent.chunk_id)
            if len(found) == limit:
                return list(found.values())
    return list(found.values())


def rank_dpp(candidates, idf):
    """SAG2 greedy determinantal point process with bilingual TF-IDF features."""
    if not candidates:
        return []
    vectors = []
    for candidate in candidates:
        vector = {
            term: (1 + math.log(count)) * idf(term)
            for term, count in Counter(tokenize(candidate.chunk.text)).items()
        }
        norm = math.sqrt(sum(value * value for value in vector.values()))
        vectors.append({term: value / norm for term, value in vector.items()})
    scores = [c.grade + c.score for c in candidates]
    kernel = [
        [
            scores[i] * scores[j]
            * sum(value * vectors[j].get(term, 0) for term, value in vectors[i].items())
            for j in range(len(candidates))
        ]
        for i in range(len(candidates))
    ]
    residuals = [score * score for score in scores]
    for i, value in enumerate(residuals):
        kernel[i][i] = value
    tolerance = len(candidates) * math.ulp(max(residuals))
    coefficients, remaining, order = [[] for _ in candidates], list(range(len(candidates))), []
    while remaining:
        winner = max(remaining, key=lambda i: residuals[i])
        if residuals[winner] <= tolerance:
            order.extend(remaining)
            break
        order.append(winner)
        remaining.remove(winner)
        denominator = math.sqrt(residuals[winner])
        for i in remaining:
            projection = (
                kernel[winner][i]
                - sum(a * b for a, b in zip(coefficients[winner], coefficients[i], strict=True))
            ) / denominator
            coefficients[i].append(projection)
            residuals[i] = max(0.0, residuals[i] - projection * projection)
    return [candidates[i] for i in order]


def select_evidence(ranked, carried, idf, top_k):
    # Preserve intermediate sources when their downstream evidence is accepted.
    selected = {}
    for hit in rank_dpp(ranked, idf):
        while hit and hit.chunk.chunk_id not in selected:
            selected[hit.chunk.chunk_id] = hit
            if len(selected) == top_k:
                return list(selected.values())
            hit = carried.get(hit.parent)
    return list(selected.values())


def search_sag2(question, indexes, index, dense, top_k):
    chunks = {c.chunk_id: c for doc in indexes for c in doc.chunks}
    scope = list(dict.fromkeys(c.document_id for c in chunks.values()))
    original = dict.fromkeys(tokenize(question))
    terms = list(original)[:64]
    limit = max(4, top_k)
    lexical = index.search(scope, terms, limit * 3)
    fusion = Counter()
    for ranking in (dense[:limit * 3], lexical):
        for i, key in enumerate(ranking):
            if key in chunks:
                fusion[key] += 1 / (61 + i)
    baseline = [RetrievedChunk(chunks[key], score) for key, score in fusion.most_common(limit)]
    if not baseline:
        return []

    # Only compute statistics for terms in the question and candidate pool.
    @cache
    def frequency(term):
        return sum(doc.frequencies[term] for doc in indexes)

    def idf(term):
        return math.log((len(chunks) + 1) / (frequency(term) + 0.5))

    if os.getenv("RAG_JUDGE_MODEL", "").strip().lower() == "off":
        return rank_dpp(baseline, idf)[:top_k]

    hops = os.getenv("RAG_MAX_HOPS", "2").strip()
    max_hops = int(hops) if hops in {"0", "1", "2"} else 2
    pool = baseline
    protected = {hit.chunk.chunk_id: hit for hit in baseline[:2]}
    carried, expanded, seen = {}, set(), set()
    ranked = []
    focus = sorted(terms, key=idf, reverse=True)
    for hop in range(max_hops + 1):
        passages = {}
        prior = []
        for i, hit in enumerate(pool):
            key = f"p{i}"
            if hit.chunk.chunk_id in carried:
                prior.append(key)
            anchors = [hit.bridge, *focus] if hit.bridge else focus
            passages[key] = excerpt(hit.chunk.text, anchors, min(900, 2400 // len(pool)))
        try:
            grades = judge_evidence(question, passages, prior)
        except AIServiceError:
            logger.warning("Local evidence scoring unavailable at round %d.", hop)
            return select_evidence(ranked if hop else baseline, carried, idf, top_k)
        ranked = [replace(hit, grade=g) for hit, g in zip(pool, grades) if g > 0]
        ranked.sort(key=lambda hit: (-hit.grade, -hit.score))
        seen.update(hit.chunk.chunk_id for hit in pool)
        if hop == max_hops or len(seen) == len(chunks) or (3 in grades and 2 not in grades):
            break
        frontier = [hit for hit in ranked if hit.chunk.chunk_id not in expanded][:2]
        if not ranked and not hop:
            # A judge may reject incomplete evidence before the missing link appears.
            # Let the strongest hybrid leads drive a search, never a citation.
            frontier = [replace(hit, grade=1) for hit in baseline[:2]]
        if not frontier:
            break
        for hit in frontier:
            expanded.add(hit.chunk.chunk_id)
            carried[hit.chunk.chunk_id] = hit
        bridges = expansion_terms(original, frontier, idf, frequency)
        incoming = expand(index, scope, terms, bridges, seen, chunks, hop + 1, 4)
        if not incoming:
            break
        pool = list((protected | carried).values()) + incoming
    return select_evidence(ranked, carried, idf, top_k)
