import type { Capability, Environment } from "./types.js";

export const DEFAULT_APP_URLS: Record<Environment, string> = {
  production: "https://app.fitit.ai/app/v1/app.html",
  staging: "https://staging-app.fitit.ai/app/v1/app.html",
};

export const DEFAULT_REPORT_ERROR_URLS: Record<Environment, string> = {
  production: "https://us-central1-fitit-production.cloudfunctions.net/reportSdkError",
  staging: "https://us-central1-fitit-staging.cloudfunctions.net/reportSdkError",
};

export const DEFAULT_READY_TIMEOUT_MS = 10_000;

export const DEFAULT_HOST_CAPABILITIES: readonly Capability[] = [
  "camera",
  "gallery",
  "nativeShare",
  "knowMySize",
  "sizeTable",
  "closet",
  "tryOn",
  "pinLogin",
  "anonymousSession",
];

/**
 * Resuelve la URL de entrada del canal app según entorno (con override opcional para dev/preview).
 */
export function resolveWidgetUrl(environment: Environment = "production", customUrl?: string): string {
  if (customUrl && customUrl.trim().length > 0) {
    return customUrl.trim();
  }
  return DEFAULT_APP_URLS[environment] ?? DEFAULT_APP_URLS.production;
}

export function resolveReportSdkErrorUrl(environment: Environment = "production"): string {
  return DEFAULT_REPORT_ERROR_URLS[environment] ?? DEFAULT_REPORT_ERROR_URLS.production;
}

/**
 * Construye las capacidades anunciadas por el host nativo durante el handshake `init`.
 */
export function resolveHostCapabilities(options: { hasAttestationProvider: boolean }): Capability[] {
  const caps: Capability[] = [...DEFAULT_HOST_CAPABILITIES];
  if (options.hasAttestationProvider) {
    caps.push("attestation");
  }
  return caps;
}
