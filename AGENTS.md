# AGENTS.md — react-native-sdk

SDK oficial de Fitit para aplicaciones React Native (`@fitit-ai/react-native-sdk`).
Implementa el contrato móvil V1 con una API pública agnóstica del motor interno (`<FititWidget />`).

## Arquitectura

- `src/index.ts` y `src/FititWidget.tsx`: fachada pública (`FititWidget`, `FititWidgetRef`, `FititWidgetProps`). Nunca exponer detalles de WebView en la API pública.
- `src/shared/`: tipos del contrato V1, configuración de entornos, adaptador de App Check attestation, permisos, share nativo y telemetría `reportSdkError`.
- `src/engines/webview/`: motor WebView (`postMessage` bridge V1 + máquina de estados `ready` / fail-closed).

## Reglas

- **Cero dependencias privadas en runtime:** los integradores no deben necesitar acceso a paquetes internos adicionales.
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
