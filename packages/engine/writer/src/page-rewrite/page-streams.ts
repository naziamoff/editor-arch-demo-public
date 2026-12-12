import {
  PDFArray,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFRawStream,
  decodePDFRawStream,
  type PDFDocument,
  type PDFObject,
  type PDFPage,
  type PDFRef,
} from "pdf-lib";
import type { RewriteStream } from "../pdf-rewrite";
import type { Matrix } from "../pdf-rewrite/model";
import { readFontEncodings } from "../pdf-syntax";
import { readPageContent } from "../content-stream-io";

/**
 * Where a page's text lives, read once for the rewriter, and how rewritten forms go back into the file.
 * Ported from vector-pdf `pdf-write/src/export.ts` (`collectStreams`, `writeForms`), without the redaction
 * parts (removed images, marked-content lists, superseded objects).
 */

/** A Form XObject reachable from the page, and the dictionary that names it. */
export type FormPlace = {
  holder: PDFDict;
  name: string;
  stream: PDFRawStream;
  /** Any other place on this page the same form is reached from. */
  also: { parent: string; name: string }[];
  /** It draws with its parent's resources: none of its own, or the same dictionary. */
  inherits: boolean;
};

export function collectStreams(page: PDFPage): {
  streams: RewriteStream[];
  forms: Map<string, FormPlace>;
} {
  const context = page.doc.context;
  const streams: RewriteStream[] = [
    {
      id: "page",
      content: readPageContent(page),
      fonts: readFontEncodings(page.node.Resources(), context),
    },
  ];
  const forms = new Map<string, FormPlace>();
  /** Each form scanned, by the id it was scanned under, with its other names. */
  const seen = new Map<PDFRawStream, { id: string; aliases: string[] }>();

  const walk = (resources: PDFDict | undefined, prefix: string, depth: number) => {
    if (!resources || depth > 4) return;

    const xobjects = resources.lookup(PDFName.of("XObject"));

    if (!(xobjects instanceof PDFDict)) return;

    for (const [key, value] of xobjects.entries()) {
      const name = key.asString().replace(/^\//, "");
      const resolved = value instanceof PDFRawStream ? value : context.lookup(value);

      if (!(resolved instanceof PDFRawStream)) continue;

      const stream = resolved;
      // Reached a second way: scanned once, rewritten under every name.
      const known = seen.get(stream);

      if (known) {
        known.aliases.push(`${prefix}/${name}`);
        forms.get(known.id)?.also.push({ parent: prefix, name });
        continue;
      }

      const subtype = stream.dict.lookup(PDFName.of("Subtype"));

      if (!(subtype instanceof PDFName) || subtype.asString() !== "/Form") continue;

      let content: Uint8Array;

      try {
        content = decodePDFRawStream(stream).decode();
      } catch {
        continue;
      }

      const id = `${prefix}/${name}`;
      const aliases: string[] = [];

      seen.set(stream, { id, aliases });

      const own = stream.dict.lookup(PDFName.of("Resources"));
      const ownResources = own instanceof PDFDict ? own : resources;
      // Where the form's own space sits in the space that draws it; unreadable leaves it unplaced (NaN).
      const declared = stream.dict.lookup(PDFName.of("Matrix"));
      const matrix =
        declared === undefined
          ? null
          : declared instanceof PDFArray && declared.size() === 6
            ? declared.asArray().map((v) => (v instanceof PDFNumber ? v.asNumber() : Number.NaN))
            : [Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN];

      streams.push({
        id,
        content,
        aliases,
        ...(ownResources === resources ? { inherits: true } : {}),
        fonts: readFontEncodings(ownResources, context),
        ...(matrix ? { matrix: matrix as unknown as Matrix } : {}),
      });
      forms.set(id, { holder: xobjects, name, stream, also: [], inherits: ownResources === resources });
      walk(ownResources === resources ? undefined : ownResources, id, depth + 1);
    }
  };

  walk(page.node.Resources(), "page", 0);

  return { streams, forms };
}

/**
 * Puts rewritten forms back, copy on write: a form, and the resources it is reached through, can be shared
 * with other pages, and editing one page must not reach into another. `addedFonts` are faces the rewrite
 * named on the page (fallbacks); a form with resources of its own gets them too.
 */
export function writeForms(
  doc: PDFDocument,
  page: PDFPage,
  forms: ReadonlyMap<string, FormPlace>,
  changed: ReadonlyMap<string, Uint8Array>,
  addedFonts: ReadonlyMap<string, PDFObject> = new Map(),
): void {
  const context = doc.context;
  const parentOf = (id: string) => id.slice(0, id.lastIndexOf("/"));
  const inherits = (id: string): boolean => id !== "page" && forms.get(id)?.inherits === true;
  const scopeOf = (id: string): string => (inherits(id) ? scopeOf(parentOf(id)) : id);

  const ownedResources = new Map<string, PDFDict>();
  /** The resource dictionary this page alone draws the scope `id` with. */
  const resourcesOf = (id: string): PDFDict => {
    const scope = scopeOf(id);
    const known = ownedResources.get(scope);

    if (known) return known;

    const owner = scope === "page" ? page.node : replacementOf(scope);
    const current = scope === "page" ? page.node.Resources() : owner.lookup(PDFName.of("Resources"));
    const own = current instanceof PDFDict ? current.clone(context) : (context.obj({}) as PDFDict);

    owner.set(PDFName.of("Resources"), own);
    ownedResources.set(scope, own);

    return own;
  };
  const ownedParts = new Map<string, PDFDict>();
  /** One of those resources' dictionaries (/XObject, /Font) made this page's own. */
  const partOf = (id: string, key: string): PDFDict => {
    const scope = scopeOf(id);
    const known = ownedParts.get(`${scope}\n${key}`);

    if (known) return known;

    const resources = resourcesOf(scope);
    const current = resources.lookup(PDFName.of(key));
    const own = current instanceof PDFDict ? current.clone(context) : (context.obj({}) as PDFDict);

    resources.set(PDFName.of(key), own);
    ownedParts.set(`${scope}\n${key}`, own);

    return own;
  };
  const replaced = new Map<string, PDFDict>();
  /** An original form, as its dictionary names it, to this page's copy. */
  const redirect = new Map<PDFObject, PDFRef>();
  /** This page's copy of the form `id`: its new bytes, or its old ones. */
  const replacementOf = (id: string): PDFDict => {
    const known = replaced.get(id);

    if (known) return known;

    const form = forms.get(id);

    if (!form) throw new Error(`no form ${id}`);

    const dict = form.stream.dict.clone(context);
    const bytes = changed.get(id);

    // Rewritten bytes are uncompressed; untouched ones keep their encoding.
    if (bytes) {
      dict.delete(PDFName.of("Filter"));
      dict.delete(PDFName.of("DecodeParms"));
      dict.set(PDFName.of("Length"), PDFNumber.of(bytes.length));
    }

    replaced.set(id, dict);

    if (inherits(id) && dict.has(PDFName.of("Resources"))) {
      dict.set(PDFName.of("Resources"), resourcesOf(parentOf(id)));
    }

    const stream = PDFRawStream.of(dict, bytes ?? form.stream.getContents());
    const ref = context.register(stream);
    const original = form.holder.get(PDFName.of(form.name));

    if (original) redirect.set(original, ref);

    for (const place of [{ parent: parentOf(id), name: form.name }, ...form.also]) {
      partOf(place.parent, "XObject").set(PDFName.of(place.name), ref);
    }

    return dict;
  };

  for (const id of changed.keys()) {
    if (id !== "page" && forms.has(id)) replacementOf(id);
  }

  if (addedFonts.size > 0) {
    for (const id of changed.keys()) {
      if (id === "page" || !forms.has(id) || scopeOf(id) === "page") continue;

      const own = partOf(id, "Font");

      for (const [name, ref] of addedFonts) own.set(PDFName.of(name), ref);
    }
  }

  // Nothing this page draws with may still name a replaced form by its original.
  for (const id of [...replaced.keys()]) {
    if (replaced.get(id)?.has(PDFName.of("Resources"))) resourcesOf(id);
  }

  for (const [scope, resources] of [...ownedResources]) {
    const xobjects = resources.lookup(PDFName.of("XObject"));

    if (!(xobjects instanceof PDFDict)) continue;
    if (!xobjects.entries().some(([, value]) => redirect.has(value))) continue;

    const own = partOf(scope, "XObject");

    for (const [key, value] of own.entries()) {
      const to = redirect.get(value);

      if (to) own.set(key, to);
    }
  }
}
