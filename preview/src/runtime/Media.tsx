import useBaseUrl from "@docusaurus/useBaseUrl";
import type { ReactNode } from "react";
export function Figure({ src, alt, width, children }: { src: string; alt: string; width?: string; children?: ReactNode }) {
  return <figure><img src={useBaseUrl(src)} alt={alt} style={{width}} /><figcaption>{children}</figcaption></figure>;
}
export function Video({ src, poster, label, children }: { src: string; poster?: string; label?: string; children?: ReactNode }) {
  return <figure><video src={useBaseUrl(src)} poster={useBaseUrl(poster ?? src.replace(/\.mp4$/, ".jpg"))} aria-label={label} controls muted /><figcaption>{children}</figcaption></figure>;
}
