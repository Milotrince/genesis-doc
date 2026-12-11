import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { readRelease } from "./content.mjs";
const root = resolve(import.meta.dirname, "..");
const release = readRelease(root);
const messages = JSON.parse(readFileSync(join(root, "i18n/en/code.json"), "utf8"));
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
for (const file of walk(join(root, "src/components/visual")).filter(file => /\.tsx?$/.test(file))) {
  const source = readFileSync(file, "utf8");
  assert(!source.includes("@genesis-ai/"), `${file}: content must use the runtime interface`);
  for (const match of source.matchAll(/(?:translate\(\s*\{\s*id:\s*["']|<Translate id=")([^"']+)["']/g)) assert(messages[match[1]], `${file}: missing English message ${match[1]}`);
}
for (const file of walk(join(root, "src/data/diagrams")).filter(file => file.endsWith(".json"))) {
  const spec = JSON.parse(readFileSync(file, "utf8"));
  assert(spec.width > 0 && spec.height > 0 && spec.alt.en, `${file}: missing dimensions or English description`);
  const ids = new Set(spec.nodes.map(node => node.id));
  assert(ids.size === spec.nodes.length, `${file}: duplicate node`);
  for (const node of spec.nodes) assert(node.label.en, `${file}: missing English node label`);
  for (const edge of spec.edges ?? []) assert(ids.has(edge.from) && ids.has(edge.to), `${file}: unknown edge endpoint`);
}
console.log(`Content contract valid for ${release.version}`);
