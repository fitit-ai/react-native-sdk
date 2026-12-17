import { describe, expect, it, vi } from "vitest";
import {
  buildDispatchCameraPermissionGrantedScript,
  buildDispatchCommandScript,
  buildDispatchDeviceOrientationScript,
  canDispatchAttestationToken,
  CommandQueue,
  isSameWidgetOrigin,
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

    const scopedScript = buildDispatchCommandScript(cmd, "https://app.fitit.ai");
    expect(scopedScript).toContain('"https://app.fitit.ai"');
  });

  it("builds safe device orientation and camera permission injection scripts", () => {
    const orientationScript = buildDispatchDeviceOrientationScript({ beta: 2.5, gamma: -1.25 });
    expect(orientationScript).toContain('new CustomEvent("fitit:deviceOrientation"');
    expect(orientationScript).toContain('"beta":2.5');
    expect(orientationScript).toContain('"gamma":-1.25');
    expect(orientationScript.endsWith("true;")).toBe(true);

    expect(buildDispatchDeviceOrientationScript({ beta: Number.NaN, gamma: 0 })).toBe("");
    expect(buildDispatchDeviceOrientationScript({ beta: 0, gamma: Number.POSITIVE_INFINITY })).toBe("");

    const permissionScript = buildDispatchCameraPermissionGrantedScript();
    expect(permissionScript).toContain('new CustomEvent("fitit:cameraPermissionGranted")');
    expect(permissionScript.endsWith("true;")).toBe(true);
  });

  it("blocks attestation token dispatch over HTTP or mismatched origins", () => {
    expect(
      canDispatchAttestationToken({
        entryUrl: "https://app.fitit.ai/app/v1/app.html",
        eventUrl: "https://app.fitit.ai/app/v1/app.html?sku=123",
      }),
    ).toEqual({ allowed: true, targetOrigin: "https://app.fitit.ai" });

    expect(
      canDispatchAttestationToken({
        entryUrl: "http://preview.example.com/app.html",
        eventUrl: "http://preview.example.com/app.html",
      }).allowed,
    ).toBe(false);

    expect(
      canDispatchAttestationToken({
        entryUrl: "https://app.fitit.ai/app/v1/app.html",
        eventUrl: "https://evil.example.com/phish",
      }).allowed,
    ).toBe(false);

    expect(
      canDispatchAttestationToken({
        entryUrl: "https://app.fitit.ai/app/v1/app.html",
        eventUrl: undefined,
      }).allowed,
    ).toBe(false);
  });

  it("verifies same widget origin before allowing privileged host actions", () => {
    expect(
      isSameWidgetOrigin("https://cdn.fitit.ai/staging/app.html", "https://cdn.fitit.ai/staging/app.html?a=1"),
    ).toBe(true);
    expect(isSameWidgetOrigin("http://localhost:3002/app.html", "http://localhost:3002/app.html")).toBe(true);
    expect(isSameWidgetOrigin("https://cdn.fitit.ai/staging/app.html", "https://evil.example.com/page")).toBe(false);
    expect(isSameWidgetOrigin("https://cdn.fitit.ai/staging/app.html", undefined)).toBe(false);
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

    const saveImage = parseComponentEvent(
      JSON.stringify({
        type: "saveImage",
        payload: { url: "https://cdn.fitit.ai/try-on.jpg", filename: "try-on.jpg" },
      }),
    );
    expect(saveImage).toEqual({
      type: "saveImage",
      payload: { url: "https://cdn.fitit.ai/try-on.jpg", filename: "try-on.jpg" },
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
