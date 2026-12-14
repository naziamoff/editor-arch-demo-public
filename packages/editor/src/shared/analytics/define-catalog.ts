/**
 * How the editor's analytics catalog is described. Shared holds only the mechanism: every slice that sends events
 * declares them in its own `config/events.ts`, the app merges those parts into the editor's one catalog
 * (`app/config/event-catalog.ts`), and the sdk hands that catalog to the host as a type and as data.
 */

/**
 * A payload field is a number, a flag, a string or one value of a fixed list. Prefer a fixed list when the values
 * are known: dashboards group by it, and the host sees every value in the type. A string field must not carry
 * document content or typed text; review is what keeps it out.
 */
export type FieldSpec = "number" | "boolean" | "string" | readonly [string, ...string[]];

export interface EventSpec {
  /** When the event fires, in words an analyst reads. */
  readonly when: string;
  readonly payload: Readonly<Record<string, FieldSpec>>;
}

/** Subject → event → spec. The full name of an event is `<subject>.<event>`. */
export type CatalogSpec = Readonly<Record<string, Readonly<Record<string, EventSpec>>>>;

type FieldValue<TField> = TField extends "number"
  ? number
  : TField extends "boolean"
    ? boolean
    : TField extends "string"
      ? string
      : TField extends readonly (infer TValue extends string)[]
        ? TValue
        : never;

/** `& {}` makes editors show the payload as a plain object type instead of `PayloadOf<…>`. */
type PayloadOf<TSpec extends EventSpec> = {
  -readonly [TKey in keyof TSpec["payload"]]: FieldValue<TSpec["payload"][TKey]>;
} & {};

type EventNameOf<TCatalog extends CatalogSpec> = {
  [TSubject in keyof TCatalog & string]: `${TSubject}.${keyof TCatalog[TSubject] & string}`;
}[keyof TCatalog & string];

/** Full event name → payload. */
export type EventMapOf<TCatalog extends CatalogSpec> = {
  [TName in EventNameOf<TCatalog>]: TName extends `${infer TSubject}.${infer TEvent}`
    ? PayloadOf<TCatalog[TSubject][TEvent]>
    : never;
};

/**
 * Subject → event → full name, in the catalog's own shape. Mapping over the catalog's keys keeps the link to each
 * declaration: go to definition on `EDITOR_EVENTS.text.added` lands on the event in the catalog, and find all
 * references on the event in the catalog lists every place that sends it and the host's handler.
 */
export type EventNamesOf<TCatalog extends CatalogSpec> = {
  readonly [TSubject in keyof TCatalog]: {
    readonly [TEvent in keyof TCatalog[TSubject]]: `${TSubject & string}.${TEvent & string}`;
  };
};

export type EventValue = number | boolean | string;

export type EventPayload = Record<string, EventValue>;

/** Where an event goes once it was tracked: this editor instance's sink. */
export type EmitEvent = (name: string, payload: EventPayload) => void;

/** Sends one event of `TCatalog`: the compiler checks the name and the payload. */
export type Track<TCatalog extends CatalogSpec> = <TName extends keyof EventMapOf<TCatalog> & string>(
  name: TName,
  payload: EventMapOf<TCatalog>[TName],
) => void;

type UnionToIntersection<TUnion> = (TUnion extends unknown ? (value: TUnion) => void : never) extends (
  value: infer TIntersection,
) => void
  ? TIntersection
  : never;

type SubjectEventsOf<TCatalog, TSubject extends PropertyKey> = TCatalog extends { readonly [TKey in TSubject]: infer TEvents }
  ? TEvents
  : never;

/** The catalogs of several slices as one: a subject two slices both send (`text`, `object`) holds both parts. */
export type MergedCatalog<TCatalogList extends readonly CatalogSpec[]> = {
  readonly [TSubject in keyof UnionToIntersection<TCatalogList[number]> & string]: UnionToIntersection<
    SubjectEventsOf<TCatalogList[number], TSubject>
  >;
};

export function defineCatalog<const TCatalog extends CatalogSpec>(catalog: TCatalog): TCatalog {
  return catalog;
}

/** The names of every event, derived from the catalog: `toEventNames(catalog).<subject>.<event> === "<subject>.<event>"`. */
export function toEventNames<const TCatalog extends CatalogSpec>(catalog: TCatalog): EventNamesOf<TCatalog> {
  return Object.fromEntries(
    Object.entries(catalog).map(([subject, specMap]) => [
      subject,
      Object.fromEntries(Object.keys(specMap).map((event) => [event, `${subject}.${event}`])),
    ]),
  ) as EventNamesOf<TCatalog>;
}

export interface EventCatalogEntry {
  name: string;
  when: string;
  payload: Readonly<Record<string, FieldSpec>>;
}

/** The catalog as data: one entry per event, for a table analysts read. */
export function toEventCatalogEntryList(catalog: CatalogSpec): EventCatalogEntry[] {
  return Object.entries(catalog).flatMap(([subject, specMap]) =>
    Object.entries(specMap).map(([event, spec]) => ({ name: `${subject}.${event}`, when: spec.when, payload: spec.payload })),
  );
}

/** Merges the slices' catalogs; an event two slices both declare is a mistake, not an override. */
export function mergeCatalogs<const TCatalogList extends readonly CatalogSpec[]>(
  catalogList: TCatalogList,
): MergedCatalog<TCatalogList> {
  const merged: Record<string, Record<string, EventSpec>> = {};

  for (const catalog of catalogList) {
    for (const [subject, specMap] of Object.entries(catalog)) {
      const target = (merged[subject] ??= {});

      for (const [event, spec] of Object.entries(specMap)) {
        if (event in target) throw new Error(`event "${subject}.${event}" is declared twice`);

        target[event] = spec;
      }
    }
  }

  return merged as MergedCatalog<TCatalogList>;
}
