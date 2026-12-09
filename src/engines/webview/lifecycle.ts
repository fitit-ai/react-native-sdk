import { CONTRACT_MAJOR, type ErrorCode, type ReadyPayload } from "../../shared/types.js";

export type EngineLifecycleState = "loading" | "ready" | "failedClosed";

/**
 * Verifica compatibilidad de versión mayor del contrato (`1.x.y`).
 */
export function isContractVersionCompatible(version: unknown): boolean {
  if (typeof version !== "string") return false;
  const match = /^(\d+)\.\d+\.\d+/.exec(version.trim());
  if (!match) return false;
  return Number(match[1]) === CONTRACT_MAJOR;
}

/**
 * Valida que el evento `ready` del WebView cumpla el contrato mínimo para habilitar Fitit.
 */
export function validateReadyPayload(
  payload: ReadyPayload,
): { valid: true } | { valid: false; code: ErrorCode; message: string } {
  if (!isContractVersionCompatible(payload.contractVersion)) {
    return {
      valid: false,
      code: "sdkOutdated",
      message: `Incompatible contract version: ${String(payload.contractVersion)}`,
    };
  }

  if (!Array.isArray(payload.capabilities) || payload.capabilities.length === 0) {
    return {
      valid: false,
      code: "unsupportedWebView",
      message: "WebView reported no supported capabilities",
    };
  }

  return { valid: true };
}

/**
 * Determina si un código de error del WebView obliga a fallar cerrado (ocultar Fitit).
 */
export function isFatalFailClosedError(code: ErrorCode): boolean {
  return code === "unsupportedWebView" || code === "sdkOutdated";
}
