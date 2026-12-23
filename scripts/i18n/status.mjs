// List, for each locale, the pages and the UI strings with no translation, and the translations whose English source
// changed since they were made. A translated page records the hash of its English page as `source_hash` in its front
// matter, and a translated UI string of code.json the hash of its English message as `source_hash: <hash>` in its
// `description`.
// Usage: node scripts/i18n/status.mjs [--missing] [--drop-stale] [--hash <english page>] [--hash-message "<message>"]
// --drop-stale replaces the stale and missing translations with the English page, so that a build serves the English
// text in their place. It writes a copy of the page rather than leaving the page out of the locale, since Docusaurus
// resolves a relative link between pages only inside the folder of the page that holds the link.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(new URL("../..", import.meta.url).pathname);
const docs = join(root, "docs");
const locales = ["zh-Hans", "ja", "ko", "fr"];
const shouldDrop = process.argv.includes("--drop-stale");
const shouldListMissing = process.argv.includes("--missing");

const hash = (content) => createHash("sha256").update(content).digest("hex").slice(0, 12);

function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      // The API reference is generated from the docstrings and stays in English.
      return relative(docs, path) === "api" ? [] : pages(path);
    }
    return /\.mdx?$/.test(path) ? [path] : [];
  });
}

function report(locale, kind, total, missing, stale) {
  const current = total - missing.length - stale.length;
  console.log(`${locale} ${kind}: ${current}/${total} current, ${stale.length} stale, ${missing.length} missing`);
  stale.forEach((name) => console.log(`  stale    ${name}`));
  if (shouldListMissing) {
    missing.forEach((name) => console.log(`  missing  ${name}`));
  }
}

if (process.argv[2] === "--hash") {
  console.log(hash(readFileSync(resolve(process.argv[3]))));
  process.exit(0);
}
if (process.argv[2] === "--hash-message") {
  console.log(hash(process.argv[3]));
  process.exit(0);
}

// The English catalogue is authored content.
const englishStrings = Object.fromEntries(
  Object.entries(JSON.parse(readFileSync(join(root, "i18n", "en", "code.json"), "utf8"))).filter(
    ([id]) => !id.startsWith("theme."),
  ),
);

// The overview of the API reference is the one API page whose prose is translated, from its spec in api-src/ into
// i18n/<locale>/api-src/, which apigen renders into the locale's copy of the reference.
const apiOverview = join(root, "api-src", "index.mdx");
const englishPages = [...pages(docs), apiOverview];
for (const locale of locales) {
  const base = join(root, "i18n", locale, "docusaurus-plugin-content-docs", "current");
  const missing = [];
  const stale = [];
  for (const page of englishPages) {
    const rel = page === apiOverview ? "api-src/index.mdx" : relative(docs, page);
    const translated = page === apiOverview ? join(root, "i18n", locale, rel) : join(base, rel);
    if (!existsSync(translated)) {
      missing.push(rel);
    } else if (readFileSync(translated, "utf8").match(/^source_hash:\s*(\w+)/m)?.[1] !== hash(readFileSync(page))) {
      stale.push(rel);
    } else {
      continue;
    }
    if (shouldDrop) {
      cpSync(page, translated);
    }
  }
  report(locale, "pages", englishPages.length, missing, stale);

  const cataloguePath = join(root, "i18n", locale, "code.json");
  const catalogue = existsSync(cataloguePath) ? JSON.parse(readFileSync(cataloguePath, "utf8")) : {};
  const missingStrings = [];
  const staleStrings = [];
  for (const [id, { message }] of Object.entries(englishStrings)) {
    const recorded = catalogue[id]?.description?.match(/^source_hash: (\w+)$/)?.[1];
    if (!catalogue[id] || !recorded) {
      missingStrings.push(id);
    } else if (recorded !== hash(message)) {
      staleStrings.push(id);
    }
  }
  if (shouldDrop) {
    // A string with no translation of the current English message shows the English one.
    [...missingStrings, ...staleStrings].forEach((id) => delete catalogue[id]);
    writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + "\n");
  }
  report(locale, "UI strings", Object.keys(englishStrings).length, missingStrings, staleStrings);
}
