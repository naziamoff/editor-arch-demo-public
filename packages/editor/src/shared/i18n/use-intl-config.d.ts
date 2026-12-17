/**
 * Types use-intl's hooks with the editor's texts and languages: `t` takes only our keys and the values each text
 * needs, `useLocale` returns an `EditorLocale`.
 *
 * A file of its own that nothing imports, on purpose. The declaration is global to whatever TypeScript program it is
 * in, and the host types its own use-intl (next-intl) the same way: in the host's program the two would collide.
 * Unreachable from any import, it is in the editor's own program (through `tsconfig.json`'s `include`) and can never
 * end up in the types the editor ships, whatever becomes public.
 */
import type { EditorLocale } from "./locales";
import type { Messages } from "./messages";

declare module "use-intl" {
  interface AppConfig {
    Locale: EditorLocale;
    Messages: Messages;
  }
}
