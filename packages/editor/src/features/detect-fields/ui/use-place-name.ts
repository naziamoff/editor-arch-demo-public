import { useTranslations } from "use-intl";
import type { FoundPlace } from "../model/detect-places";

/** A place's name: the words found by it, or its kind when there were none. */
export function usePlaceName(): (place: FoundPlace) => string {
  const t = useTranslations("formField.kind");

  return (place) => (place.name === "" ? t(place.kind) : place.name);
}
