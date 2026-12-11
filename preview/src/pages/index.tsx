import useBrokenLinks from "@docusaurus/useBrokenLinks";
import Layout from "@theme/Layout";
import Link from "@docusaurus/Link";
import site from "@site/src/data/site.json";
import gallery from "@site/src/data/gallery.json";
import Translate from "@site/src/content/Translate";
import sections from "@site/src/data/sections.json";
import { useLocalized } from "@site/src/components/visual/localized";
export default function Home() {
  const localized = useLocalized();
  useBrokenLinks().collectAnchor("examples");
  return <Layout title={site.title}><main className="container"><h1>{site.title}</h1><p>{site.tagline}</p><ul>{sections.map(section => <li key={section.dir}><Link to={`/${section.dir}/`}>{localized(section.label)}</Link></li>)}</ul><section id="examples"><h2><Translate id="home.gallery.title" /></h2><ul>{gallery.map(example => <li key={example.video}><Link to={example.page}>{localized(example.title)}</Link></li>)}</ul></section></main></Layout>;
}
