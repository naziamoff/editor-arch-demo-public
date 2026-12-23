import type { FormFieldKind, FormFieldObject } from "./primitive";

/**
 * A field's name in the exported form, before it is told apart from the others. These names are the file's data,
 * not the editor's interface, so they stay in one language whatever the editor shows.
 */
const KIND_NAME: Readonly<Record<FormFieldKind, string>> = {
  text: "Text",
  checkbox: "Checkbox",
  radio: "Radio",
  dropdown: "Dropdown",
  date: "Date",
  signature: "Signature",
};

/** A radio group's name in the exported form, the field its buttons are the options of. */
export function radioGroupName(groupNumber: number): string {
  return `Group ${groupNumber}`;
}

/**
 * The name the author gave the field, or its kind and number ("Text 2"). A period would make the viewer read the
 * name as a path to a field nested under another, so it becomes a space.
 */
export function formFieldName(field: Pick<FormFieldObject, "fieldKind" | "ordinal" | "name">): string {
  const own = field.name.replaceAll(".", " ").replace(/\s+/g, " ").trim();

  return own === "" ? `${KIND_NAME[field.fieldKind]} ${field.ordinal}` : own;
}

/**
 * The names in the given order, each one unique: a name already taken gets the first free number after it
 * ("Name", "Name 2", "Name 3"…). A form with two fields of one name would make them one field, filled in together.
 */
export function uniqueFormFieldNames(nameList: readonly string[]): string[] {
  const takenSet = new Set<string>();

  return nameList.map((name) => takeUniqueName(name, takenSet));
}

/** `name`, or the first free "name 2", "name 3"… when `takenSet` has it; the name given is added to the set. */
export function takeUniqueName(name: string, takenSet: Set<string>): string {
  let unique = name;

  for (let suffix = 2; takenSet.has(unique); suffix += 1) unique = `${name} ${suffix}`;

  takenSet.add(unique);

  return unique;
}
