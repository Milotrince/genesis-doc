"""Replace the Nth mermaid block of a page with a <Diagram id="..." />, in English and both translations.

Usage: python swap_diagram.py <page relative to docs/> <diagram id> [<index of the mermaid block, default 0>]
The translations whose hash matched the English page before the swap get the new hash.
"""

import hashlib
import re
import sys
from pathlib import Path

rel, diagram_id = sys.argv[1], sys.argv[2]
index = int(sys.argv[3]) if len(sys.argv) > 3 else 0
english = Path("docs") / rel
translations = [Path(f"i18n/{loc}/docusaurus-plugin-content-docs/current") / rel for loc in ("ja", "zh-Hans")]
sha = lambda text: hashlib.sha256(text.encode()).hexdigest()[:12]
before = sha(english.read_text())
block = re.compile(r"```mermaid\n.*?\n```", re.S)
for path in [english, *translations]:
    if not path.exists():
        continue
    text = path.read_text()
    matches = list(block.finditer(text))
    if len(matches) <= index:
        sys.exit(f"{path}: no mermaid block {index}")
    m = matches[index]
    path.write_text(text[: m.start()] + f'<Diagram id="{diagram_id}" />' + text[m.end() :])
after = sha(english.read_text())
for path in translations:
    if path.exists():
        text = path.read_text()
        if re.search(rf"^source_hash: {before}$", text, re.M):
            path.write_text(text.replace(f"source_hash: {before}", f"source_hash: {after}", 1))
        else:
            print(f"{path}: was stale before the swap, left stale")
