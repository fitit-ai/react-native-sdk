import type { StyleProp, ViewStyle } from "react-native";

export type OpenEnum<T extends string> = T | (string & {});

export const CONTRACT_VERSION = "1.0.0" as const;
export const CONTRACT_MAJOR = 1 as const;
export const SDK_VERSION = "0.1.0" as const;

export const ENVIRONMENTS = ["production", "staging"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export const PLATFORMS = ["ios", "android", "web"] as const;
export type KnownPlatform = (typeof PLATFORMS)[number];
export type Platform = OpenEnum<KnownPlatform>;

export const IMPLEMENTATIONS = ["webview", "native"] as const;
export type KnownImplementation = (typeof IMPLEMENTATIONS)[number];
export type FititEngine = KnownImplementation;

export const FLOWS = ["knowMySize", "sizeTable", "login", "closet", "addProduct", "tryOn"] as const;
export type KnownFlow = (typeof FLOWS)[number];
export type Flow = OpenEnum<KnownFlow>;

export const CAPABILITIES = [
  "camera",
  "gallery",
  "attestation",
  "nativeShare",
  "knowMySize",
  "sizeTable",
  "closet",
  "tryOn",
  "pinLogin",
  "anonymousSession",
] as const;
export type KnownCapability = (typeof CAPABILITIES)[number];
export type Capability = OpenEnum<KnownCapability>;

export const ERROR_CODES = [
  "flowNotAvailable",
  "permissionDenied",
  "noCredits",
  "sdkOutdated",
  "network",
  "attestationFailed",
  "unsupportedWebView",
  "productNotFound",
  "unknown",
] as const;
export type KnownErrorCode = (typeof ERROR_CODES)[number];
export type ErrorCode = OpenEnum<KnownErrorCode>;

export const RECOMMENDATION_STATUSES = [
  "recommended",
  "noSize",
  "noCompatibleProduct",
  "incompatible",
  "needsConfirmation",
  "notFound",
  "disabled",
] as const;
export type KnownRecommendationStatus = (typeof RECOMMENDATION_STATUSES)[number];
export type RecommendationStatus = OpenEnum<KnownRecommendationStatus>;

export const LOGIN_STATUSES = ["anonymous", "pin"] as const;
export type KnownLoginStatus = (typeof LOGIN_STATUSES)[number];
export type LoginStatus = OpenEnum<KnownLoginStatus>;

export const PERMISSIONS = ["camera", "photos"] as const;
export type KnownPermission = (typeof PERMISSIONS)[number];
export type Permission = OpenEnum<KnownPermission>;

export const PERMISSION_STATUSES = ["prompt", "denied", "restricted", "blocked"] as const;
export type KnownPermissionStatus = (typeof PERMISSION_STATUSES)[number];
export type PermissionStatus = OpenEnum<KnownPermissionStatus>;

export const LANGUAGES = ["es", "en", "es-AR", "es-CL", "es-CO", "es-ES", "es-MX", "es-PA", "es-PE"] as const;
export type KnownLanguage = (typeof LANGUAGES)[number];
export type Language = OpenEnum<KnownLanguage>;

export interface FititTheme {
  primaryColor?: string;
  borderRadius?: number;
  fontFamily?: string;
  [key: string]: unknown;
}

// --- Commands (Host -> Widget) ---

export interface InitPayload {
  storeId: string;
  appKey: string;
  environment: Environment;
  sku: string;
  language?: Language;
  theme?: FititTheme;
  contractVersion: string;
  sdkVersion: string;
  capabilities: Capability[];
}

export interface OpenPayload {
  flow: Flow;
}

export interface SetProductPayload {
  sku: string;
}

export interface SetAttestationTokenPayload {
  token: string;
  expiresAt: number;
}

export type ComponentCommand =
  | { type: "init"; payload: InitPayload }
  | { type: "open"; payload: OpenPayload }
  | { type: "close"; payload: Record<string, unknown> }
  | { type: "setProduct"; payload: SetProductPayload }
  | { type: "logout"; payload: Record<string, unknown> }
  | { type: "setAttestationToken"; payload: SetAttestationTokenPayload };

export type ComponentCommandType = ComponentCommand["type"];

// --- Events (Widget -> Host) ---

export interface ReadyPayload {
  contractVersion: string;
  capabilities: Capability[];
  flows: Flow[];
}

export interface SizeRecommendedPayload {
  sku: string;
  size: string | null;
  status: RecommendationStatus;
}

export interface LoginChangedPayload {
  status: LoginStatus;
}

export interface ProductAddedPayload {
  productId: string;
}

export interface TryOnCreatedPayload {
  tryOnId: string;
}

export interface PermissionRequiredPayload {
  permission: Permission;
  status: PermissionStatus;
}

export interface SharePayload {
  url: string;
}

export interface SaveImagePayload {
  url: string;
  filename?: string;
}

export interface ErrorPayload {
  code: ErrorCode;
  message: string;
}

export interface AnalyticsPayload {
  name: string;
  params: Record<string, unknown>;
}

export type ComponentEvent =
  | { type: "ready"; payload: ReadyPayload }
  | { type: "sizeRecommended"; payload: SizeRecommendedPayload }
  | { type: "loginChanged"; payload: LoginChangedPayload }
  | { type: "productAdded"; payload: ProductAddedPayload }
  | { type: "tryOnCreated"; payload: TryOnCreatedPayload }
  | { type: "permissionRequired"; payload: PermissionRequiredPayload }
  | { type: "attestationRequired"; payload: Record<string, unknown> }
  | { type: "close"; payload: Record<string, unknown> }
  | { type: "share"; payload: SharePayload }
  | { type: "saveImage"; payload: SaveImagePayload }
  | { type: "error"; payload: ErrorPayload }
  | { type: "analytics"; payload: AnalyticsPayload };

export type ComponentEventType = ComponentEvent["type"];

// --- Public FititWidget API surface (implementation-agnostic) ---

export interface FititWidgetRef {
  open(flow: Flow): void;
  close(): void;
  setProduct(sku: string): void;
  logout(): void;
}

export type AttestationTokenProvider = () => Promise<SetAttestationTokenPayload | null>;

export interface DeviceOrientationReading {
  /** Front-to-back tilt in degrees (0° = parallel to floor, matching DeviceOrientationEvent.beta). */
  beta: number;
  /** Left-to-right tilt in degrees (0° = parallel to floor, matching DeviceOrientationEvent.gamma). */
  gamma: number;
}

/**
 * Optional subscription to native device orientation readings (beta/gamma in degrees).
 * Used on platforms where WebView cannot access DeviceOrientationEvent (e.g. iOS WKWebView).
 * Returns an unsubscribe function.
 */
export type DeviceOrientationSubscriber = (onReading: (reading: DeviceOrientationReading) => void) => () => void;

export interface FititWidgetCallbacks {
  onReady?: (payload: ReadyPayload) => void;
  onSizeRecommended?: (payload: SizeRecommendedPayload) => void;
  onLoginChanged?: (payload: LoginChangedPayload) => void;
  onProductAdded?: (payload: ProductAddedPayload) => void;
  onTryOnCreated?: (payload: TryOnCreatedPayload) => void;
  onPermissionRequired?: (payload: PermissionRequiredPayload) => void;
  onShare?: (payload: SharePayload) => void;
  onSaveImage?: (payload: SaveImagePayload) => void | Promise<void>;
  onAnalyticsEvent?: (payload: AnalyticsPayload) => void;
  onError?: (payload: ErrorPayload) => void;
  onClose?: () => void;
}

export interface FititWidgetProps extends FititWidgetCallbacks {
  storeId: string;
  appKey: string;
  environment?: Environment;
  sku: string;
  language?: Language;
  theme?: FititTheme;
  /** Engine selection; defaults to "webview". Future "native" engine plugs into the same API. */
  engine?: FititEngine;
  /** Optional custom widget entry URL (useful for staging previews or local development). */
  widgetUrl?: string;
  /** Optional provider for Firebase App Check (App Attest / Play Integrity) tokens. */
  getAttestationToken?: AttestationTokenProvider;
  /** Optional native device orientation stream (beta/gamma in degrees) for camera leveling. */
  subscribeDeviceOrientation?: DeviceOrientationSubscriber;
  /** Timeout in ms to wait for `ready` before failing closed. Defaults to 10000 ms. */
  readyTimeoutMs?: number;
  /** Optional custom container style. */
  style?: StyleProp<ViewStyle>;
  /** Optional testID forwarded to the root view. */
  testID?: string;
}
