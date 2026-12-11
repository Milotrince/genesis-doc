// Give each heading of a translated page the id of its English heading, so that links to an English anchor resolve in
// every locale. Headings pair with the English page's in order, and an id a heading already has is kept.
// Usage: node scripts/i18n/heading-ids.mjs <translated pages...>
import { readFileSync, writeFileSync } from "node:fs";

import GithubSlugger from "github-slugger";

function headings(text) {
  const lines = text.split("\n");
  const indices = [];
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
    } else if (!inFence && /^#{2,6} /.test(line)) {
      indices.push(i);
    }
  });
  return { lines, indices };
}

// The text Docusaurus slugs: the heading without its marker, id, link targets and inline markup.
const headingText = (line) =>
  line
    .replace(/^#+ /, "")
    .replace(/\s*\{\/\*.*\*\/\}\s*$/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "");

let problems = 0;
for (const file of process.argv.slice(2)) {
  const english = headings(readFileSync(file.replace(/i18n\/[^/]+\/docusaurus-plugin-content-docs\/current\//, "docs/"), "utf8"));
  const translated = headings(readFileSync(file, "utf8"));
  if (english.indices.length !== translated.indices.length) {
    console.log(`${file}: ${translated.indices.length} headings, ${english.indices.length} in English`);
    problems += 1;
    continue;
  }
  const slugger = new GithubSlugger();
  english.indices.forEach((ei, k) => {
    const englishLine = english.lines[ei];
    const ti = translated.indices[k];
    if (englishLine.match(/^#+/)[0] !== translated.lines[ti].match(/^#+/)[0]) {
      console.log(`${file}: heading ${k + 1} is at another level than in English`);
      problems += 1;
    }
    const explicit = englishLine.match(/\{\/\* #(.*) \*\/\}\s*$/);
    const slug = explicit ? explicit[1] : slugger.slug(headingText(englishLine));
    if (!/\{\/\*/.test(translated.lines[ti])) {
      translated.lines[ti] = `${translated.lines[ti].trimEnd()} {/* #${slug} */}`;
    }
  });
  writeFileSync(file, translated.lines.join("\n"));
}
console.log(`${process.argv.length - 2} pages, ${problems} problems`);
process.exit(problems ? 1 : 0);
