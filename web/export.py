"""Build the GitHub Pages edition from the same nine views as the local app."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile, copytree


WEB = Path(__file__).resolve().parent
FRONTEND = WEB.parent / "frontend"
OUTPUT = WEB.parent / "tmp" / "study"
MODULES = ["browser", "model-cache", "hosted", "inference", "lessons", "materials", "sag2", "retrieval", "records", "requests"]


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page = (FRONTEND / "index.html").read_text(encoding="utf-8")
    controls = (WEB / "page.html").read_text(encoding="utf-8")
    search = (WEB / "search.html").read_text(encoding="utf-8")
    empty = '<section class="document-list-section"'
    sample = '<button type="button" class="text-link" id="sampleNotes" data-i18n="sampleNotes"></button>'
    page = page.replace(empty, sample + "\n                    " + empty)
    page = page.replace('<form class="document-ask-form"', search + '<form class="document-ask-form"')
    scripts = "".join(f'<script src="{name}.js"></script>\n    ' for name in MODULES)
    page = page.replace("</head>", '    <link rel="stylesheet" href="browser.css">\n</head>')
    page = page.replace('<p class="journal-capture-warning"', controls + '\n            <p class="journal-capture-warning"')
    page = page.replace('<script src="script.js">', scripts + '<script src="script.js">')
    page = page.replace('<div id="practice">', '<button type="button" class="text-link" id="examples" data-i18n="examples"></button><div id="practice">')
    for file in ("study.css", "style.css", "logo.svg", "sky.svg"):
        copyfile(FRONTEND / file, OUTPUT / file)
    # Route the app's API calls to the browser implementation. Leave native fetch
    # untouched for model downloads, PDF support and other libraries.
    for name in ("script", "journal", "practice", "study", "focus", "plan", "review", "knowledge-map"):
        code = (FRONTEND / f"{name}.js").read_text(encoding="utf-8")
        (OUTPUT / f"{name}.js").write_text(code.replace("await fetch(", "await webRequest("), encoding="utf-8")
    for file in ["browser.css", *(name + ".js" for name in MODULES)]:
        copyfile(WEB / file, OUTPUT / file)
    for folder in [FRONTEND / "vendor", WEB / "vendor"]:
        copytree(folder, OUTPUT / "vendor", dirs_exist_ok=True)
    for file in OUTPUT.iterdir():
        if file.suffix in {".js", ".css"}:
            version = sha256(file.read_bytes()).hexdigest()[:12]
            page = page.replace(f'"{file.name}"', f'"{file.name}?v={version}"')
    (OUTPUT / "index.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    build()
    print(OUTPUT)
