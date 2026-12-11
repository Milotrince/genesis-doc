import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const symbolsPath = fileURLToPath(new URL("../data/api-symbols.json", import.meta.url));

let symbols = null;
let symbolsByLast = null;

/** The symbol table `npm run apigen` writes, from qualified name to the page and anchor of its reference. */
export function loadSymbols() {
  symbols ??= JSON.parse(readFileSync(symbolsPath, "utf8"));
  return symbols;
}

const isClass = (segment) => /^[A-Z]/.test(segment);

// A segment of the code matches an equal segment of the symbol, or the class a variable is named after (`scene` for
// `Scene`). A match may skip the module segments of the symbol, never a class, so `gs.destroy()` stays unlinked rather
// than reaching the `destroy` method of some class.
function matches(query, segments) {
  let j = 0;
  for (const segment of segments) {
    if (j < query.length && (query[j] === segment || (isClass(segment) && query[j] === segment[0].toLowerCase() + segment.slice(1)))) {
      j++;
    } else if (isClass(segment)) {
      return false;
    }
  }
  return j === query.length;
}

/**
 * The reference URL of the API object an inline code names, such as `gs.morphs.URDF`, `scene.build(n_envs=4)` or
 * `FEM.Elastic`, or `undefined` when the code names no object or several.
 */
export function resolveCode(code) {
  const match = code.match(/^([A-Za-z_][\w.]*)(\(.*\))?$/);
  if (!match) return undefined;
  const table = loadSymbols();
  const path = match[1].replace(/^gs\./, "genesis.");
  if (table[path]) return table[path];
  const query = path.split(".");
  // A lone lowercase name (`n_envs`, `dt`) is too common to name one object.
  if (query.length === 1 && !isClass(path)) return undefined;
  if (!symbolsByLast) {
    symbolsByLast = new Map();
    for (const name of Object.keys(table)) {
      const last = name.slice(name.lastIndexOf(".") + 1);
      if (!symbolsByLast.has(last)) symbolsByLast.set(last, []);
      symbolsByLast.get(last).push(name);
    }
  }
  const last = query.pop();
  const urls = new Set(
    (symbolsByLast.get(last) ?? []).filter((name) => matches(query, name.split(".").slice(0, -1))).map((name) => table[name]),
  );
  return urls.size === 1 ? [...urls][0] : undefined;
}
