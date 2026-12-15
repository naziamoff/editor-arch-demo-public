/**
 * Shows any value the way the devtools console does: primitives inline and colored by type, objects and arrays as
 * folds that open on a click, an Error with its message, stack and cause. Built from <details>, so it needs no
 * script to open and close, and from textContent only, so whatever a value holds is never read as markup.
 */

const PREVIEW_KEY_LIMIT = 3;

function element<TTag extends keyof HTMLElementTagNameMap>(
  tag: TTag,
  className: string,
  text?: string,
): HTMLElementTagNameMap[TTag] {
  const node = document.createElement(tag);

  node.className = className;

  if (text !== undefined) {
    node.textContent = text;
  }

  return node;
}

function primitive(value: unknown): HTMLElement {
  if (value === null || value === undefined) {
    return element("span", "tree__value tree__value--nil", String(value));
  }

  switch (typeof value) {
    case "string":
      return element("span", "tree__value tree__value--string", JSON.stringify(value));
    case "number":
    case "bigint":
      return element("span", "tree__value tree__value--number", String(value));
    case "boolean":
      return element("span", "tree__value tree__value--boolean", String(value));
    case "function":
      return element("span", "tree__value tree__value--nil", `ƒ ${(value as { name: string }).name || "anonymous"}()`);
    default:
      return element("span", "tree__value", String(value));
  }
}

function isFoldable(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function entriesOf(value: object): [string, unknown][] {
  if (value instanceof Error) {
    // A stack and a cause are not enumerable: list them by hand, cause last so the chain reads top to bottom.
    const own = Object.entries(value).filter(([key]) => key !== "cause");

    return [
      ["message", value.message],
      ...own,
      ...(value.stack === undefined ? [] : ([["stack", value.stack]] as [string, unknown][])),
      ...(value.cause === undefined ? [] : ([["cause", value.cause]] as [string, unknown][])),
    ];
  }

  return Object.entries(value);
}

function previewOf(value: object): string {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }

  if (Array.isArray(value)) {
    return `Array(${value.length})`;
  }

  const keyList = Object.keys(value);
  const shown = keyList.slice(0, PREVIEW_KEY_LIMIT).join(", ");

  return keyList.length === 0 ? "{}" : `{ ${shown}${keyList.length > PREVIEW_KEY_LIMIT ? ", …" : ""} }`;
}

function keyLabel(key: string | undefined): HTMLElement[] {
  return key === undefined ? [] : [element("span", "tree__key", key), element("span", "tree__colon", ":")];
}

function node(
  value: unknown,
  key: string | undefined,
  depth: number,
  openDepth: number,
  ancestorList: readonly object[],
): HTMLElement {
  if (!isFoldable(value)) {
    const row = element("div", "tree__row");

    // A stack reads better as lines than as one escaped string.
    if (key === "stack" && typeof value === "string") {
      const fold = element("details", "tree__fold");
      const summary = element("summary", "tree__summary");

      summary.append(...keyLabel(key), element("span", "tree__preview", value.split("\n")[0] ?? ""));
      fold.append(summary, element("pre", "tree__stack", value));

      return fold;
    }

    row.append(...keyLabel(key), primitive(value));

    return row;
  }

  if (ancestorList.includes(value)) {
    const row = element("div", "tree__row");

    row.append(...keyLabel(key), element("span", "tree__value tree__value--nil", "[циклічне посилання]"));

    return row;
  }

  const fold = element("details", value instanceof Error ? "tree__fold tree__fold--error" : "tree__fold");
  const summary = element("summary", "tree__summary");
  const children = element("div", "tree__children");
  const entryList = entriesOf(value);
  const childAncestorList = [...ancestorList, value];

  fold.open = depth < openDepth;
  summary.append(...keyLabel(key), element("span", "tree__preview", previewOf(value)));

  // Children are built on the first open: a report holds a few errors with long stacks, most never looked at.
  const fill = () => {
    if (children.childElementCount > 0 || entryList.length === 0) {
      return;
    }

    children.append(...entryList.map(([childKey, child]) => node(child, childKey, depth + 1, openDepth, childAncestorList)));
  };

  if (fold.open) {
    fill();
  }

  fold.addEventListener("toggle", fill);
  fold.append(summary, children);

  return fold;
}

/** A tree for `value`, its first `openDepth` levels open. */
export function renderTree(value: unknown, options: { key?: string; openDepth?: number } = {}): HTMLElement {
  const root = element("div", "tree");

  const openDepth = options.openDepth ?? 1;

  // An open object with no name of its own: its fields are the tree, without a fold around them.
  if (options.key === undefined && openDepth > 0 && isFoldable(value) && !(value instanceof Error)) {
    root.append(...entriesOf(value).map(([key, child]) => node(child, key, 1, openDepth, [value])));

    return root;
  }

  root.append(node(value, options.key, 0, openDepth, []));

  return root;
}
