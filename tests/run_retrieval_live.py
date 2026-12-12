"""Small synthetic retrieval regression set. Requires local Ollama and BGE-M3."""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import document_service as docs
from app import rag_service as rag

NOTES = [
    "青岚实验室的冬季观察项目代号为 ZX-418。",
    "ZX-418 的技术负责人是林若溪。",
    "林若溪毕业于海桐大学，她的导师是白教授。",
    "青岚实验室的夏季观察项目负责人毕业于南港大学。",
    "冬季观察项目的申请人须提交毕业院校和导师姓名。",
    "青岚实验室招募项目技术负责人，要求提供毕业证书。",
    "ZX-481 的技术负责人毕业于远海大学。",
    "Photosynthesis uses light energy to convert carbon dioxide and water into sugars.",
    "The catalyst selected for Project Kestrel is called PX77.",
    "PX77 must be stored at minus eighteen degrees Celsius.",
]
CASES = [
    ("青岚实验室冬季观察项目的技术负责人毕业于哪所大学？", {0, 1, 2}),
    ("ZX-418 的技术负责人是谁？", {1}),
    ("植物如何利用阳光制造糖？", {7}),
    ("At what temperature should the catalyst selected for Project Kestrel be kept?", {8, 9}),
    ("月球上最大的环形山叫什么名字？", set()),
]


def main():
    ids = []
    for i, note in enumerate(NOTES):
        document = docs.create_document(f"{i}.txt", "text/plain", note.encode())
        rag.index_document(document)
        ids.append(document.document_id)

    for question, expected in CASES:
        start = time.monotonic()
        hits = rag.retrieve_chunks(question, ids)
        actual = [ids.index(hit.chunk.document_id) for hit in hits]
        success = expected.issubset(actual) if expected else not actual
        print(question, "expected", sorted(expected), "got", actual, "hops",
              [getattr(hit, "hop", 0) for hit in hits], "OK" if success else "MISS",
              round(time.monotonic() - start, 2), "s", flush=True)


if __name__ == "__main__":
    main()
