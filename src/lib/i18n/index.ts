import { en } from "./en";
import { sq, type Messages } from "./sq";

export type Locale = "sq" | "en";

const dictionaries: Record<Locale, Messages> = { sq, en };

export function getMessages(locale: Locale = "sq"): Messages {
  return dictionaries[locale] ?? sq;
}

export const defaultLocale: Locale = "sq";
