"""Turn genesis-world docstrings, NumPy sections holding reStructuredText inline markup, into HTML."""

import html
import re
from collections.abc import Callable

from markdown_it import MarkdownIt
from mdit_py_plugins.dollarmath import dollarmath_plugin
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import PythonLexer, TextLexer, get_lexer_by_name
from pygments.util import ClassNotFound

# A resolver maps a name as written in a docstring to the URL of its API entry, or None when it has no entry.
Resolver = Callable[[str], str | None]

_ROLE = re.compile(r":(?:py:)?(class|meth|func|attr|obj|mod|data|exc|any|const):`([^`]+)`")
_MATH_ROLE = re.compile(r":math:`([^`]+)`")
_LITERAL = re.compile(r"``(.+?)``")
_DEFAULT_ROLE = re.compile(r"(?<![`\w])`([^`\n]+)`(?![`_])")
_DIRECTIVE = re.compile(r"^(\s*)\.\. ([\w-]+)::\s*(.*)$")


def _highlight(code: str, lang: str, _attrs: str = "") -> str:
    try:
        lexer = get_lexer_by_name(lang) if lang else PythonLexer()
    except ClassNotFound:
        lexer = TextLexer()
    return highlight(code, lexer, HtmlFormatter(nowrap=True))


_md = MarkdownIt("commonmark", {"highlight": _highlight}).enable("table").use(dollarmath_plugin)
_md.add_render_rule("math_inline", lambda self, tokens, idx, options, env: f"<code>{html.escape(tokens[idx].content)}</code>")
_md.add_render_rule(
    "math_block", lambda self, tokens, idx, options, env: f"<pre><code>{html.escape(tokens[idx].content)}</code></pre>"
)


def _link(text: str, target: str, resolve: Resolver, call: bool) -> str:
    display = text if text.endswith(")") or not call else f"{text}()"
    url = resolve(target)
    return f"[`{display}`]({url})" if url else f"`{display}`"


def _inline(text: str, resolve: Resolver) -> str:
    """Rewrite reStructuredText inline markup as Markdown, resolving cross-references to API links."""
    # Finished Markdown is parked in placeholders, so the default role below only sees bare single backticks.
    parked: list[str] = []

    def park(markdown: str) -> str:
        parked.append(markdown)
        return f"\x00{len(parked) - 1}\x00"

    def role(match: re.Match) -> str:
        kind, body = match.groups()
        explicit = re.match(r"^(.*?)\s*<([^>]+)>$", body)
        if explicit:
            label, target = explicit.groups()
        else:
            target = body.lstrip("~")
            label = target.rsplit(".", 1)[-1] if body.startswith("~") else target
        return park(_link(label, target.lstrip("~"), resolve, call=kind in ("meth", "func")))

    def default_role(match: re.Match) -> str:
        name = match.group(1).strip()
        target = name.removesuffix("()")
        if re.fullmatch(r"~?[A-Za-z_][\w.]*", target):
            label = target.lstrip("~")
            if target.startswith("~"):
                label = label.rsplit(".", 1)[-1]
            url = resolve(target.lstrip("~"))
            if url:
                return f"[`{label}{'()' if name.endswith('()') else ''}`]({url})"
        return f"`{name}`"

    text = _LITERAL.sub(lambda m: park(f"`{m.group(1)}`"), text)
    text = _ROLE.sub(role, text)
    text = _MATH_ROLE.sub(lambda m: park(f"${m.group(1)}$"), text)
    text = _DEFAULT_ROLE.sub(default_role, text)
    return re.sub(r"\x00(\d+)\x00", lambda m: parked[int(m.group(1))], text)


def _dedent_block(lines: list[str]) -> list[str]:
    indents = [len(line) - len(line.lstrip()) for line in lines if line.strip()]
    cut = min(indents) if indents else 0
    return [line[cut:] for line in lines]


def to_markdown(text: str, resolve: Resolver) -> str:
    """Rewrite a reStructuredText docstring body as Markdown: directives, literal blocks and inline markup."""
    lines = text.split("\n")
    out: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        directive = _DIRECTIVE.match(line)
        literal = line.rstrip().endswith("::") and not directive
        if directive or literal:
            base = len(line) - len(line.lstrip())
            body: list[str] = []
            j = i + 1
            while j < len(lines) and (not lines[j].strip() or len(lines[j]) - len(lines[j].lstrip()) > base):
                body.append(lines[j])
                j += 1
            while body and not body[-1].strip():
                body.pop()
            body = _dedent_block(body)
            # Directive options, such as `:linenos:`, carry nothing the reader needs.
            while body and re.match(r"^:[\w-]+:", body[0]):
                body.pop(0)
            content = "\n".join(body).strip("\n")
            if literal:
                prose = line.rstrip()[:-2].rstrip()
                if prose:
                    out.append(_inline(prose + ":", resolve))
                out += ["", "```python", content, "```", ""]
            else:
                name, arg = directive.group(2), directive.group(3).strip()
                if name in ("code-block", "code", "sourcecode"):
                    out += ["", f"```{arg or 'python'}", content, "```", ""]
                elif name == "math":
                    out += ["", "$$", arg or content, "$$", ""]
                elif name in ("note", "warning", "tip", "important", "seealso", "attention", "caution", "hint"):
                    kind = "warning" if name in ("warning", "caution", "attention") else "note"
                    inner = to_markdown("\n".join(filter(None, [arg, content])), resolve)
                    out += ["", f'<div class="api-admonition api-admonition--{kind}">', "", inner, "", "</div>", ""]
                else:
                    out += ["", "```text", content, "```", ""]
            i = j
            continue
        out.append(_inline(line, resolve))
        i += 1
    return "\n".join(out)


def to_html(text: str, resolve: Resolver) -> str:
    return _md.render(to_markdown(text, resolve)).strip()


def inline_html(text: str, resolve: Resolver) -> str:
    """Render a one-line docstring fragment, such as a type, without wrapping it in a paragraph."""
    rendered = to_html(text, resolve)
    return re.sub(r"^<p>(.*)</p>$", r"\1", rendered, flags=re.S)
