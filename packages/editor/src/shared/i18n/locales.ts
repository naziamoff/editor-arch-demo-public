/**
 * The languages the editor speaks: one `locales/<locale>.json` each. Listed by hand rather than read from the files,
 * so the public type the host sees is a plain union and does not drag the messages into it.
 */
export const EDITOR_LOCALE_LIST = ["en", "uk"] as const;

export type EditorLocale = (typeof EDITOR_LOCALE_LIST)[number];

/** The source language: the one written in code review, and the one every other language falls back to. */
export const DEFAULT_LOCALE: EditorLocale = "en";
