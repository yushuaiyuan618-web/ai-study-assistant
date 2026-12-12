"""Build the public edition from an explicit set of frontend files only."""
from pathlib import Path
from shutil import copyfile
from textwrap import dedent


WEB = Path(__file__).resolve().parent
FRONTEND = WEB.parent / "frontend"
OUTPUT = WEB.parent / "tmp" / "study"


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    app = (FRONTEND / "index.html").read_text(encoding="utf-8")
    page = (WEB / "page.html").read_text(encoding="utf-8")
    for name, start, stop in [
        ("focus", '<div class="focus-box">', '<p class="sidebar-footer">'),
        ("review", '<section id="reviewView"', '<section class="chat-area"'),
    ]:
        first = app.rindex("\n", 0, app.index(start)) + 1
        fragment = app[first:app.index(stop, first)]
        page = page.replace(f"<!-- {name} -->", dedent(fragment).strip())
    (OUTPUT / "index.html").write_text(page, encoding="utf-8")
    for file in ("study.js", "study.css", "style.css", "review.js", "focus.js", "logo.svg", "sky.svg"):
        copyfile(FRONTEND / file, OUTPUT / file)
    for file in ("browser.js", "browser.css"):
        copyfile(WEB / file, OUTPUT / file)


if __name__ == "__main__":
    build()
    print(OUTPUT)
