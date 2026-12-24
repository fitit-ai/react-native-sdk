import type { Capability, Environment } from "./types.js";

export const DEFAULT_APP_URLS: Record<Environment, string> = {
  production: "https://cdn.fitit.ai/prod/latest/app.html",
  staging: "https://cdn.fitit.ai/staging/app.html",
};

export const DEFAULT_SELLER_TOOLS_URLS: Record<Environment, string> = {
  production: "https://seller.fitit.ai",
  staging: "https://staging.seller.fitit.ai",
};

export const DEFAULT_REPORT_ERROR_URLS: Record<Environment, string> = {
  production: "https://us-central1-fitit-a5bde.cloudfunctions.net/reportSdkError",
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

export function resolveSellerToolsUrl(environment: Environment = "production", customUrl?: string): string {
  if (customUrl && customUrl.trim().length > 0) {
    return customUrl.trim();
  }
  return DEFAULT_SELLER_TOOLS_URLS[environment] ?? DEFAULT_SELLER_TOOLS_URLS.production;
}

export interface SellerToolsUrlParams {
  environment?: Environment;
  customUrl?: string;
  storeId: string;
  productType: string;
  sizes: string[];
  sellerId?: string;
  fit?: string;
  sku?: string;
  url?: string;
  target?: "table" | "product";
}

/**
 * Construye la URL de `/measure` para `fitit-seller-tools` con los parametros de sesion.
 */
export function buildSellerToolsMeasureUrl(params: SellerToolsUrlParams): string {
  const base = resolveSellerToolsUrl(params.environment, params.customUrl);
  const url = new URL("/measure", base);
  url.searchParams.set("storeId", params.storeId);
  url.searchParams.set("productType", params.productType);
  url.searchParams.set("sizes", JSON.stringify(params.sizes));
  if (params.sellerId) url.searchParams.set("sellerId", params.sellerId);
  if (params.fit) url.searchParams.set("fit", params.fit);
  if (params.sku) url.searchParams.set("sku", params.sku);
  if (params.url) url.searchParams.set("url", params.url);
  if (params.target) url.searchParams.set("target", params.target);
  return url.toString();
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
