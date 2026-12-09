import { Share } from "react-native";
import type { SharePayload } from "./types.js";

/**
 * Ejecuta el share nativo usando el callback del host si existe, o `Share.share` de React Native.
 */
export async function handleNativeShare(
  payload: SharePayload,
  onShare?: (payload: SharePayload) => void,
): Promise<void> {
  if (!payload || typeof payload.url !== "string" || payload.url.trim().length === 0) {
    return;
  }

  if (onShare) {
    onShare(payload);
    return;
  }

  try {
    await Share.share({
      url: payload.url,
      message: payload.url,
    });
  } catch {
    // El usuario pudo cancelar el sheet nativo; no es un error fatal.
  }
}
