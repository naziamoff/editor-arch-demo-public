import { afterEach, describe, expect, it, vi } from "vitest";
import { createEventsChannel } from "./create-events-channel";

const knownNameList = ["document.opened", "document.exported", "text.added"];

function createChannel(isDev = true) {
  return createEventsChannel({ knownNameList, isDev });
}

describe("createEventsChannel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hands the payload to the host's listener for that event", () => {
    const channel = createChannel();
    const listener = vi.fn();

    channel.events.on("text.added", listener);
    channel.emit("text.added", { pageIndex: 0, length: 5, lineCount: 1 });

    expect(listener).toHaveBeenCalledWith({ pageIndex: 0, length: 5, lineCount: 1 });
  });

  it("does not hand an event to a listener of another one", () => {
    const channel = createChannel();
    const listener = vi.fn();

    channel.events.on("document.opened", listener);
    channel.emit("document.exported", { pageCount: 1 });

    expect(listener).not.toHaveBeenCalled();
  });

  it("does not fail on an event nobody listens to", () => {
    expect(() => createChannel().emit("document.opened", { pageCount: 1 })).not.toThrow();
  });

  it("hands one event to every listener, even the same function subscribed twice", () => {
    const channel = createChannel();
    const first = vi.fn();
    const second = vi.fn();

    channel.events.on("document.opened", first);
    channel.events.on("document.opened", first);
    channel.events.on("document.opened", second);
    channel.emit("document.opened", { pageCount: 1 });

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledOnce();
  });

  it("stops handing events to a listener once it unsubscribed, keeping the others", () => {
    const channel = createChannel();
    const gone = vi.fn();
    const kept = vi.fn();
    const unsubscribe = channel.events.on("document.opened", gone);

    channel.events.on("document.opened", kept);
    unsubscribe();
    channel.emit("document.opened", { pageCount: 1 });

    expect(gone).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledOnce();
  });

  it("delivers the current event to every listener even if one unsubscribes another meanwhile", () => {
    const channel = createChannel();
    const second = vi.fn();
    let unsubscribeSecond = () => undefined as void;

    channel.events.on("document.opened", () => unsubscribeSecond());
    unsubscribeSecond = channel.events.on("document.opened", second);
    channel.emit("document.opened", { pageCount: 1 });
    channel.emit("document.opened", { pageCount: 2 });

    expect(second).toHaveBeenCalledOnce();
  });

  it("keeps the editor and the other listeners running when a listener throws", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const channel = createChannel();
    const kept = vi.fn();

    channel.events.on("document.opened", () => {
      throw new Error("network down");
    });
    channel.events.on("document.opened", kept);

    expect(() => channel.emit("document.opened", { pageCount: 1 })).not.toThrow();
    expect(kept).toHaveBeenCalledOnce();
    expect(logError).toHaveBeenCalledOnce();
  });

  it("delivers nothing once closed, to old listeners or new ones", () => {
    const channel = createChannel();
    const old = vi.fn();
    const late = vi.fn();

    channel.events.on("document.opened", old);
    channel.close();
    channel.events.on("document.opened", late);
    channel.emit("document.opened", { pageCount: 1 });

    expect(old).not.toHaveBeenCalled();
    expect(late).not.toHaveBeenCalled();
  });

  it("throws in development on an event that is not in the catalog", () => {
    expect(() => createChannel().emit("text.typo", {})).toThrow(/not in the catalog/);
  });

  it("logs and drops an event that is not in the catalog in production", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const channel = createChannel(false);
    const listener = vi.fn();

    (channel.events.on as (name: string, listener: () => void) => void)("text.typo", listener);
    channel.emit("text.typo", {});

    expect(listener).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledOnce();
  });
});
