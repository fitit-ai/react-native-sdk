import { Platform } from "react-native";
import { resolveReportSdkErrorUrl } from "./config.js";
import { CONTRACT_VERSION, SDK_VERSION, type Environment, type ErrorCode } from "./types.js";

export interface ReportSdkErrorInput {
  storeId: string;
  appKey: string;
  environment?: Environment;
  code: ErrorCode;
  message: string;
  recoverable?: boolean;
  details?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}

/**
 * Reporta errores del SDK (ej. fail-closed por timeout de `ready` o WebView incompatible)
 * al callable `reportSdkError` sin PII. Best-effort: nunca lanza excepciones.
 */
export async function reportSdkError(input: ReportSdkErrorInput): Promise<boolean> {
  const {
    storeId,
    appKey,
    environment = "production",
    code,
    message,
    recoverable = false,
    details,
    fetchImpl = typeof fetch === "function" ? fetch : undefined,
  } = input;

  if (!fetchImpl || !storeId || !code || !message) {
    return false;
  }

  const endpoint = resolveReportSdkErrorUrl(environment);
  const body = {
    data: {
      storeId,
      appKey,
      code,
      message,
      recoverable,
      details,
      context: {
        channel: "app",
        contractVersion: CONTRACT_VERSION,
        sdkVersion: SDK_VERSION,
        environment,
        platform: Platform?.OS ?? "unknown",
        osVersion: Platform?.Version !== undefined ? String(Platform.Version) : undefined,
      },
    },
  };

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}
