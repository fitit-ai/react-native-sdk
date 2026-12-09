import { describe, expect, it } from "vitest";
import {
  isContractVersionCompatible,
  isFatalFailClosedError,
  validateReadyPayload,
} from "../src/engines/webview/lifecycle.js";

describe("WebView fail-closed lifecycle", () => {
  it("validates contract major version compatibility", () => {
    expect(isContractVersionCompatible("1.0.0")).toBe(true);
    expect(isContractVersionCompatible("1.4.2")).toBe(true);
    expect(isContractVersionCompatible("2.0.0")).toBe(false);
    expect(isContractVersionCompatible("invalid")).toBe(false);
    expect(isContractVersionCompatible(undefined)).toBe(false);
  });

  it("validates ready payload and fails closed on incompatible version or empty capabilities", () => {
    expect(
      validateReadyPayload({
        contractVersion: "1.0.0",
        capabilities: ["camera", "knowMySize"],
        flows: ["knowMySize"],
      }),
    ).toEqual({ valid: true });

    const outdated = validateReadyPayload({
      contractVersion: "2.0.0",
      capabilities: ["camera"],
      flows: ["knowMySize"],
    });
    expect(outdated.valid).toBe(false);
    if (!outdated.valid) expect(outdated.code).toBe("sdkOutdated");

    const unsupported = validateReadyPayload({
      contractVersion: "1.0.0",
      capabilities: [],
      flows: [],
    });
    expect(unsupported.valid).toBe(false);
    if (!unsupported.valid) expect(unsupported.code).toBe("unsupportedWebView");
  });

  it("identifies fatal fail-closed error codes", () => {
    expect(isFatalFailClosedError("unsupportedWebView")).toBe(true);
    expect(isFatalFailClosedError("sdkOutdated")).toBe(true);
    expect(isFatalFailClosedError("network")).toBe(false);
    expect(isFatalFailClosedError("productNotFound")).toBe(false);
  });
});
