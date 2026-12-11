import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { visit } from "unist-util-visit";

const refPath = fileURLToPath(new URL("../../genesis-world.ref", import.meta.url));
const mainLink = /^(https:\/\/github\.com\/Genesis-Embodied-AI\/genesis-world\/(?:blob|tree))\/main\//;

/** Point the links a page writes to genesis-world `main` at the commit genesis-world.ref pins, which the docs
 * document and `npm run check` checks the links against. */
export default function remarkGenesisLinks() {
  const ref = readFileSync(refPath, "utf8").trim();
  return (tree) => {
    visit(tree, "link", (node) => {
      node.url = node.url.replace(mainLink, `$1/${ref}/`);
    });
  };
}
