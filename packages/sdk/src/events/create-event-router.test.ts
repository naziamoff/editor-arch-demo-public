import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditorEvents } from "../contract/editor";
import { createEventRouter } from "./create-event-router";

const knownNameList = ["document.opened", "document.exported", "text.added"];

function createRouter(events: EditorEvents | undefined, isDev = true) {
  return createEventRouter(events, { knownNameList, isDev });
}

describe("createEventRouter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hands the payload to the host's handler for that event", () => {
    const handle = vi.fn();

    createRouter({ "text.added": handle })("text.added", { pageIndex: 0, length: 5, lineCount: 1 });

    expect(handle).toHaveBeenCalledWith({ pageIndex: 0, length: 5, lineCount: 1 });
  });

  it("does not send an event the host has no handler for", () => {
    const handle = vi.fn();

    createRouter({ "document.opened": handle })("document.exported", { pageCount: 1 });

    expect(handle).not.toHaveBeenCalled();
  });

  it("sends nothing and does not fail when the host passed no events", () => {
    expect(() => createRouter(undefined)("document.opened", { pageCount: 1 })).not.toThrow();
  });

  it("keeps the editor running when the host's handler throws", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const emit = createRouter({
      "document.opened": () => {
        throw new Error("network down");
      },
    });

    expect(() => emit("document.opened", { pageCount: 1 })).not.toThrow();
    expect(logError).toHaveBeenCalledOnce();
  });

  it("throws in development on an event that is not in the catalog", () => {
    expect(() => createRouter(undefined)("text.typo", {})).toThrow(/not in the catalog/);
  });

  it("logs and drops an event that is not in the catalog in production", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const handle = vi.fn();

    createRouter({ "text.typo": handle } as EditorEvents, false)("text.typo", {});

    expect(handle).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledOnce();
  });
});
