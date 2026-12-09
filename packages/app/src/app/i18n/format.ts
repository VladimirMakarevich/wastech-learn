import { en, type MessageKey } from "./en";
import type { Message, MessageParams, UiLang } from "./message";
import { pl } from "./pl";
import { ru } from "./ru";

/** One catalog per interface language over the same keys. */
export type Catalogs<K extends string> = Readonly<
  Record<UiLang, Readonly<Record<K, Message>>>
>;

export const CATALOGS: Catalogs<MessageKey> = { ru, en, pl };

const pluralRules = new Map<UiLang, Intl.PluralRules>();

const rulesFor = (lang: UiLang): Intl.PluralRules => {
  let rules = pluralRules.get(lang);
  if (rules === undefined) {
    rules = new Intl.PluralRules(lang);
    pluralRules.set(lang, rules);
  }
  return rules;
};

const fill = (template: string, params: MessageParams, lang: UiLang): string =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === "number"
      ? new Intl.NumberFormat(lang).format(value)
      : value;
  });

/**
 * One message of a catalog in the reader's language. A plural message picks its form for `params.count` by
 * the language's CLDR rules: "1 карточка, 2 карточки, 5 карточек" and "1 karta, 2 karty, 5 kart" come from
 * one call each. Numbers are formatted for the language, so 1500 reads "1 500" in Russian and "1,500" in
 * English.
 */
export const translateIn = <K extends string>(
  catalogs: Catalogs<K>,
  lang: UiLang,
  key: K,
  params: MessageParams = {},
): string => {
  const message = catalogs[lang][key];
  if (typeof message === "string") return fill(message, params, lang);
  const count = typeof params.count === "number" ? params.count : 0;
  const category = rulesFor(lang).select(count);
  const form =
    (category === "zero" ? undefined : message[category]) ?? message.other;
  return fill(form, params, lang);
};

/** A message of the main catalog, which the shell and every screen share. */
export const translate = (
  lang: UiLang,
  key: MessageKey,
  params: MessageParams = {},
): string => translateIn(CATALOGS, lang, key, params);
