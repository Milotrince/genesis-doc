import useBaseUrl from "@docusaurus/useBaseUrl";
import useBrokenLinks from "@docusaurus/useBrokenLinks";
function Html({ html = "" }: { html?: string }) {
  const base = useBaseUrl("/");
  return <span dangerouslySetInnerHTML={{ __html: html.replace(/href="\//g, `href="${base}`) }} />;
}
export function ApiAttributes({ rows }: { rows: any[] }) {
  const links = useBrokenLinks();
  return <dl>{rows.map((row, i) => { if (row.anchor) links.collectAnchor(row.anchor); return <div key={i} id={row.anchor}><dt><code>{row.name}</code> <Html html={row.type} /></dt><dd><Html html={row.html} /></dd></div>; })}</dl>;
}
export function ApiEntry({ data }: { data: any }) {
  return <section><code>{data.path}({data.signature?.params.map((p: any) => p.name).join(", ")})</code>
    {data.source && <p><a href={data.source}>Source</a></p>}
    {data.sections.map((section: any, i: number) => <div key={i}>{section.title && <strong>{section.title}</strong>}{section.rows ? <ApiAttributes rows={section.rows} /> : <Html html={section.html} />}</div>)}
  </section>;
}
