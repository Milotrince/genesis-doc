// Write a page for every URL of the Sphinx site that sends the reader to its page on this site, keeping the anchor.
// Read the Docs serves these from its `latest` version once the docs move. DOCS_URL is the full address of the site,
// base path included. Usage:
//   DOCS_URL=https://genesis-embodied-ai.github.io/genesis-doc/ node scripts/rtd-redirects.mjs <output directory>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const out = process.argv[2];
const site = process.env.DOCS_URL?.replace(/\/?$/, "/");
if (!out || !site) {
  console.error("Usage: DOCS_URL=<full address of the new site> node scripts/rtd-redirects.mjs <output directory>");
  process.exit(1);
}

const redirects = JSON.parse(readFileSync(new URL("../redirects.json", import.meta.url), "utf8"));
for (const [from, to] of Object.entries(redirects)) {
  // Relative to the site, so that its base path stays in front of the route.
  const target = new URL(to.slice(1), site).href;
  const path = join(out, `${from}.html`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved</title>
<link rel="canonical" href="${target}">
<meta http-equiv="refresh" content="0; url=${target}">
<script>location.replace(${JSON.stringify(target)} + location.hash)</script>
</head>
<body><p>This page moved to <a href="${target}">${target}</a>.</p></body>
</html>
`,
  );
}
console.log(`${Object.keys(redirects).length} redirect pages written to ${out}`);
