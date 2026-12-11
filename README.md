# @fitit-ai/react-native-sdk

Fitit SDK for React Native applications (size recommendation, size table, virtual closet, garment camera, and virtual try-on).

## Installation

```bash
yarn add @fitit-ai/react-native-sdk react-native-webview
```

## Quick start

```tsx
import React, { useRef } from "react";
import { FititWidget, type FititWidgetRef } from "@fitit-ai/react-native-sdk";

export function ProductFitit({ sku }: { sku: string }) {
  const widgetRef = useRef<FititWidgetRef>(null);

  return (
    <FititWidget
      ref={widgetRef}
      storeId="your-store-id"
      appKey="your-app-key"
      environment="staging"
      sku={sku}
      language="es-CL"
      onReady={(payload) => {
        console.log("Fitit ready", payload.flows);
      }}
      onSizeRecommended={({ size, status }) => {
        console.log("Recommended size:", size, status);
      }}
      onError={(error) => {
        console.warn("Fitit error:", error.code, error.message);
      }}
    />
  );
}
```

## Documentation

Full installation, permissions, props, and callbacks reference: [docs.fitit.ai/fitit-sdk/react-native](https://docs.fitit.ai/fitit-sdk/react-native).

## Architecture

- Public API (`FititWidget`, `FititWidgetRef`, `FititWidgetProps`) is engine-agnostic and implements the Fitit Mobile Contract V1.
- `src/shared/` holds contract types, environment configuration, App Check attestation adapter, native share/permission helpers, and fail-closed `reportSdkError` reporting.
- `src/engines/webview/` implements the WebView engine behind the `<FititWidget />` interface.
