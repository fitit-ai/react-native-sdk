import { Linking, PermissionsAndroid, Platform } from "react-native";

export type NativeCameraPermissionStatus = "granted" | "denied" | "blocked";

/**
 * Verifica si el permiso de cámara ya está concedido en Android.
 * En otras plataformas devuelve `true` porque el prompt lo gestiona el sistema/WebView.
 */
export async function checkAndroidCameraPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  try {
    return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
  } catch {
    return false;
  }
}

/**
 * Solicita el permiso nativo de cámara en Android y distingue entre denegado temporalmente
 * (`denied`) y bloqueado permanentemente (`blocked` / `never_ask_again`).
 */
export async function ensureAndroidCameraPermission(): Promise<NativeCameraPermissionStatus> {
  if (Platform.OS !== "android") return "granted";
  try {
    const alreadyGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (alreadyGranted) return "granted";
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    if (result === PermissionsAndroid.RESULTS.GRANTED) return "granted";
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return "blocked";
    return "denied";
  } catch {
    return "denied";
  }
}

/**
 * Abre la pantalla de configuración nativa de la app en iOS y Android
 * para que el usuario pueda habilitar permisos denegados sin quedar en un loop.
 */
export async function openDeviceSettings(): Promise<boolean> {
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}
