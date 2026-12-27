import { createContext, useContext } from "react";
import { messages, type Locale, type MessageKey } from "./messages";

const DEFAULT_LOCALE: Locale = "en";

/** Picks the first supported language among the user's preferred ones. */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split("-")[0] ?? "";
    if (Object.hasOwn(messages, language)) return language as Locale;
  }
  return DEFAULT_LOCALE;
}

export const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function useTranslate() {
  const locale = useContext(LocaleContext);
  return (key: MessageKey): string => messages[locale][key];
}
