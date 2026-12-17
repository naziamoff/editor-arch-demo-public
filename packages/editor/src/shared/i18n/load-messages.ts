import sourceMessages from "./locales/en.json";
import { DEFAULT_LOCALE } from "./locales";
import type { Messages } from "./messages";
import { mergeMessages } from "./merge-messages";
import { MessagesError } from "./messages-error";

/**
 * The texts of the source language. They ship with the editor itself: they are what any other language falls back
 * to, and what the editor shows when another language could not be loaded.
 */
export const DEFAULT_MESSAGES: Messages = sourceMessages;

/**
 * Every other language is a file of its own, loaded only by the user who asked for it. The only place that reaches
 * into `locales/`: a static import of a translation would put it into every user's download.
 */
const loaderByPath = import.meta.glob<unknown>(["./locales/*.json", "!./locales/en.json"], { import: "default" });

/**
 * The texts in `locale`, with what is not translated yet in the source language. Rejects with a `MessagesError`
 * when the language is unknown or its file did not load; the caller goes on with `DEFAULT_MESSAGES`.
 */
export async function loadMessages(locale: string): Promise<Messages> {
  if (locale === DEFAULT_LOCALE) return DEFAULT_MESSAGES;

  const load = loaderByPath[`./locales/${locale}.json`];

  if (load === undefined) throw new MessagesError("locale-unsupported", { facts: { locale } });

  try {
    return mergeMessages(DEFAULT_MESSAGES, await load());
  } catch (cause) {
    throw new MessagesError("messages-unavailable", { facts: { locale }, cause });
  }
}
