import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus, Platform, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { WebViewErrorEvent, WebViewHttpErrorEvent } from "react-native-webview/lib/WebViewTypes";
import { requestAttestationToken } from "../../shared/attestation.js";
import { DEFAULT_READY_TIMEOUT_MS, resolveHostCapabilities, resolveWidgetUrl } from "../../shared/config.js";
import {
  checkAndroidCameraPermission,
  ensureAndroidCameraPermission,
  openDeviceSettings,
} from "../../shared/permissions.js";
import { handleNativeShare } from "../../shared/share.js";
import { reportSdkError } from "../../shared/telemetry.js";
import {
  CONTRACT_VERSION,
  SDK_VERSION,
  type ComponentCommand,
  type ErrorCode,
  type FititWidgetProps,
  type FititWidgetRef,
  type Flow,
} from "../../shared/types.js";
import {
  buildDispatchCameraPermissionGrantedScript,
  buildDispatchCommandScript,
  buildDispatchDeviceOrientationScript,
  canDispatchAttestationToken,
  CommandQueue,
  isSameWidgetOrigin,
  parseComponentEvent,
} from "./bridge.js";
import { isFatalFailClosedError, validateReadyPayload, type EngineLifecycleState } from "./lifecycle.js";

const ORIENTATION_THROTTLE_MS = 33;

/**
 * Motor WebView: embebe el widget de Fitit en modo app dentro de un WebView
 * implementando el contrato móvil V1 con manejo fail-closed.
 */
export const WebViewEngine = forwardRef<FititWidgetRef, FititWidgetProps>(function WebViewEngine(props, ref) {
  const {
    storeId,
    appKey,
    environment = "production",
    sku,
    language,
    theme,
    widgetUrl,
    getAttestationToken,
    subscribeDeviceOrientation,
    readyTimeoutMs = DEFAULT_READY_TIMEOUT_MS,
    style,
    testID,
    onReady,
    onSizeRecommended,
    onLoginChanged,
    onProductAdded,
    onTryOnCreated,
    onPermissionRequired,
    onShare,
    onSaveImage,
    onAnalyticsEvent,
    onError,
    onClose,
  } = props;

  const webViewRef = useRef<WebView<{}> | null>(null);
  const commandQueueRef = useRef<CommandQueue>(new CommandQueue());
  const [lifecycle, setLifecycle] = useState<EngineLifecycleState>("loading");
  const lifecycleRef = useRef<EngineLifecycleState>("loading");
  const lastSkuRef = useRef<string>(sku);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const pendingCameraSettingsReturnRef = useRef<boolean>(false);

  const entryUrl = useMemo(() => resolveWidgetUrl(environment, widgetUrl), [environment, widgetUrl]);
  const hostCapabilities = useMemo(
    () => resolveHostCapabilities({ hasAttestationProvider: Boolean(getAttestationToken) }),
    [getAttestationToken],
  );

  const updateLifecycle = useCallback((next: EngineLifecycleState) => {
    lifecycleRef.current = next;
    setLifecycle(next);
  }, []);

  const dispatchNow = useCallback((command: ComponentCommand, targetOrigin = "*") => {
    const script = buildDispatchCommandScript(command, targetOrigin);
    webViewRef.current?.injectJavaScript(script);
  }, []);

  const sendCommand = useCallback(
    (command: ComponentCommand) => {
      if (lifecycleRef.current === "failedClosed") return;
      commandQueueRef.current.enqueueOrDispatch(command, dispatchNow);
    },
    [dispatchNow],
  );

  const failClosed = useCallback(
    (code: ErrorCode, message: string, details?: Record<string, unknown>) => {
      if (lifecycleRef.current === "failedClosed") return;
      updateLifecycle("failedClosed");
      onError?.({ code, message });
      void reportSdkError({
        storeId,
        appKey,
        environment,
        code,
        message,
        recoverable: false,
        details,
      });
    },
    [appKey, environment, onError, storeId, updateLifecycle],
  );

  // Timeout fail-closed si el WebView nunca emite `ready`.
  useEffect(() => {
    if (lifecycle !== "loading") return;

    const timer = setTimeout(() => {
      if (lifecycleRef.current === "loading") {
        failClosed("unsupportedWebView", `Fitit widget did not emit ready within ${readyTimeoutMs}ms`, {
          timeoutMs: readyTimeoutMs,
          entryUrl,
        });
      }
    }, readyTimeoutMs);

    return () => clearTimeout(timer);
  }, [entryUrl, failClosed, lifecycle, readyTimeoutMs]);

  // Propaga cambios de `sku` una vez que el widget está listo.
  useEffect(() => {
    if (sku && sku !== lastSkuRef.current) {
      lastSkuRef.current = sku;
      sendCommand({ type: "setProduct", payload: { sku } });
    }
  }, [sendCommand, sku]);

  // Puentea lecturas nativas de orientación (beta/gamma) al WebView para el nivel de la cámara.
  useEffect(() => {
    if (lifecycle !== "ready" || !subscribeDeviceOrientation) return;

    let lastSentAt = 0;
    const unsubscribe = subscribeDeviceOrientation((reading) => {
      const now = Date.now();
      if (now - lastSentAt < ORIENTATION_THROTTLE_MS) return;
      const script = buildDispatchDeviceOrientationScript(reading);
      if (!script) return;
      lastSentAt = now;
      webViewRef.current?.injectJavaScript(script);
    });

    return () => {
      unsubscribe?.();
    };
  }, [lifecycle, subscribeDeviceOrientation]);

  // Al volver de Settings del dispositivo, reintenta iniciar la cámara en el WebView
  // para que el usuario recupere el flujo automáticamente tras otorgar el permiso.
  useEffect(() => {
    if (lifecycle !== "ready") return;

    const subscription = AppState.addEventListener("change", (nextState) => {
      const wasBackground = appStateRef.current === "background" || appStateRef.current === "inactive";
      appStateRef.current = nextState;

      if (!wasBackground || nextState !== "active" || !pendingCameraSettingsReturnRef.current) {
        return;
      }

      pendingCameraSettingsReturnRef.current = false;

      if (Platform.OS === "android") {
        void checkAndroidCameraPermission().then((granted) => {
          if (granted) {
            webViewRef.current?.injectJavaScript(buildDispatchCameraPermissionGrantedScript());
          }
        });
      } else {
        webViewRef.current?.injectJavaScript(buildDispatchCameraPermissionGrantedScript());
      }
    });

    return () => {
      subscription.remove();
    };
  }, [lifecycle]);

  useImperativeHandle(
    ref,
    () => ({
      open(flow: Flow) {
        if (flow === "addProduct" && Platform.OS === "android") {
          void ensureAndroidCameraPermission().then(() => {
            sendCommand({ type: "open", payload: { flow } });
          });
          return;
        }
        sendCommand({ type: "open", payload: { flow } });
      },
      close() {
        sendCommand({ type: "close", payload: {} });
      },
      setProduct(nextSku: string) {
        lastSkuRef.current = nextSku;
        sendCommand({ type: "setProduct", payload: { sku: nextSku } });
      },
      logout() {
        sendCommand({ type: "logout", payload: {} });
      },
    }),
    [sendCommand],
  );

  const handleLoadEnd = useCallback(() => {
    if (lifecycleRef.current === "failedClosed") return;
    dispatchNow({
      type: "init",
      payload: {
        storeId,
        appKey,
        environment,
        sku: lastSkuRef.current,
        language,
        theme,
        contractVersion: CONTRACT_VERSION,
        sdkVersion: SDK_VERSION,
        capabilities: hostCapabilities,
      },
    });
  }, [appKey, dispatchNow, environment, hostCapabilities, language, storeId, theme]);

  const handleAttestationRequest = useCallback(
    async (eventUrl?: string) => {
      const originCheck = canDispatchAttestationToken({ entryUrl, eventUrl });
      if (!originCheck.allowed) {
        onError?.({
          code: "attestationFailed",
          message: originCheck.reason,
        });
        return;
      }

      const tokenPayload = await requestAttestationToken(getAttestationToken);
      if (!tokenPayload) {
        onError?.({
          code: "attestationFailed",
          message: "Unable to obtain app attestation token",
        });
        return;
      }
      dispatchNow({ type: "setAttestationToken", payload: tokenPayload }, originCheck.targetOrigin);
    },
    [dispatchNow, entryUrl, getAttestationToken, onError],
  );

  const handleMessage = useCallback(
    (nativeEvent: WebViewMessageEvent) => {
      const event = parseComponentEvent(nativeEvent.nativeEvent?.data);
      if (!event) return;

      switch (event.type) {
        case "ready": {
          const check = validateReadyPayload(event.payload);
          if (!check.valid) {
            failClosed(check.code, check.message);
            return;
          }
          updateLifecycle("ready");
          commandQueueRef.current.markReady(dispatchNow);
          onReady?.(event.payload);
          break;
        }
        case "sizeRecommended":
          onSizeRecommended?.(event.payload);
          break;
        case "loginChanged":
          onLoginChanged?.(event.payload);
          break;
        case "productAdded":
          onProductAdded?.(event.payload);
          break;
        case "tryOnCreated":
          onTryOnCreated?.(event.payload);
          break;
        case "permissionRequired":
          if (event.payload.status === "blocked") {
            if (!isSameWidgetOrigin(entryUrl, nativeEvent.nativeEvent?.url)) {
              break;
            }
            if (event.payload.permission === "camera") {
              pendingCameraSettingsReturnRef.current = true;
            }
            onPermissionRequired?.(event.payload);
            void openDeviceSettings();
          } else if (event.payload.permission === "camera" && Platform.OS === "android") {
            void ensureAndroidCameraPermission().then((status) => {
              if (status === "granted") {
                webViewRef.current?.injectJavaScript(buildDispatchCameraPermissionGrantedScript());
              } else {
                onPermissionRequired?.({ ...event.payload, status });
              }
            });
          } else {
            onPermissionRequired?.(event.payload);
          }
          break;
        case "attestationRequired":
          void handleAttestationRequest(nativeEvent.nativeEvent?.url);
          break;
        case "close":
          onClose?.();
          break;
        case "share":
          void handleNativeShare(event.payload, onShare);
          break;
        case "saveImage":
          if (!event.payload?.url || typeof event.payload.url !== "string" || event.payload.url.trim().length === 0) {
            break;
          }
          if (onSaveImage) {
            void Promise.resolve()
              .then(() => onSaveImage(event.payload))
              .catch((error: unknown) => {
                onError?.({
                  code: "unknown",
                  message: error instanceof Error ? error.message : "Failed to save image",
                });
              });
          } else {
            void handleNativeShare({ url: event.payload.url }, onShare);
          }
          break;
        case "analytics":
          onAnalyticsEvent?.(event.payload);
          break;
        case "error":
          if (isFatalFailClosedError(event.payload.code)) {
            failClosed(event.payload.code, event.payload.message);
          } else {
            onError?.(event.payload);
          }
          break;
      }
    },
    [
      dispatchNow,
      entryUrl,
      failClosed,
      handleAttestationRequest,
      onAnalyticsEvent,
      onClose,
      onError,
      onLoginChanged,
      onPermissionRequired,
      onProductAdded,
      onReady,
      onSaveImage,
      onShare,
      onSizeRecommended,
      onTryOnCreated,
      updateLifecycle,
    ],
  );

  // Regla fail-closed: ante fallo irrecuperable, Fitit se oculta por completo.
  if (lifecycle === "failedClosed") {
    return null;
  }

  return (
    <View style={[styles.container, style]} testID={testID}>
      <WebView<{}>
        ref={webViewRef}
        source={{ uri: entryUrl }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        allowsBackForwardNavigationGestures={false}
        originWhitelist={["https://*", "http://*"]}
        onLoadEnd={handleLoadEnd}
        onMessage={handleMessage}
        onError={(syntheticEvent: WebViewErrorEvent) => {
          const description = syntheticEvent.nativeEvent?.description || "WebView failed to load";
          failClosed("network", description, { entryUrl });
        }}
        onHttpError={(syntheticEvent: WebViewHttpErrorEvent) => {
          const statusCode = syntheticEvent.nativeEvent?.statusCode;
          if (statusCode && statusCode >= 400) {
            failClosed("network", `Fitit app entry returned HTTP ${statusCode}`, { statusCode, entryUrl });
          }
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
