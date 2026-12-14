/**
 * How the editor's texts are described. Shared holds only the mechanism: every slice that shows words keeps its own
 * texts in `<slice>/config/texts.ts`, and the app merges them into the one dictionary it hands to `TextProvider`.
 */

export type Locale = "uk" | "en";

export type TextTable<TKey extends string = string> = Readonly<Record<TKey, string>>;

/** One owner's texts, in every locale with the same keys. */
export interface TextFragment<TKey extends string = string> {
  readonly uk: TextTable<TKey>;
  readonly en: TextTable<TKey>;
}

export type TextKeyOf<TFragment extends TextFragment> = keyof TFragment["uk"] & string;

/** Every text of the editor, per locale: what the app builds from the slices' fragments. */
export type TextDictionary = Readonly<Record<Locale, TextTable>>;

/** Declares a slice's texts: `en` must have exactly the keys of `uk`, or it fails to compile. */
export function defineTexts<TUk extends Record<string, string>>(fragment: {
  uk: TUk;
  en: { [TKey in keyof TUk]: string };
}): TextFragment<keyof TUk & string> {
  return fragment;
}

/** One dictionary from the slices' fragments; a key two slices both declare is a mistake, not an override. */
export function mergeTexts(fragmentList: readonly TextFragment[]): TextDictionary {
  const uk: Record<string, string> = {};
  const en: Record<string, string> = {};

  for (const fragment of fragmentList) {
    for (const [key, value] of Object.entries(fragment.uk)) {
      if (key in uk) throw new Error(`text key "${key}" is declared twice`);

      uk[key] = value;
      en[key] = fragment.en[key] ?? value;
    }
  }

  return { uk, en };
}
