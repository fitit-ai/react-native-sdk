import React, { forwardRef } from "react";
import { WebViewEngine } from "./engines/webview/WebViewEngine.js";
import type { FititWidgetProps, FititWidgetRef } from "./shared/types.js";

/**
 * Componente público `<FititWidget />` (agnóstico del motor interno).
 * Hoy delega en `WebViewEngine` (Plan A); un futuro motor nativo (Plan B)
 * se conectará aquí sin cambiar la API de las apps integradoras.
 */
export const FititWidget = forwardRef<FititWidgetRef, FititWidgetProps>(function FititWidget(props, ref) {
  const { engine = "webview" } = props;

  if (engine === "native") {
    props.onError?.({
      code: "flowNotAvailable",
      message: "Native engine is not yet available in this SDK version",
    });
    return null;
  }

  return <WebViewEngine ref={ref} {...props} />;
});
