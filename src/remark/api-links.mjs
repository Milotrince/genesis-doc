import { SKIP, visit } from "unist-util-visit";

import { loadSymbols, resolveCode } from "./api-symbols.mjs";

/**
 * Link API objects to their reference. `[text](api:genesis.engine.scene.Scene)` resolves to the page and anchor of that
 * object, and an unknown symbol fails the build. An inline code that names exactly one object, such as `scene.build()`,
 * links to it on its own, outside headings and existing links.
 */
export default function remarkApiLinks() {
  return (tree, file) => {
    const symbols = loadSymbols();
    visit(tree, (node, index, parent) => {
      if (node.type === "heading") return SKIP;
      if (node.type === "link") {
        if (node.url.startsWith("api:")) {
          const name = node.url.slice("api:".length);
          const target = symbols[name];
          if (!target) {
            file.fail(`Unknown API symbol "${name}". Run \`npm run apigen\`, or fix the name.`, node);
          }
          node.url = target;
        }
        return SKIP;
      }
      if (node.type === "inlineCode" && parent) {
        const target = resolveCode(node.value);
        if (target) {
          parent.children[index] = { type: "link", url: target, children: [node] };
          return SKIP;
        }
      }
    });
  };
}
