import type { AttestationTokenProvider, SetAttestationTokenPayload } from "./types.js";

/**
 * Solicita un token de Firebase App Check (App Attest / Play Integrity) al proveedor
 * inyectado por la app host. Nunca persiste el token en disco.
 */
export async function requestAttestationToken(
  provider?: AttestationTokenProvider,
): Promise<SetAttestationTokenPayload | null> {
  if (!provider) return null;

  try {
    const result = await provider();
    if (
      !result ||
      typeof result.token !== "string" ||
      result.token.trim().length === 0 ||
      typeof result.expiresAt !== "number" ||
      !Number.isFinite(result.expiresAt)
    ) {
      return null;
    }

    return {
      token: result.token.trim(),
      expiresAt: result.expiresAt,
    };
  } catch {
    return null;
  }
}
