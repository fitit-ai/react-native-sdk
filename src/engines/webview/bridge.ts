import type {
  ComponentCommand,
  ComponentEvent,
  ComponentEventType,
  DeviceOrientationReading,
} from "../../shared/types.js";

const VALID_EVENT_TYPES = new Set<ComponentEventType>([
  "ready",
  "sizeRecommended",
  "loginChanged",
  "productAdded",
  "tryOnCreated",
  "permissionRequired",
  "attestationRequired",
  "close",
  "share",
  "saveImage",
  "error",
  "analytics",
]);

/**
 * Serializa un comando V1 del contrato para enviarlo al WebView.
 */
export function serializeCommand(command: ComponentCommand): string {
  return JSON.stringify(command);
}

/**
 * Extrae el origin (`scheme://host[:port]`) de una URL válida.
 */
export function extractOrigin(url: unknown): string | null {
  if (typeof url !== "string" || url.trim().length === 0) return null;
  try {
    const parsed = new URL(url);
    if (!parsed.origin || parsed.origin === "null") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Verifica que la URL use HTTPS para poder enviar tokens de attestation de forma segura.
 */
export function isSecureAttestationOrigin(url: unknown): boolean {
  if (typeof url !== "string" || url.trim().length === 0) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Verifica que el documento emisor pertenezca al mismo origin que la URL configurada del widget.
 */
export function isSameWidgetOrigin(entryUrl: string, eventUrl?: string): boolean {
  const expectedOrigin = extractOrigin(entryUrl);
  if (!expectedOrigin) return false;
  const senderOrigin = extractOrigin(eventUrl);
  return Boolean(senderOrigin && senderOrigin === expectedOrigin);
}

/**
 * Valida que el documento que solicita attestation corresponda al mismo origin HTTPS
 * configurado para el widget, evitando fugas de tokens sobre HTTP o hacia otros orígenes.
 */
export function canDispatchAttestationToken(params: {
  entryUrl: string;
  eventUrl?: string;
}): { allowed: true; targetOrigin: string } | { allowed: false; reason: string } {
  const expectedOrigin = extractOrigin(params.entryUrl);
  if (!expectedOrigin || !isSecureAttestationOrigin(params.entryUrl)) {
    return { allowed: false, reason: "Attestation requires an HTTPS widget entry URL" };
  }

  const senderOrigin = extractOrigin(params.eventUrl);
  if (!senderOrigin || senderOrigin !== expectedOrigin) {
    return { allowed: false, reason: "Attestation request origin does not match widget origin" };
  }

  return { allowed: true, targetOrigin: expectedOrigin };
}

/**
 * Genera el snippet JS seguro para despachar un `MessageEvent` dentro del WebView
 * (compatible con WKWebView en iOS y WebView en Android 9+).
 */
export function buildDispatchCommandScript(command: ComponentCommand, targetOrigin = "*"): string {
  const serialized = JSON.stringify(serializeCommand(command));
  const originLiteral = JSON.stringify(targetOrigin);
  return `(function(){try{window.postMessage(${serialized},${originLiteral});}catch(e){}})();true;`;
}

/**
 * Genera el snippet JS para entregar una lectura nativa de orientación (`beta`, `gamma` en grados)
 * al widget dentro del WebView (fallback para iOS WKWebView donde `DeviceOrientationEvent` no funciona).
 */
export function buildDispatchDeviceOrientationScript(reading: DeviceOrientationReading): string {
  if (!Number.isFinite(reading.beta) || !Number.isFinite(reading.gamma)) {
    return "";
  }
  const detail = JSON.stringify({ beta: reading.beta, gamma: reading.gamma });
  return `(function(){try{window.dispatchEvent(new CustomEvent("fitit:deviceOrientation",{detail:${detail}}));}catch(e){}})();true;`;
}

/**
 * Genera el snippet JS para avisar al widget que el permiso nativo de cámara fue concedido
 * y puede reintentar iniciar el stream automáticamente.
 */
export function buildDispatchCameraPermissionGrantedScript(): string {
  return `(function(){try{window.dispatchEvent(new CustomEvent("fitit:cameraPermissionGranted"));}catch(e){}})();true;`;
}

/**
 * Parsea y valida un evento recibido desde `WebView.onMessage`.
 * Devuelve `null` ante payloads malformados o tipos fuera del contrato V1.
 */
export function parseComponentEvent(raw: unknown): ComponentEvent | null {
  let parsed: unknown = raw;

  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as { type?: unknown; payload?: unknown };
  if (typeof candidate.type !== "string" || !VALID_EVENT_TYPES.has(candidate.type as ComponentEventType)) {
    return null;
  }

  const payload =
    candidate.payload && typeof candidate.payload === "object" && !Array.isArray(candidate.payload)
      ? candidate.payload
      : {};

  return {
    type: candidate.type as ComponentEventType,
    payload,
  } as ComponentEvent;
}

/**
 * Cola simple para comandos invocados antes de recibir `ready`.
 * Al pasar a `ready`, los vacía en orden FIFO.
 */
export class CommandQueue {
  private queue: ComponentCommand[] = [];
  private ready = false;

  public markReady(dispatch: (command: ComponentCommand) => void): void {
    this.ready = true;
    if (this.queue.length === 0) return;

    const pending = this.queue;
    this.queue = [];
    for (const command of pending) {
      dispatch(command);
    }
  }

  public enqueueOrDispatch(command: ComponentCommand, dispatch: (command: ComponentCommand) => void): void {
    if (this.ready || command.type === "init" || command.type === "setAttestationToken") {
      dispatch(command);
      return;
    }
    this.queue.push(command);
  }

  public reset(): void {
    this.ready = false;
    this.queue = [];
  }

  public get pendingCount(): number {
    return this.queue.length;
  }
}
