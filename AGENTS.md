# AGENTS.md — react-native-sdk

SDK oficial de Fitit para aplicaciones React Native (`@fitit-ai/react-native-sdk`).
Implementa `@fitit-ai/mobile-contract` V1 con una API pública agnóstica del motor interno (`<FititWidget />`).

## Arquitectura

- `src/index.ts` y `src/FititWidget.tsx`: fachada pública (`FititWidget`, `FititWidgetRef`, `FititWidgetProps`). Nunca exponer detalles de WebView en la API pública.
- `src/shared/`: tipos del contrato V1, configuración de entornos, adaptador de App Check attestation, permisos, share nativo y telemetría `reportSdkError`.
- `src/engines/webview/`: motor Plan A (WebView + bridge `postMessage` V1 + máquina de estados `ready` / fail-closed).
- `src/engines/native/`: reservado para un eventual Plan B nativo sin romper la API pública.

## Reglas

- **Cero dependencias privadas en runtime:** `@fitit-ai/mobile-contract` es solo contrato de desarrollo/CI; los integradores no deben necesitar acceso a paquetes privados internos.
- **Fallar cerrado (fail-closed):** si el WebView no emite `ready` dentro del timeout o reporta capacidades incompatibles, ocultar Fitit (no mostrar pantalla rota), notificar `onError` y reportar vía `reportSdkError`.
- **No guardar tokens de attestation en disco:** solo en memoria y reenviar mediante `setAttestationToken`.

## Comandos

```bash
yarn install
yarn format:check
yarn lint
yarn test
yarn build
```
