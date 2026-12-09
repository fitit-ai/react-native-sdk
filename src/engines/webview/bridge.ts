import type { ComponentCommand, ComponentEvent, ComponentEventType } from "../../shared/types.js";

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
 * Genera el snippet JS seguro para despachar un `MessageEvent` dentro del WebView
 * (compatible con WKWebView en iOS y WebView en Android 9+).
 */
export function buildDispatchCommandScript(command: ComponentCommand): string {
  const serialized = JSON.stringify(serializeCommand(command));
  return `(function(){try{window.postMessage(${serialized},"*");}catch(e){}})();true;`;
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
