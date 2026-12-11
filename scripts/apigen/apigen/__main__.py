"""Generate the API reference pages from the genesis-world source.

Each page under api-src/ holds prose and `<ApiObject target="..." />` tags. This script expands every tag into headings
and components carrying the object's signature and docstring, writes the result to docs/api/, and writes the symbol
table that resolves `api:` links in the guide pages, and the engine facts the figures show.
"""

import argparse
import json
import logging
import os
import re
import shutil
import sys
from dataclasses import dataclass, field
from pathlib import Path

import griffe

from .docstrings import Resolver, inline_html, to_html
from .facts import engine_facts

ROOT = Path(__file__).resolve().parents[3]
SPEC_DIR = ROOT / "api-src"
OUT_DIR = ROOT / "docs" / "api"
SYMBOLS_PATH = ROOT / "src" / "data" / "api-symbols.json"
FACTS_PATH = ROOT / "src" / "data" / "engine-facts.json"
# The docs document the genesis-world commit genesis-world.ref pins, and the source links of the reference point at it.
GENESIS_REF = (ROOT / "genesis-world.ref").read_text().strip()
SOURCE_URL = f"https://github.com/Genesis-Embodied-AI/genesis-world/blob/{GENESIS_REF}"
UNDOCUMENTED_PATH = SPEC_DIR / "undocumented.txt"

# The namespaces users build scenes from. Every public object in them has an API entry, or a line in
# api-src/undocumented.txt saying it needs none.
CHECKED_NAMESPACES = (
    "gs.Scene",
    "gs.morphs.",
    "gs.materials.",
    "gs.surfaces.",
    "gs.textures.",
    "gs.sensors.",
    "gs.renderers.",
    "gs.recorders.",
    "gs.options.",
    "gs.force_fields.",
    "gs.states.",
)

_TAG = re.compile(r"^<ApiObject\s+(.*?)\s*/>\s*$")
_ATTR = re.compile(r'(\w+)(?:="([^"]*)")?')

# Members every pydantic model inherits, which the Options pages never document.
_PYDANTIC_NOISE = re.compile(r"^(model_|__)")


@dataclass
class Tag:
    target: str
    level: int
    members: bool = False
    undoc_members: bool = False
    inherited_members: bool = False
    show_inheritance: bool = False
    exclude: set[str] = field(default_factory=set)
    module: bool = False


@dataclass
class Symbol:
    url: str
    anchor: str
    name: str
    role: str

    @property
    def href(self) -> str:
        # A module has no entry heading of its own, and its link is its page.
        return f"{self.url}#{self.anchor}" if self.anchor else self.url


def parse_tag(attrs: str, level: int) -> Tag:
    values = {key: value for key, value in _ATTR.findall(attrs)}
    return Tag(
        target=values["target"],
        level=level,
        members="members" in values,
        undoc_members="undocMembers" in values,
        inherited_members="inheritedMembers" in values,
        show_inheritance="showInheritance" in values,
        exclude={name for name in values.get("exclude", "").split(",") if name},
        module=values.get("kind") == "module",
    )


def route_of(rel: Path) -> str:
    parts = rel.with_suffix("").parts
    if parts[-1] == "index":
        parts = parts[:-1]
    return "/api/" + "".join(f"{part}/" for part in parts)


def parse_spec(text: str) -> list[tuple[int, Tag]]:
    """Return the tags of a spec page with their line numbers."""
    tags: list[tuple[int, Tag]] = []
    level, in_fence = 1, False
    for lineno, line in enumerate(text.split("\n")):
        if line.startswith("```"):
            in_fence = not in_fence
        if in_fence:
            continue
        heading = re.match(r"^(#{1,6}) ", line)
        if heading:
            level = len(heading.group(1))
        match = _TAG.match(line)
        if match:
            tags.append((lineno, parse_tag(match.group(1), min(level + 1, 4))))
    return tags


def read_specs() -> dict[Path, tuple[str, list[tuple[int, Tag]]]]:
    """Read every spec page, returning its text and its tags with their line numbers."""
    specs = {}
    for path in sorted(SPEC_DIR.rglob("*.md*")):
        text = path.read_text()
        specs[path.relative_to(SPEC_DIR)] = (text, parse_spec(text))
    return specs


class Generator:
    def __init__(self, package: griffe.Module, src_root: Path) -> None:
        self.package = package
        self.src_root = src_root
        self.symbols: dict[str, Symbol] = {}
        self.short_names: dict[str, set[str]] = {}
        self.aliases = self._public_aliases()
        # The public name shown for an object: the alias that keeps its class or function name, else the shortest.
        self.public_names = {
            path: min(names, key=lambda name: (name.rsplit(".", 1)[-1] != path.rsplit(".", 1)[-1], len(name), name))
            for path, names in self.aliases.items()
        }

    # --- Lookup -------------------------------------------------------------------------------------------------

    def get(self, path: str) -> griffe.Object:
        obj = self.package if path == "genesis" else self.package[path.removeprefix("genesis.")]
        return obj.final_target if obj.is_alias else obj

    def _public_aliases(self) -> dict[str, set[str]]:
        """Map the canonical path of each object reachable as `gs.<name>` or `gs.<module>.<name>` to those names."""
        names: dict[str, set[str]] = {}
        stack: list[tuple[griffe.Object, str, int]] = [(self.package, "gs", 0)]
        while stack:
            namespace, prefix, depth = stack.pop()
            for name, member in namespace.members.items():
                if name.startswith("_"):
                    continue
                try:
                    target = member.final_target if member.is_alias else member
                except (griffe.AliasResolutionError, griffe.CyclicAliasError):
                    continue
                if not target.path.startswith("genesis"):
                    continue
                public = f"{prefix}.{name}"
                if target.is_module and depth == 0:
                    stack.append((target, public, depth + 1))
                elif target.is_class or target.is_function:
                    names.setdefault(target.path, set()).add(public)
        return names

    def public_name(self, obj: griffe.Object, fallback: str) -> str:
        return self.public_names.get(obj.path, fallback)

    def resolver(self, context: griffe.Object | None) -> Resolver:
        def resolve(name: str) -> str | None:
            candidates = [name]
            if name.startswith("gs."):
                candidates.append("genesis." + name.removeprefix("gs."))
            scope = context
            while scope is not None:
                candidates.append(f"{scope.path}.{name}")
                scope = scope.parent
            for candidate in candidates:
                symbol = self.symbols.get(candidate)
                if symbol:
                    return symbol.href
            short = self.short_names.get(name.rsplit(".", 1)[-1] if "." not in name else name, set())
            if len(short) == 1:
                symbol = self.symbols[next(iter(short))]
                return symbol.href
            return None

        return resolve

    # --- Member selection ---------------------------------------------------------------------------------------

    def members_of(self, obj: griffe.Object, tag: Tag) -> list[tuple[str, griffe.Object]]:
        if tag.module:
            members = [(name, member) for name, member in obj.members.items() if not member.is_alias]
            members = [(name, member) for name, member in members if member.is_class or member.is_function]
        elif not tag.members:
            return []
        else:
            members = sorted(obj.members.items(), key=lambda item: item[1].lineno or 0)
            if tag.inherited_members:
                seen = {name for name, _ in members}
                for base in obj.mro():
                    if not base.path.startswith("genesis"):
                        continue
                    for name, member in sorted(base.members.items(), key=lambda item: item[1].lineno or 0):
                        if name not in seen:
                            seen.add(name)
                            members.append((name, member))
        selected = []
        is_model = "pydantic-model" in obj.labels
        for name, member in members:
            if name.startswith("_") or name in tag.exclude:
                continue
            try:
                member = member.final_target if member.is_alias else member
            except (griffe.AliasResolutionError, griffe.CyclicAliasError):
                continue
            if member.is_class and not tag.module:
                continue
            if is_model and (_PYDANTIC_NOISE.match(name) or member.labels & {"pydantic-field", "pydantic-validator"}):
                continue
            if not (tag.undoc_members or member.docstring):
                continue
            selected.append((name, member))
        if tag.module:
            selected.sort(key=lambda item: item[1].lineno or 0)
        return selected

    def register(self, rel: Path, tag: Tag) -> None:
        obj = self.get(tag.target)
        url = route_of(rel)
        role = "module" if tag.module else "class" if obj.is_class else "function"
        public = self.public_name(obj, tag.target)
        self._add(tag.target, Symbol(url, "" if tag.module else tag.target, public, role), obj.path)
        # Every other public name resolves too, such as `gs.sensors.Lidar` for the Raycaster options.
        for alias in self.aliases.get(obj.path, ()):
            self.symbols.setdefault(alias, self.symbols[tag.target])
        # Each field of an options class is a row of its table, linkable as `api:<class>.<field>`.
        for name in _model_fields(obj) if obj.is_class else {}:
            anchor = f"{tag.target}.{name}"
            self._add(anchor, Symbol(url, anchor, f"{public}.{name}", "attribute"), f"{obj.path}.{name}")
        for name, member in self.members_of(obj, tag):
            if tag.module:
                anchor = member.path
                role = "class" if member.is_class else "function"
            else:
                anchor = f"{tag.target}.{name}"
                role = "method" if member.is_function else "attribute"
            public = f"{self.public_name(obj, tag.target)}.{name}" if not tag.module else self.public_name(member, anchor)
            self._add(anchor, Symbol(url, anchor, public, role), f"{obj.path}.{name}")

    def _add(self, key: str, symbol: Symbol, canonical: str) -> None:
        for name in {key, canonical, symbol.name}:
            self.symbols.setdefault(name, symbol)
        self.short_names.setdefault(key.rsplit(".", 1)[-1], set()).add(key)
        if symbol.role in ("method", "attribute"):
            # `Class.member`, as docstrings often write it.
            owner, member = key.rsplit(".", 2)[-2:]
            self.short_names.setdefault(f"{owner}.{member}", set()).add(key)

    # --- Rendering ----------------------------------------------------------------------------------------------

    def annotation_html(self, annotation: object, resolve: Resolver, from_docstring: bool = False) -> str:
        if annotation is None:
            return ""
        if isinstance(annotation, str):
            return inline_html(annotation, resolve)
        if from_docstring:
            # griffe parses a docstring type as Python, so `array-like` comes back as a subtraction.
            return re.sub(r"(\w) - (\w)", r"\1-\2", self.annotation_html(annotation, resolve))
        parts = []
        for element in annotation.iterate(flat=True):
            if isinstance(element, str):
                parts.append(_escape(element))
                continue
            path = element.canonical_path if isinstance(element, griffe.ExprName) else str(element)
            symbol = self.symbols.get(path)
            text = _escape(element.name if isinstance(element, griffe.ExprName) else str(element))
            parts.append(f'<a href="{symbol.href}">{text}</a>' if symbol else text)
        return "".join(parts)

    def signature(self, function: griffe.Function, resolve: Resolver) -> dict:
        params = []
        previous_kind = None
        for param in function.parameters:
            if param.name in ("self", "cls"):
                continue
            kind = param.kind.value
            if kind == "keyword-only" and previous_kind not in ("keyword-only", "variadic positional"):
                params.append({"name": "*"})
            params.append(
                {
                    "name": {"variadic positional": "*", "variadic keyword": "**"}.get(kind, "") + param.name,
                    "annotation": self.annotation_html(param.annotation, resolve),
                    "default": None if param.default is None else str(param.default),
                }
            )
            previous_kind = kind
        return {"params": params, "returns": self.annotation_html(function.returns, resolve)}

    def sections(
        self, obj: griffe.Object, resolve: Resolver, anchor: str, fields: dict[str, griffe.Attribute] | None = None
    ) -> list:
        blocks: list[dict] = []
        documented: set[str] = set()
        for section in obj.docstring.parse("numpy", warnings=False) if obj.docstring else []:
            kind = section.kind.value
            if kind == "text":
                blocks.append({"type": "text", "html": to_html(section.value, resolve)})
            elif kind in ("parameters", "other parameters", "attributes"):
                rows = []
                for item in section.value:
                    documented.add(item.name)
                    field_ = (fields or {}).get(item.name)
                    rows.append(
                        {
                            "name": item.name,
                            "type": self.annotation_html(item.annotation, resolve, from_docstring=True)
                            or (self.annotation_html(field_.annotation, resolve) if field_ else ""),
                            "default": _field_default(field_) if field_ else _default(item.default if isinstance(item, griffe.DocstringParameter) else None),
                            "constraints": _constraints(field_),
                            "html": to_html(item.description, resolve),
                            "anchor": f"{anchor}.{item.name}" if field_ else None,
                        }
                    )
                if kind == "parameters" and fields:
                    for name, field_ in fields.items():
                        if name not in documented:
                            rows.append(
                                {
                                    "name": name,
                                    "type": self.annotation_html(field_.annotation, resolve),
                                    "default": _field_default(field_),
                                    "constraints": _constraints(field_),
                                    "html": "",
                                    "anchor": f"{anchor}.{name}",
                                }
                            )
                title = {"parameters": "Parameters", "other parameters": "Other parameters"}.get(kind, "Attributes")
                blocks.append({"type": "params", "title": title, "rows": rows})
            elif kind in ("returns", "yields", "raises", "warns", "receives"):
                rows = [
                    {
                        "name": getattr(item, "name", "") or "",
                        "type": self.annotation_html(item.annotation, resolve, from_docstring=True),
                        "html": to_html(item.description, resolve),
                    }
                    for item in section.value
                ]
                blocks.append({"type": "returns", "title": kind.capitalize(), "rows": rows})
            elif kind == "examples":
                code = []
                for sub_kind, text in section.value:
                    if sub_kind.value == "examples":
                        code.append(f"```python\n{text}\n```")
                    else:
                        code.append(text)
                blocks.append({"type": "examples", "html": to_html("\n\n".join(code), resolve)})
            elif kind == "admonition":
                title = section.title or section.value.kind.capitalize()
                tone = "warning" if title.lower().startswith(("warn", "caution", "danger")) else "note"
                blocks.append(
                    {"type": "admonition", "tone": tone, "title": title, "html": to_html(section.value.description, resolve)}
                )
            else:
                blocks.append({"type": "text", "html": to_html(str(section.value), resolve)})
        # An options class lists every field, so that each `api:<class>.<field>` anchor exists, even where its docstring
        # has no Parameters section.
        if fields and not any(block.get("title") == "Parameters" for block in blocks):
            rows = [
                {
                    "name": name,
                    "type": self.annotation_html(field_.annotation, resolve),
                    "default": _field_default(field_),
                    "constraints": _constraints(field_),
                    "html": "",
                    "anchor": f"{anchor}.{name}",
                }
                for name, field_ in fields.items()
            ]
            blocks.append({"type": "params", "title": "Parameters", "rows": rows})
        return blocks

    def source_url(self, obj: griffe.Object) -> str | None:
        if not obj.filepath or not obj.lineno:
            return None
        rel = Path(obj.filepath).resolve().relative_to(self.src_root)
        return f"{SOURCE_URL}/{rel.as_posix()}#L{obj.lineno}-L{obj.endlineno or obj.lineno}"

    def render_object(self, obj: griffe.Object, tag: Tag, anchor: str, level: int) -> list[str]:
        resolve = self.resolver(obj)
        public = self.public_name(obj, anchor)
        # The MDX comment form of a heading id is the one that accepts the dots of a Python path.
        lines = [f"{'#' * level} {obj.name}{'()' if obj.is_function else ''} {{/* #{anchor} */}}", ""]
        data: dict = {"kind": obj.kind.value, "path": public, "source": self.source_url(obj)}
        fields = None
        if obj.is_class:
            if "pydantic-model" in obj.labels:
                data["kind"] = "options"
                fields = _model_fields(obj)
            elif "__init__" in obj.all_members:
                try:
                    init = obj.all_members["__init__"]
                    init = init.final_target if init.is_alias else init
                    data["signature"] = self.signature(init, resolve)
                except (griffe.AliasResolutionError, griffe.CyclicAliasError):
                    pass
            if tag.show_inheritance:
                data["bases"] = [self.annotation_html(base, resolve) for base in obj.bases]
        elif obj.is_function:
            data["signature"] = self.signature(obj, resolve)
            data["kind"] = "method" if obj.parent is not None and obj.parent.is_class else "function"
        data["sections"] = self.sections(obj, resolve, anchor, fields)
        lines += [f"<ApiEntry data={{{_json(data)}}} />", ""]
        return lines

    def render_tag(self, tag: Tag) -> list[str]:
        obj = self.get(tag.target)
        lines = [] if tag.module else self.render_object(obj, tag, tag.target, tag.level)
        attributes = []
        for name, member in self.members_of(obj, tag):
            if tag.module:
                lines += self.render_object(member, tag, member.path, tag.level)
                continue
            anchor = f"{tag.target}.{name}"
            if member.is_function and "property" not in member.labels:
                lines += self.render_object(member, tag, anchor, min(tag.level + 1, 6))
            else:
                resolve = self.resolver(member)
                description = member.docstring.value if member.docstring else ""
                annotation = member.returns if member.is_function else member.annotation
                attributes.append(
                    {
                        "name": name,
                        "anchor": anchor,
                        # griffe loads a @property as an attribute with the "property" label.
                        "kind": "property" if "property" in member.labels else "attribute",
                        "type": self.annotation_html(annotation, resolve),
                        "html": to_html(description, resolve) if description else "",
                    }
                )
        if attributes:
            # Attributes and properties follow the class entry, ahead of its methods.
            insert_at = next((i for i, line in enumerate(lines) if line.startswith("<ApiEntry")), len(lines)) + 2
            lines[insert_at:insert_at] = [f"<ApiAttributes rows={{{_json(attributes)}}} />", ""]
        return lines

    def render_page(self, rel: Path, text: str, tags: list[tuple[int, Tag]]) -> str:
        lines = text.split("\n")
        for lineno, tag in reversed(tags):
            lines[lineno : lineno + 1] = self.render_tag(tag)
        body = _page_links_to_routes("\n".join(lines), rel)
        front = {"toc_max_heading_level": "4"}
        match = re.match(r"^---\n(.*?)\n---\n", body, re.S)
        if match:
            for line in match.group(1).split("\n"):
                key, _, value = line.partition(":")
                front.setdefault(key.strip(), value.strip())
            body = body[match.end() :]
        header = "\n".join(f"{key}: {value}" for key, value in front.items())
        return f"---\n{header}\n---\n\n{body.lstrip()}"


def _page_links_to_routes(body: str, rel: Path) -> str:
    """Rewrite the relative page links of an API page as site routes.

    The API pages stay in English in every locale, and a translated build reads the guide pages from the locale's own
    tree, where a link to a file under docs/ would not resolve. A route resolves in every locale, and the build still
    checks it.
    """
    base = Path("/api") / rel.parent

    def route(match: re.Match) -> str:
        target, anchor = match.group(2), match.group(3) or ""
        path = Path(os.path.normpath(base / target)).with_suffix("")
        parts = path.parts[1:]
        if parts and parts[-1] == "index":
            parts = parts[:-1]
        return f"{match.group(1)}/{''.join(f'{part}/' for part in parts)}{anchor})"

    return re.sub(r"(\]\()((?:\.\./|\./)?[^)\s#:]+\.mdx?)(#[^)\s]*)?\)", route, body)


def _model_fields(obj: griffe.Class) -> dict[str, griffe.Attribute]:
    """The public fields of a pydantic options class, inherited ones included, and none for any other class."""
    if "pydantic-model" not in obj.labels:
        return {}
    return {
        name: member
        for name, member in obj.all_members.items()
        if not name.startswith("_") and "pydantic-field" in member.labels
    }


def _escape(text: str) -> str:
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _default(value: object) -> str | None:
    return None if value is None else str(value)


def _field_default(field_: griffe.Attribute | None) -> str | None:
    if field_ is None or field_.value is None:
        return None
    return str(field_.value)


def _constraints(field_: griffe.Attribute | None) -> dict[str, str]:
    if field_ is None:
        return {}
    constraints = dict(field_.extra.get("griffe_pydantic", {}).get("constraints", {}))
    return {key: str(value) for key, value in constraints.items() if key in ("ge", "gt", "le", "lt", "min_length", "max_length")}


def write_categories() -> None:
    """Label each API sidebar category with the title of its index page."""
    for directory in sorted({path.parent for path in OUT_DIR.rglob("*.md*")}):
        index = next(directory.glob("index.md*"), None)
        if directory == OUT_DIR or index is None:
            continue
        title = re.search(r"^# (.+)$", index.read_text(), re.M)
        spec = SPEC_DIR / directory.relative_to(OUT_DIR) / "_category_.json"
        category = json.loads(spec.read_text()) if spec.exists() else {}
        category["label"] = title.group(1).strip()
        (directory / "_category_.json").write_text(json.dumps(category, indent=2) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--genesis-src", default=os.environ.get("GENESIS_SRC"), help="genesis-world checkout")
    parser.add_argument("--check", action="store_true", help="fail on a public object with no API entry")
    args = parser.parse_args()
    if not args.genesis_src:
        sys.exit("Pass --genesis-src or set GENESIS_SRC to a genesis-world checkout.")

    logging.getLogger("griffe").setLevel(logging.ERROR)
    src_root = Path(args.genesis_src).resolve()
    package = griffe.load(
        "genesis",
        search_paths=[str(src_root)],
        docstring_parser="numpy",
        extensions=griffe.load_extensions("griffe_pydantic"),
        allow_inspection=False,
        resolve_aliases=True,
        resolve_external=False,
    )
    generator = Generator(package, src_root)

    specs = read_specs()
    missing = []
    for rel, (_, tags) in specs.items():
        for _, tag in tags:
            try:
                generator.register(rel, tag)
            except KeyError:
                missing.append(f"{rel}: {tag.target}")
    if missing:
        sys.exit("Targets missing from genesis-world:\n  " + "\n  ".join(missing))

    shutil.rmtree(OUT_DIR, ignore_errors=True)
    for rel, (text, tags) in specs.items():
        dest = OUT_DIR / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(generator.render_page(rel, text, tags))
    write_categories()
    # The symbol table promises an anchor for each symbol, and `api:` links trust it, so each must be on its page.
    rendered = "".join(path.read_text() for path in OUT_DIR.rglob("*.mdx"))
    anchors = set(re.findall(r"\{/\* #(\S+) \*/\}", rendered)) | set(re.findall(r'"anchor":"([^"]+)"', rendered))
    unrendered = sorted({symbol.anchor for symbol in generator.symbols.values() if symbol.anchor} - anchors)
    if unrendered:
        sys.exit("Symbols with no anchor on their page:\n  " + "\n  ".join(unrendered))
    # The API reference stays in English, and each locale holds a copy, so that the relative links of a translated
    # page resolve within the locale's own tree. A locale may translate the prose of a spec page in
    # i18n/<locale>/api-src/, at the path of the English spec, and its copy then renders that page instead.
    for locale_docs in sorted(ROOT.glob("i18n/*/docusaurus-plugin-content-docs/current")):
        shutil.rmtree(locale_docs / "api", ignore_errors=True)
        shutil.copytree(OUT_DIR, locale_docs / "api")
        locale_specs = locale_docs.parents[1] / "api-src"
        for path in sorted(locale_specs.rglob("*.md*")):
            rel = path.relative_to(locale_specs)
            text = path.read_text()
            (locale_docs / "api" / rel).write_text(generator.render_page(rel, text, parse_spec(text)))

    SYMBOLS_PATH.parent.mkdir(parents=True, exist_ok=True)
    table = {name: symbol.href for name, symbol in sorted(generator.symbols.items())}
    SYMBOLS_PATH.write_text(json.dumps(table, indent=1) + "\n")
    FACTS_PATH.write_text(json.dumps({"genesisWorldRef": GENESIS_REF, **engine_facts(package, src_root)}, indent=2) + "\n")
    n_tags = sum(len(tags) for _, tags in specs.values())
    print(f"{len(specs)} pages, {n_tags} objects, {len(table)} symbols")

    if args.check:
        allowed = {
            line.split("#")[0].strip() for line in UNDOCUMENTED_PATH.read_text().splitlines() if line.split("#")[0].strip()
        }
        public = generator.public_names
        aliases = generator.aliases
        undocumented = sorted(
            name
            for path, name in public.items()
            if name.startswith(CHECKED_NAMESPACES) and path not in generator.symbols and not aliases[path] & allowed
        )
        alias_paths = {alias: path for path, names in aliases.items() for alias in names}
        stale = sorted(name for name in allowed if name not in alias_paths or alias_paths[name] in generator.symbols)
        if undocumented or stale:
            if undocumented:
                print("Public objects with no API entry. Add an <ApiObject> tag to an api-src page, or list them in")
                print(f"{UNDOCUMENTED_PATH.relative_to(ROOT)} if they need none:\n  " + "\n  ".join(undocumented))
            if stale:
                print(f"Lines of {UNDOCUMENTED_PATH.relative_to(ROOT)} that no longer apply:\n  " + "\n  ".join(stale))
            sys.exit(1)


if __name__ == "__main__":
    main()
