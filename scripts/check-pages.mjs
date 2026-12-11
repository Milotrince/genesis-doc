// Check the site without a full build, in seconds:
// - every page compiles as MDX, and its relative links, `api:` links and media resolve;
// - every link into genesis-world points at a file that exists, when GENESIS_SRC names a checkout of it;
// - every route and anchor written by hand in a component or a data file exists, and so does every target of
//   redirects.json and every entry of the data files in src/data/.
// Usage: node scripts/check-pages.mjs [files or directories...] (default: docs/ and i18n/).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";

import { escapeMarkdownHeadingIds } from "@docusaurus/utils";
import { compile } from "@mdx-js/mdx";
import GithubSlugger from "github-slugger";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const genesisSrc = process.env.GENESIS_SRC ? resolve(process.env.GENESIS_SRC) : null;
const symbolsPath = join(root, "src/data/api-symbols.json");
const symbols = existsSync(symbolsPath) ? JSON.parse(readFileSync(symbolsPath, "utf8")) : null;
const apiAnchors = new Set(Object.values(symbols ?? {}));
const sections = JSON.parse(readFileSync(join(root, "src/data/sections.json"), "utf8")).map(({ dir }) => dir);
const routePrefix = `/(?:${sections.join("|")})/`;
const genesisLink = /^https:\/\/github\.com\/Genesis-Embodied-AI\/genesis-world\/(?:blob|tree)\/main\/([^#?]+)/;

function collect(path, extensions) {
  // A translated API spec is checked as the page apigen renders from it, under the locale's current/api/.
  if (basename(path) === "api-src") {
    return [];
  }
  if (statSync(path).isDirectory()) {
    return readdirSync(path).flatMap((name) => collect(join(path, name), extensions));
  }
  return extensions.includes(extname(path)) ? [path] : [];
}

// The page a route of the English site serves, if any.
function pageOf(route) {
  const path = route.replace(/^\/|\/$/g, "");
  if (!path) {
    return join(root, "src/pages/index.tsx");
  }
  return [join(root, "docs", `${path}.mdx`), join(root, "docs", path, "index.mdx")].find(existsSync) ?? null;
}

// The anchors a page offers: its heading slugs, its explicit heading ids, and the API anchors of its entries.
const anchorCache = new Map();
function anchorsOf(page) {
  if (!anchorCache.has(page)) {
    const slugger = new GithubSlugger();
    const anchors = new Set();
    let inFence = false;
    for (const line of readFileSync(page, "utf8").split("\n")) {
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
      }
      const heading = !inFence && line.match(/^#{1,6} (.*)$/);
      if (heading) {
        const explicit = heading[1].match(/\{\/\* #(\S+) \*\/\}\s*$/);
        const text = heading[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "");
        anchors.add(explicit ? explicit[1] : slugger.slug(text));
      }
    }
    anchorCache.set(page, anchors);
  }
  return anchorCache.get(page);
}

function checkRoute(url, where, problems) {
  const [route, anchor] = url.split("#");
  if (route.startsWith("/api/")) {
    if (symbols && anchor && !apiAnchors.has(url)) {
      problems.push(`${where}: unknown API anchor ${url}`);
    } else if (symbols && !anchor && !pageOf(route)) {
      problems.push(`${where}: no API page at ${route}`);
    }
    return;
  }
  const page = pageOf(route);
  if (!page) {
    problems.push(`${where}: no page at ${route}`);
  } else if (anchor && extname(page) === ".mdx" && !anchorsOf(page).has(anchor)) {
    problems.push(`${where}: no anchor #${anchor} on ${route}`);
  }
}

function checkGenesisLink(url, where, problems) {
  const match = url.match(genesisLink);
  if (genesisSrc && match && !existsSync(join(genesisSrc, decodeURIComponent(match[1])))) {
    problems.push(`${where}: genesis-world has no ${match[1]}`);
  }
}

let failures = 0;
function report(name, problems) {
  if (problems.length) {
    failures += 1;
    console.log(`${name}\n  ${problems.join("\n  ")}`);
  }
}

// Pages.
const targets = process.argv.slice(2);
const files = (targets.length ? targets : ["docs", "i18n"]).flatMap((target) => collect(resolve(target), [".md", ".mdx"]));
for (const file of files) {
  const text = readFileSync(file, "utf8");
  const problems = [];
  try {
    // Docusaurus escapes `{#id}` heading ids before compiling, as `markdown.mdx1Compat.headingIds` asks.
    await compile(escapeMarkdownHeadingIds(text), {
      format: extname(file) === ".mdx" ? "mdx" : "md",
      remarkPlugins: [remarkGfm, remarkDirective, remarkMath],
    });
  } catch (error) {
    problems.push(`does not compile: ${error.message}`);
  }
  // A code block titled with a file of genesis-world is an excerpt of it: each of its lines is a line of the file,
  // but for `# ...` lines that mark what it leaves out.
  if (genesisSrc) {
    for (const [, path, code] of text.matchAll(/```\w*[^\n]*?title="((?:examples|genesis)\/[^"]+)"[^\n]*\n([\s\S]*?)```/g)) {
      const source = join(genesisSrc, path);
      if (!existsSync(source)) {
        problems.push(`excerpt of ${path}, which genesis-world does not have`);
        continue;
      }
      const lines = new Set(readFileSync(source, "utf8").split("\n").map((line) => line.trim()));
      const foreign = code
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("# ...") && !lines.has(line));
      if (foreign.length) {
        problems.push(`excerpt of ${path} has lines the file does not: ${foreign.slice(0, 3).join(" | ")}`);
      }
    }
  }
  const body = text.replace(/```[\s\S]*?```/g, "");
  for (const [, url] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (url.startsWith("api:")) {
      if (symbols && !symbols[url.slice(4)]) {
        problems.push(`unknown API symbol ${url}`);
      }
    } else if (url.startsWith("https://")) {
      checkGenesisLink(url, "link", problems);
    } else if (new RegExp(`^${routePrefix}`).test(url)) {
      checkRoute(url, "link", problems);
    } else if (url.startsWith("/media/")) {
      if (!existsSync(join(root, "static", url))) {
        problems.push(`missing media ${url}`);
      }
    } else if (!/^([a-z]+:|#|\/)/.test(url)) {
      const path = resolve(dirname(file), url.split("#")[0]);
      // A translated page links to the English page wherever no translation exists, as Docusaurus does.
      const english = path.replace(/\/i18n\/[^/]+\/docusaurus-plugin-content-docs\/current\//, "/docs/");
      if (!existsSync(path) && !existsSync(english)) {
        problems.push(`broken link ${url}`);
      }
    }
  }
  for (const [, src] of body.matchAll(/src="(\/media\/[^"]+)"/g)) {
    if (!existsSync(join(root, "static", src))) {
      problems.push(`missing media ${src}`);
    }
  }
  report(relative(root, file), problems);
}

// Routes and anchors written by hand in components and data files, which the build cannot all see.
if (!targets.length) {
  const sources = collect(join(root, "src"), [".tsx", ".ts", ".json"]).filter(
    (path) => !path.endsWith("api-symbols.json") && !path.endsWith("engine-facts.json"),
  );
  for (const source of sources) {
    const problems = [];
    const text = readFileSync(source, "utf8");
    for (const [, url] of text.matchAll(new RegExp(`["'\`](${routePrefix}[^"'\`$\\s]*)["'\`]`, "g"))) {
      checkRoute(url, "route", problems);
    }
    for (const [, url] of text.matchAll(/["'`](https:\/\/github\.com\/Genesis-Embodied-AI\/genesis-world\/[^"'`$\s]+)["'`]/g)) {
      checkGenesisLink(url, "link", problems);
    }
    report(relative(root, source), problems);
  }

  const problems = [];
  for (const [from, to] of Object.entries(JSON.parse(readFileSync(join(root, "redirects.json"), "utf8")))) {
    if (to !== "/") checkRoute(to, from, problems);
  }
  report("redirects.json", problems);

  // A narrow variant of a diagram moves its boxes and reroutes its edges, and keeps everything else.
  const diagramsDir = join(root, "src/data/diagrams");
  for (const name of readdirSync(diagramsDir).filter((file) => file.endsWith("-narrow.json"))) {
    const problems = [];
    const base = name.replace(/-narrow\.json$/, ".json");
    const [wide, narrow] = [base, name].map((file) => JSON.parse(readFileSync(join(diagramsDir, file), "utf8")));
    const content = ({ nodes, edges, alt }) =>
      JSON.stringify({
        nodes: nodes.map(({ x, y, w, h, ...rest }) => rest),
        edges: (edges ?? []).map(({ fromSide, toSide, via, ...rest }) => rest),
        alt,
      });
    if (!existsSync(join(diagramsDir, base))) problems.push(`no wide diagram ${base}`);
    else if (content(wide) !== content(narrow)) problems.push(`boxes, labels, links or edges differ from ${base}`);
    report(relative(root, join(diagramsDir, name)), problems);
  }

  const galleryProblems = [];
  for (const example of JSON.parse(readFileSync(join(root, "src/data/gallery.json"), "utf8"))) {
    checkRoute(example.page, example.video, galleryProblems);
    if (!existsSync(join(root, "static/media/videos", `${example.video}.mp4`))) {
      galleryProblems.push(`${example.video}: no video static/media/videos/${example.video}.mp4`);
    }
    if (genesisSrc && !existsSync(join(genesisSrc, "examples", example.script))) {
      galleryProblems.push(`${example.video}: genesis-world has no examples/${example.script}`);
    }
  }
  report("src/data/gallery.json", galleryProblems);

  const sensorProblems = [];
  for (const sensor of JSON.parse(readFileSync(join(root, "src/data/sensors.json"), "utf8"))) {
    checkRoute(sensor.page, sensor.title.en, sensorProblems);
    for (const name of sensor.classes) {
      if (symbols && !symbols[`gs.sensors.${name}`] && !symbols[`genesis.options.sensors.${name}`]) {
        sensorProblems.push(`${sensor.title.en}: no API entry for gs.sensors.${name}`);
      }
    }
  }
  report("src/data/sensors.json", sensorProblems);
}

if (!symbols) {
  console.log("api: links were not checked: run `npm run apigen` first.");
}
if (!genesisSrc) {
  console.log("Links into genesis-world were not checked: set GENESIS_SRC to a checkout of it.");
}
console.log(`${files.length} pages checked, ${failures} files with problems.`);
process.exit(failures ? 1 : 0);
