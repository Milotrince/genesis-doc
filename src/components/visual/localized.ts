import useDocusaurusContext from "@docusaurus/useDocusaurusContext";

/** A text of a data file in src/data/, in English and in each translation of the site. */
export type Localized = { en: string } & Record<string, string>;

/** Pick the text of the current locale, falling back to English. */
export function useLocalized(): (text: Localized) => string {
  const { i18n } = useDocusaurusContext();
  return (text) => text[i18n.currentLocale] ?? text.en;
}
