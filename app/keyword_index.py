"""Temporary SQLite FTS5 index shared by FastAPI worker threads."""
import re
import sqlite3
import unicodedata
from collections import Counter
from threading import RLock

TOKEN = re.compile(r"[\u3400-\u9fff]+|[^\W_\u3400-\u9fff]+(?:[-_.][^\W_\u3400-\u9fff]+)*")
STOP = set("""
a an the to of on and or in from by for with was were has have had is are do does did
can how which what where when why who that this it at be as should would could about
什么 哪个 哪些 怎么 如何 为什么 为什 么是 谁是 这个 一个 是什 的是 多少 请问 介绍 解释 一下 是否 哪所
""".split())


def tokenize(text):
    for match in TOKEN.finditer(unicodedata.normalize("NFKC", text).casefold()):
        word = match.group()
        if "\u3400" <= word[0] <= "\u9fff":
            for i in range(len(word) - 1):
                pair = word[i:i + 2]
                if pair not in STOP:
                    yield pair
        elif word not in STOP and len(word) <= 80:
            yield word


class KeywordIndex:
    def __init__(self):
        self.lock = RLock()
        self.db = sqlite3.connect(":memory:", check_same_thread=False)
        self.db.execute("PRAGMA temp_store = MEMORY")
        self.db.execute("""
            CREATE VIRTUAL TABLE passages USING fts5(
                document_id UNINDEXED, chunk_id UNINDEXED, tokens,
                tokenize = "unicode61 tokenchars '-_.'"
            )
        """)

    def replace(self, document_id, chunks):
        frequencies = Counter()
        rows = []
        for chunk in chunks:
            tokens = list(tokenize(chunk.text))
            frequencies.update(set(tokens))
            rows.append((document_id, chunk.chunk_id, " ".join(tokens)))
        with self.lock, self.db:
            self.db.execute("DELETE FROM passages WHERE document_id = ?", (document_id,))
            self.db.executemany("INSERT INTO passages VALUES (?, ?, ?)", rows)
        return frequencies

    def search(self, document_ids, terms, limit, *, required=None, exclude=()):
        if not terms or not document_ids:
            return []
        # Only placeholder counts enter the SQL. Quote MATCH literals separately.
        expression = " OR ".join('"' + term.replace('"', '""') + '"' for term in terms)
        if required:
            expression = '"' + required.replace('"', '""') + '" AND (' + expression + ')'
        scope = ",".join("?" for _ in document_ids)
        sql = f"SELECT chunk_id FROM passages WHERE passages MATCH ? AND document_id IN ({scope})"
        if exclude:
            sql += " AND chunk_id NOT IN (" + ",".join("?" for _ in exclude) + ")"
        sql += " ORDER BY bm25(passages), rowid LIMIT ?"
        with self.lock:
            rows = self.db.execute(sql, (expression, *document_ids, *exclude, limit))
            return [row[0] for row in rows]
