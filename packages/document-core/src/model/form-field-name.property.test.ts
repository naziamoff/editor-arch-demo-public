import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formFieldName, uniqueFormFieldNames } from "./form-field-name";
import type { FormFieldKind } from "./primitive";

/**
 * Two fields of one name in a PDF form are one field: typing in one fills the other. The export gives every field a
 * name of its own, and these properties hold that for any names, including ones that already look numbered.
 */

// Few distinct words and numbered forms of them, so names collide often: "Name", "Name 2", "Name 2 2"…
const nameArb = fc
  .tuple(fc.constantFrom("Name", "Email", "Text", "Text 2", "Date"), fc.option(fc.integer({ min: 2, max: 4 })))
  .map(([word, number]) => (number === null ? word : `${word} ${number}`));

describe("uniqueFormFieldNames", () => {
  it("gives every field a different name", async () => {
    await fc.assert(
      fc.property(fc.array(nameArb, { maxLength: 20 }), (nameList) => {
        const unique = uniqueFormFieldNames(nameList);

        expect(unique).toHaveLength(nameList.length);
        expect(new Set(unique).size).toBe(unique.length);
      }),
    );
  });

  it("keeps a name as it is unless an earlier field took it, and otherwise numbers it", async () => {
    await fc.assert(
      fc.property(fc.array(nameArb, { maxLength: 20 }), (nameList) => {
        const unique = uniqueFormFieldNames(nameList);

        unique.forEach((name, index) => {
          const own = nameList[index] ?? "";
          const takenBefore = unique.slice(0, index).includes(own);

          if (takenBefore) {
            expect(name).toMatch(new RegExp(`^${own} ([2-9]|[1-9]\\d+)$`));
          } else {
            expect(name).toBe(own);
          }
        });
      }),
    );
  });

  it("takes the first free number: no smaller number was free", async () => {
    await fc.assert(
      fc.property(fc.array(nameArb, { maxLength: 20 }), (nameList) => {
        const unique = uniqueFormFieldNames(nameList);

        unique.forEach((name, index) => {
          const own = nameList[index] ?? "";

          if (name === own) return;

          const number = Number(name.slice(own.length + 1));
          const takenBefore = new Set(unique.slice(0, index));

          for (let smaller = 2; smaller < number; smaller += 1) expect(takenBefore.has(`${own} ${smaller}`)).toBe(true);
        });
      }),
    );
  });
});

describe("formFieldName", () => {
  const kindArb = fc.constantFrom<FormFieldKind>("text", "checkbox", "radio", "dropdown", "date", "signature");

  it("is never empty, has no period and no spaces at its ends or doubled", async () => {
    await fc.assert(
      fc.property(kindArb, fc.integer({ min: 1, max: 99 }), fc.stringMatching(/^[ a-z.\t]{0,12}$/), (fieldKind, ordinal, name) => {
        const fieldName = formFieldName({ fieldKind, ordinal, name });

        expect(fieldName.length).toBeGreaterThan(0);
        expect(fieldName).not.toContain(".");
        expect(fieldName).toBe(fieldName.trim());
        expect(fieldName).not.toMatch(/\s{2}/);
      }),
    );
  });
});
