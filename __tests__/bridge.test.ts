import { describe, expect, it, vi } from "vitest";
import {
  buildDispatchCommandScript,
  CommandQueue,
  parseComponentEvent,
  serializeCommand,
} from "../src/engines/webview/bridge.js";
import type { ComponentCommand } from "../src/shared/types.js";

describe("WebView bridge protocol (V1)", () => {
  it("serializes commands and builds a safe postMessage injection script", () => {
    const cmd: ComponentCommand = { type: "open", payload: { flow: "tryOn" } };
    expect(serializeCommand(cmd)).toBe('{"type":"open","payload":{"flow":"tryOn"}}');

    const script = buildDispatchCommandScript(cmd);
    expect(script).toContain("window.postMessage");
    expect(script).toContain("tryOn");
    expect(script.endsWith("true;")).toBe(true);
  });

  it("parses valid V1 events and rejects malformed or unknown messages", () => {
    const ready = parseComponentEvent(
      JSON.stringify({
        type: "ready",
        payload: { contractVersion: "1.0.0", capabilities: ["camera"], flows: ["knowMySize"] },
      }),
    );
    expect(ready).toEqual({
      type: "ready",
      payload: { contractVersion: "1.0.0", capabilities: ["camera"], flows: ["knowMySize"] },
    });

    expect(parseComponentEvent("{invalid json")).toBeNull();
    expect(parseComponentEvent(JSON.stringify({ type: "unknownEvent", payload: {} }))).toBeNull();
    expect(parseComponentEvent(null)).toBeNull();
    expect(parseComponentEvent([])).toBeNull();
  });

  it("queues commands before ready and flushes them FIFO on ready", () => {
    const queue = new CommandQueue();
    const dispatch = vi.fn();

    const initCmd: ComponentCommand = {
      type: "init",
      payload: {
        storeId: "s1",
        appKey: "k1",
        environment: "staging",
        sku: "SKU-1",
        contractVersion: "1.0.0",
        sdkVersion: "0.1.0",
        capabilities: ["camera"],
      },
    };
    const openCmd: ComponentCommand = { type: "open", payload: { flow: "knowMySize" } };
    const setProductCmd: ComponentCommand = { type: "setProduct", payload: { sku: "SKU-2" } };

    // init dispatches immediately
    queue.enqueueOrDispatch(initCmd, dispatch);
    expect(dispatch).toHaveBeenCalledTimes(1);

    // open and setProduct wait until ready
    queue.enqueueOrDispatch(openCmd, dispatch);
    queue.enqueueOrDispatch(setProductCmd, dispatch);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(queue.pendingCount).toBe(2);

    // ready flushes FIFO
    queue.markReady(dispatch);
    expect(queue.pendingCount).toBe(0);
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(dispatch.mock.calls[1][0]).toEqual(openCmd);
    expect(dispatch.mock.calls[2][0]).toEqual(setProductCmd);
  });
});
