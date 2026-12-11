import OriginalTranslate, { translate as originalTranslate } from "@docusaurus/Translate";
import type { ComponentProps } from "react";
import catalogue from "@site/i18n/en/code.json";

const messages: Record<string, { message: string }> = catalogue;

export function translate(message: { id: string; message?: string; description?: string }, values?: Record<string, string | number>) {
  return originalTranslate({ ...message, message: messages[message.id]?.message ?? message.message ?? message.id }, values);
}

export default function Translate(props: Omit<ComponentProps<typeof OriginalTranslate>, "children"> & { id: string; children?: string }) {
  return <OriginalTranslate {...props}>{messages[props.id]?.message ?? props.children ?? props.id}</OriginalTranslate>;
}
