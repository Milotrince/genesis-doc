import Link from "@docusaurus/Link";
import { useLocalized } from "@site/src/components/visual/localized";
const specs = (require as any).context("../data/diagrams", false, /\.json$/);
export default function Diagram({ id }: { id: string }) {
  const localized = useLocalized();
  const spec = specs(`./${id}.json`);
  return <figure><figcaption>{localized(spec.alt)}</figcaption><ul>{spec.nodes.map((node: any) => <li key={node.id}>
    {node.href ? <Link to={node.href}>{localized(node.label)}</Link> : localized(node.label)} {node.code && <code>{node.code}</code>} {node.detail && localized(node.detail)}
  </li>)}</ul><ul>{(spec.edges ?? []).map((edge: any, i: number) => <li key={i}>{edge.from} → {edge.to} {edge.label && localized(edge.label)}</li>)}</ul></figure>;
}
