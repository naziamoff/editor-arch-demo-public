import type sourceMessages from "./locales/en.json";
import type { EditorLocale } from "./locales";

/**
 * The editor's texts, shaped as `locales/en.json`: the first level is a namespace, a feature or a widget. The type
 * comes from `locales/en.d.json.ts`, which spells every text out, so the values a text needs are known too.
 */
export type Messages = typeof sourceMessages;

declare module "use-intl" {
  interface AppConfig {
    Locale: EditorLocale;
    Messages: Messages;
  }
}

/** A tree of texts of any shape: what a translation file holds before it is checked against `en`. */
export interface MessageTree {
  [key: string]: string | MessageTree;
}

/**
 * Every path to a text in `TTree` that needs no values, its levels joined with dots: `"cursorTip.rect"`. The keys a
 * config keeps and passes to `t` alone; a text with `{arguments}` is called by its literal key, with its values.
 */
export type MessageKeyOf<TTree> = {
  [TKey in keyof TTree & string]: TTree[TKey] extends string
    ? TTree[TKey] extends `${string}{${string}`
      ? never
      : TKey
    : `${TKey}.${MessageKeyOf<TTree[TKey]>}`;
}[keyof TTree & string];

export type Namespace = keyof Messages & string;

/** A key of a text without values inside `TNamespace`, or a full path from the root when no namespace is given. */
export type MessageKey<TNamespace extends Namespace | undefined = undefined> = TNamespace extends Namespace
  ? MessageKeyOf<Messages[TNamespace]>
  : MessageKeyOf<Messages>;
