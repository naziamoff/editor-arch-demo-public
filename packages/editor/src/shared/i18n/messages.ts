/** The editor's texts, shaped as `locales/en.json`: the first level is a namespace, a feature or a widget. */
export type Messages = typeof import("./locales/en.json");

/** A tree of texts of any shape: what a translation file holds before it is checked against `en`. */
export interface MessageTree {
  [key: string]: string | MessageTree;
}

/** Every path to a text in `TTree`, its levels joined with dots: `"cursorTip.rect"`. */
export type MessageKeyOf<TTree> = {
  [TKey in keyof TTree & string]: TTree[TKey] extends string ? TKey : `${TKey}.${MessageKeyOf<TTree[TKey]>}`;
}[keyof TTree & string];

export type Namespace = keyof Messages & string;

/** A key inside `TNamespace`, or a full path from the root when no namespace is given. */
export type MessageKey<TNamespace extends Namespace | undefined = undefined> = TNamespace extends Namespace
  ? MessageKeyOf<Messages[TNamespace]>
  : MessageKeyOf<Messages>;

/** What fills the `{name}` placeholders of a text. */
export type MessageValues = Readonly<Record<string, string | number>>;
