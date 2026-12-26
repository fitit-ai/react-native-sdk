import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { buildSellerToolsMeasureUrl, DEFAULT_READY_TIMEOUT_MS } from "../../shared/config.js";
import { ensureAndroidCameraPermission } from "../../shared/permissions.js";
import { reportSdkError } from "../../shared/telemetry.js";
import type { FititSellerToolsProps } from "../../shared/sellerTypes.js";
import type { ErrorPayload } from "../../shared/types.js";
import { parseSellerToolsMessage } from "./sellerBridge.js";

export function SellerToolsWebViewEngine(props: FititSellerToolsProps) {
  const {
    storeId,
    appKey = "",
    productType,
    sizes,
    sellerId,
    fit,
    sku,
    url,
    target,
    environment = "production",
    sellerToolsUrl,
    readyTimeoutMs = DEFAULT_READY_TIMEOUT_MS,
    style,
    onReady,
    onSizeMeasured,
    onComplete,
    onClose,
    onError,
  } = props;

  const [failedClosed, setFailedClosed] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const readyReceivedRef = useRef(false);

  const onReadyRef = useRef(onReady);
  const onSizeMeasuredRef = useRef(onSizeMeasured);
  const onCompleteRef = useRef(onComplete);
  const onCloseRef = useRef(onClose);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onSizeMeasuredRef.current = onSizeMeasured;
  onCompleteRef.current = onComplete;
  onCloseRef.current = onClose;
  onErrorRef.current = onError;

  const failClosed = useCallback(
    (payload: ErrorPayload) => {
      setFailedClosed(true);
      onErrorRef.current?.(payload);
      void reportSdkError({
        environment,
        storeId,
        appKey,
        code: payload.code,
        message: payload.message,
      });
    },
    [environment, storeId, appKey],
  );

  // Solicita permiso nativo de camara antes de abrir la vista de captura directa.
  useEffect(() => {
    let cancelled = false;
    void ensureAndroidCameraPermission().then((status) => {
      if (cancelled) return;
      if (status === "granted") {
        setCameraReady(true);
      } else {
        failClosed({
          code: "permissionDenied",
          message:
            status === "blocked"
              ? "Camera permission is permanently blocked. Enable it in device settings."
              : "Camera permission is required to measure garments.",
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [failClosed]);

  const measureUrl = useMemo(
    () =>
      buildSellerToolsMeasureUrl({
        environment,
        customUrl: sellerToolsUrl,
        storeId,
        productType,
        sizes,
        sellerId,
        fit,
        sku,
        url,
        target,
      }),
    [environment, sellerToolsUrl, storeId, productType, sizes, sellerId, fit, sku, url, target],
  );

  // Fail-closed si el WebView no emite `fitit:ready` dentro del timeout configurado (incluyendo recargas por cambio de URL).
  useEffect(() => {
    if (!cameraReady || failedClosed) return;
    readyReceivedRef.current = false;
    const timer = setTimeout(() => {
      if (!readyReceivedRef.current) {
        failClosed({
          code: "initTimeout",
          message: `SellerTools did not report ready within ${readyTimeoutMs}ms`,
        });
      }
    }, readyTimeoutMs);
    return () => clearTimeout(timer);
  }, [cameraReady, failedClosed, readyTimeoutMs, measureUrl, failClosed]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    const msg = parseSellerToolsMessage(event.nativeEvent.data);
    if (!msg) return;
    switch (msg.type) {
      case "fitit:ready":
        readyReceivedRef.current = true;
        onReadyRef.current?.();
        break;
      case "fitit:sizeMeasured":
        onSizeMeasuredRef.current?.(msg.payload);
        break;
      case "fitit:complete":
        onCompleteRef.current?.(msg.payload);
        break;
      case "fitit:close":
        onCloseRef.current?.();
        break;
    }
  }, []);

  if (failedClosed || !cameraReady) {
    return null;
  }

  return (
    <View style={[styles.container, style]}>
      <WebView
        source={{ uri: measureUrl }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        onMessage={handleMessage}
        onError={(e) => {
          failClosed({
            code: "networkError",
            message: e.nativeEvent.description || "Failed to load SellerTools",
          });
        }}
        onHttpError={(e) => {
          failClosed({
            code: "networkError",
            message: `SellerTools HTTP error ${e.nativeEvent.statusCode}`,
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
