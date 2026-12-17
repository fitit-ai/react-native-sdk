import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLinkingOpenSettings, mockPermissionsCheck, mockPermissionsRequest } = vi.hoisted(() => ({
  mockLinkingOpenSettings: vi.fn(),
  mockPermissionsCheck: vi.fn(),
  mockPermissionsRequest: vi.fn(),
}));

vi.mock("react-native", () => ({
  Platform: { OS: "android", Version: 28 },
  Share: { share: vi.fn().mockResolvedValue({ action: "sharedAction" }) },
  Linking: { openSettings: mockLinkingOpenSettings },
  PermissionsAndroid: {
    PERMISSIONS: { CAMERA: "android.permission.CAMERA" },
    RESULTS: {
      GRANTED: "granted",
      DENIED: "denied",
      NEVER_ASK_AGAIN: "never_ask_again",
    },
    check: mockPermissionsCheck,
    request: mockPermissionsRequest,
  },
}));

import { requestAttestationToken } from "../src/shared/attestation.js";
import {
  DEFAULT_APP_URLS,
  resolveHostCapabilities,
  resolveReportSdkErrorUrl,
  resolveWidgetUrl,
} from "../src/shared/config.js";
import {
  checkAndroidCameraPermission,
  ensureAndroidCameraPermission,
  openDeviceSettings,
} from "../src/shared/permissions.js";
import { handleNativeShare } from "../src/shared/share.js";
import { reportSdkError } from "../src/shared/telemetry.js";

describe("shared SDK utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it("resolves environment URLs and custom overrides", () => {
    expect(resolveWidgetUrl("production")).toBe("https://cdn.fitit.ai/prod/latest/app.html");
    expect(resolveWidgetUrl("staging")).toBe("https://cdn.fitit.ai/staging/app.html");
    expect(resolveWidgetUrl("production")).toBe(DEFAULT_APP_URLS.production);
    expect(resolveWidgetUrl("staging")).toBe(DEFAULT_APP_URLS.staging);
    expect(resolveWidgetUrl("staging", "https://localhost:3002/app.html")).toBe("https://localhost:3002/app.html");
    expect(resolveReportSdkErrorUrl("staging")).toContain("fitit-staging");
    expect(resolveReportSdkErrorUrl("production")).toContain("fitit-a5bde");
  });

  it("announces attestation capability only when provider is supplied", () => {
    expect(resolveHostCapabilities({ hasAttestationProvider: false })).not.toContain("attestation");
    expect(resolveHostCapabilities({ hasAttestationProvider: true })).toContain("attestation");
  });

  it("requests attestation tokens safely without throwing", async () => {
    expect(await requestAttestationToken(undefined)).toBeNull();
    expect(
      await requestAttestationToken(async () => ({ token: "  appcheck-tok  ", expiresAt: 1799999999000 })),
    ).toEqual({ token: "appcheck-tok", expiresAt: 1799999999000 });
    expect(
      await requestAttestationToken(async () => {
        throw new Error("Play Integrity unavailable");
      }),
    ).toBeNull();
  });

  it("delegates share to host callback when provided", async () => {
    const onShare = vi.fn();
    await handleNativeShare({ url: "https://fitit.ai/tryon/123" }, onShare);
    expect(onShare).toHaveBeenCalledWith({ url: "https://fitit.ai/tryon/123" });
  });

  it("posts structured non-PII payload to reportSdkError", async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;
    const ok = await reportSdkError({
      storeId: "store-example",
      appKey: "ak_staging_example",
      environment: "staging",
      code: "unsupportedWebView",
      message: "Timeout waiting for ready",
      recoverable: false,
      fetchImpl: mockFetch,
    });

    expect(ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = (mockFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toContain("reportSdkError");
    const parsed = JSON.parse(init.body);
    expect(parsed.data.storeId).toBe("store-example");
    expect(parsed.data.code).toBe("unsupportedWebView");
    expect(parsed.data.context.channel).toBe("app");
    expect(parsed.data.context.platform).toBe("android");
    expect(parsed.data.context.osVersion).toBe("28");
  });

  it("checks and requests Android camera permissions distinguishing denied vs blocked", async () => {
    mockPermissionsCheck.mockResolvedValueOnce(true);
    expect(await checkAndroidCameraPermission()).toBe(true);

    mockPermissionsCheck.mockResolvedValueOnce(true);
    expect(await ensureAndroidCameraPermission()).toBe("granted");
    expect(mockPermissionsRequest).not.toHaveBeenCalled();

    mockPermissionsCheck.mockResolvedValueOnce(false);
    mockPermissionsRequest.mockResolvedValueOnce("granted");
    expect(await ensureAndroidCameraPermission()).toBe("granted");

    mockPermissionsCheck.mockResolvedValueOnce(false);
    mockPermissionsRequest.mockResolvedValueOnce("denied");
    expect(await ensureAndroidCameraPermission()).toBe("denied");

    mockPermissionsCheck.mockResolvedValueOnce(false);
    mockPermissionsRequest.mockResolvedValueOnce("never_ask_again");
    expect(await ensureAndroidCameraPermission()).toBe("blocked");

    mockPermissionsCheck.mockRejectedValueOnce(new Error("check failed"));
    expect(await ensureAndroidCameraPermission()).toBe("denied");
  });

  it("opens native device settings safely without throwing", async () => {
    mockLinkingOpenSettings.mockResolvedValueOnce(undefined);
    expect(await openDeviceSettings()).toBe(true);
    expect(mockLinkingOpenSettings).toHaveBeenCalledTimes(1);

    mockLinkingOpenSettings.mockRejectedValueOnce(new Error("cannot open settings"));
    expect(await openDeviceSettings()).toBe(false);
  });
});
