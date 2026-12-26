import React, { useEffect, useRef } from "react";
import { SellerToolsWebViewEngine } from "./engines/webview/SellerToolsWebViewEngine.js";
import type { FititSellerToolsProps } from "./shared/sellerTypes.js";

/**
 * Componente público `<FititSellerTools />` para que vendedores midan prendas y generen
 * tablas de talles dentro de la app del marketplace (mismo SDK que `<FititWidget />`).
 */
export function FititSellerTools(props: FititSellerToolsProps) {
  const { engine = "webview", onError } = props;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (engine === "native") {
      onErrorRef.current?.({
        code: "flowNotAvailable",
        message: "Native engine is not yet available in this SDK version",
      });
    }
  }, [engine]);

  if (engine === "native") {
    return null;
  }

  return <SellerToolsWebViewEngine {...props} />;
}
