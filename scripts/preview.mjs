import { cpSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { copyContent } from "./content.mjs";
const root = resolve(import.meta.dirname, "..");
const output = join(root, ".preview");
rmSync(output, { recursive: true, force: true });
mkdirSync(output);
copyContent(root, output);
cpSync(join(root, "preview"), output, { recursive: true });
cpSync(join(root, "package.json"), join(output, "package.json"));
symlinkSync(join(root, "node_modules"), join(output, "node_modules"), "dir");
const run = (command, args) => { const result = spawnSync(command, args, { cwd: command === "uv" ? join(output, "scripts/apigen") : output, env: process.env, stdio: "inherit" }); if (result.error) throw result.error; if (result.status !== 0) process.exit(result.status ?? 1); };
if (!process.env.GENESIS_SRC) throw new Error("Set GENESIS_SRC to the pinned engine checkout before previewing");
run("uv", ["run", "--frozen", "python", "-m", "apigen", "--check"]);
const args = process.argv.slice(2);
const mode = args.shift() ?? "start";
if (!["start", "build", "typecheck", "check"].includes(mode)) throw new Error("Expected start, build, typecheck or check");
if (mode === "check") {
  run("node", ["scripts/check-content.mjs"]);
  run("node", ["scripts/check-pages.mjs"]);
}
run(join(root, "node_modules/.bin", ["check", "typecheck"].includes(mode) ? "tsc" : "docusaurus"), ["check", "typecheck"].includes(mode) ? [] : [mode, ...args]);
