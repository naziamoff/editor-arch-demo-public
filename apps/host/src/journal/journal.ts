import type { EditorError, EditorErrorReport } from "@editor/sdk/editor";
import { renderTree } from "./object-tree";
import { sentryEventOfFailure, sentryEventOfReport, type SentryEventPreview } from "./sentry-event";

/** What a journal entry is: an analytics event, a would-be Sentry event, or something the host did. */
export type JournalKind = "analytics" | "sentry" | "host";

type JournalFilter = JournalKind | "all";

const KIND_LABEL: Record<JournalKind, string> = {
  analytics: "Аналітика",
  sentry: "Sentry",
  host: "Хост",
};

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

function section(title: string, ...content: HTMLElement[]): HTMLElement {
  const block = element("div", "card__section");

  block.append(element("div", "card__label", title), ...content);

  return block;
}

function exceptionList(event: SentryEventPreview): HTMLElement {
  const list = element("ol", "card__chain");

  event.exception.values.forEach(({ type, value, mechanism, data }) => {
    const item = element("li", `card__frame card__frame--${mechanism}`);

    item.append(element("code", "card__frame-type", type));

    // A link of ours is its code and facts; a foreign one has only its own words.
    if (mechanism === "foreign") {
      item.append(element("span", "card__frame-value", value));
    } else if (data !== undefined && Object.keys(data).length > 0) {
      item.append(renderTree(data, { openDepth: 0 }));
    }

    list.append(item);
  });

  return list;
}

function breadcrumbList(event: SentryEventPreview): HTMLElement {
  const list = element("ol", "card__crumbs");

  event.breadcrumbs.forEach(({ message, level, data }) => {
    const item = element("li", `card__crumb card__crumb--${level}`);
    const { msSinceMount, ...facts } = data;

    item.append(element("code", "", message));

    if (typeof msSinceMount === "number") {
      item.append(element("span", "card__crumb-time", `+${Math.round(msSinceMount)} мс`));
    }

    if (Object.keys(facts).length > 0) {
      item.append(renderTree(facts, { openDepth: 0 }));
    }

    list.append(item);
  });

  return list;
}

function tagList(tags: Record<string, string>): HTMLElement {
  const list = element("div", "card__tags");

  Object.entries(tags).forEach(([key, value]) => {
    const tag = element("span", "card__tag");

    tag.append(element("span", "card__tag-key", key), element("span", "card__tag-value", value));
    list.append(tag);
  });

  return list;
}

/**
 * The host's journal: one card per entry, colored by kind, newest on top, with chips above it that show one kind
 * at a time. Payloads are trees to open, not JSON in a line.
 */
export function createJournal(list: HTMLOListElement, filterBar: HTMLElement, clearButton: HTMLButtonElement) {
  const countByKind: Record<JournalKind, number> = { analytics: 0, sentry: 0, host: 0 };
  const chipList = Array.from(filterBar.querySelectorAll<HTMLButtonElement>("[data-filter]"));

  function setFilter(filter: JournalFilter): void {
    list.dataset.filter = filter;
    chipList.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.filter === filter)));
  }

  function updateCounts(): void {
    chipList.forEach((chip) => {
      const filter = chip.dataset.filter as JournalFilter;
      const count = filter === "all" ? list.childElementCount : countByKind[filter];
      const counter = chip.querySelector(".host__chip-count");

      if (counter !== null) {
        counter.textContent = String(count);
      }
    });
  }

  chipList.forEach((chip) => chip.addEventListener("click", () => setFilter(chip.dataset.filter as JournalFilter)));
  clearButton.addEventListener("click", () => {
    list.replaceChildren();
    (Object.keys(countByKind) as JournalKind[]).forEach((kind) => (countByKind[kind] = 0));
    updateCounts();
  });
  setFilter("all");

  function add(kind: JournalKind, title: string, options: { badge?: string; body?: HTMLElement[] } = {}): void {
    const card = element("li", `card card--${kind}`);
    const header = element("div", "card__header");

    card.dataset.kind = kind;
    header.append(
      element("span", "card__badge", options.badge ?? KIND_LABEL[kind]),
      element("span", "card__title", title),
      element("time", "card__time", new Date().toLocaleTimeString("uk-UA", { hour12: false })),
    );
    card.append(header, ...(options.body ?? []));
    list.prepend(card);
    countByKind[kind] += 1;
    updateCounts();
  }

  function sentry(event: SentryEventPreview, raw: { label: string; value: unknown }): void {
    const body = [
      element("p", "card__message", event.title),
      tagList(event.tags),
      section("Ланцюжок причин", exceptionList(event)),
    ];

    if (Object.keys(event.contexts.editor).length > 0) {
      body.push(section("Факти", renderTree(event.contexts.editor, { openDepth: 1 })));
    }

    if (event.breadcrumbs.length > 0) {
      body.push(section("До збою", breadcrumbList(event)));
    }

    body.push(
      section(
        "Сира подія",
        renderTree(event, { key: "event", openDepth: 0 }),
        renderTree(raw.value, { key: raw.label, openDepth: 0 }),
      ),
    );
    add("sentry", `${event.tags.operation} → ${event.tags.code}`, { badge: `Sentry · ${event.level}`, body });
  }

  return {
    /** Something the host did, with an optional payload to open. */
    host(message: string, data?: unknown): void {
      add("host", message, { body: data === undefined ? [] : [renderTree(data, { key: "дані", openDepth: 0 })] });
    },

    /** An event as the host sends it to its analytics, under its own name. */
    analytics(name: string, props: Record<string, unknown>): void {
      add("analytics", name, { body: Object.keys(props).length === 0 ? [] : [renderTree(props, { openDepth: 1 })] });
    },

    /** A report from `onError`, shown as the event the host would send to Sentry. */
    report(report: EditorErrorReport): void {
      sentry(sentryEventOfReport(report), { label: "report", value: report });
    },

    /** The EditorError a call the host made itself rejected with, also bound for Sentry. */
    failure(operation: string, failure: EditorError): void {
      sentry(sentryEventOfFailure(operation, failure), { label: "failure", value: failure });
    },
  };
}
