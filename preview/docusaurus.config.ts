import type { Config } from "@docusaurus/types";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import remarkApiLinks from "./src/remark/api-links.mjs";
import remarkGenesisLinks from "./src/remark/genesis-links.mjs";
import site from "./src/data/site.json";
import sections from "./src/data/sections.json";
const config: Config = {
  title: site.title, url: "http://localhost:3000", baseUrl: "/", trailingSlash: true,
  onBrokenLinks: "throw", onBrokenAnchors: "throw",
  i18n: { defaultLocale: "en", locales: Object.keys(site.locales), localeConfigs: site.locales },
  clientModules: [require.resolve("katex/dist/katex.min.css")],
  presets: [["classic", { blog: false, docs: { path: "docs", routeBasePath: "/", sidebarPath: "./sidebars.ts", remarkPlugins: [remarkMath, remarkApiLinks, remarkGenesisLinks], rehypePlugins: [rehypeKatex] }, theme: { customCss: "./src/css/preview.css" } }]],
  themeConfig: { navbar: { title: site.title, items: sections.map(s => ({type: "docSidebar", sidebarId: s.sidebar, label: s.label.en})) } },
};
export default config;
