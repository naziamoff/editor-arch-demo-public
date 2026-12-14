/** How the date tool writes the date: day first with dots, the month in words, or ISO. */
export const DATE_FORMAT_LIST = ["dd.MM.yyyy", "d MMMM yyyy", "yyyy-MM-dd"] as const;

export type DateFormat = (typeof DATE_FORMAT_LIST)[number];

export interface SignDateSettings {
  format: DateFormat;
  /** In page units. */
  fontSize: number;
}

export const DEFAULT_SIGN_DATE_SETTINGS: SignDateSettings = { format: "dd.MM.yyyy", fontSize: 14 };

export const FONT_SIZE_PRESET_LIST = [10, 12, 14, 16, 18, 24];
export const MIN_FONT_SIZE = 6;
export const MAX_FONT_SIZE = 72;
