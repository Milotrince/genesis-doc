import { cpSync, existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

export const contentPaths = ["docs", "api-src", "i18n", "src/components", "src/content", "src/data", "src/remark", "static/media", "scripts/apigen", "scripts/i18n", "scripts/check-pages.mjs", "scripts/content.mjs", "scripts/check-content.mjs", "genesis-world.ref", "redirects.json", "doc-site.json", "releases.json"];
export function readRelease(root) {
  const release = JSON.parse(readFileSync(join(root, "doc-site.json"), "utf8"));
  if (release.contentFormat !== 1 || !/^\d+\.\d+\.\d+$/.test(release.version)) throw new Error("Expected contentFormat 1 and an exact release version");
  const engine = readFileSync(join(root, "genesis-world.ref"), "utf8").trim();
  if (!/^[a-f0-9]{40}$/.test(engine)) throw new Error("Expected an immutable engine commit");
  const releases = JSON.parse(readFileSync(join(root, "releases.json"), "utf8"));
  if (!Array.isArray(releases) || !releases.includes(release.version) || new Set(releases).size !== releases.length || releases.some(v => !/^\d+\.\d+\.\d+$/.test(v))) throw new Error("Invalid release list");
  return { ...release, engine, releases };
}
export function copyContent(source, destination) {
  readRelease(source);
  for (const name of contentPaths) {
    if (!existsSync(join(source, name))) throw new Error(`Missing content path: ${name}`);
    cpSync(join(source, name), join(destination, name), { recursive: true, filter: path => {
      const rel = relative(source, path).replaceAll("\\", "/");
      return !rel.split("/").some(part => [".venv", "__pycache__"].includes(part)) && !/^docs\/api(?:\/|$)/.test(rel) && !/^i18n\/[^/]+\/docusaurus-plugin-content-docs\/current\/api(?:\/|$)/.test(rel) && !["src/data/api-symbols.json", "src/data/engine-facts.json"].includes(rel);
    }});
  }
}
