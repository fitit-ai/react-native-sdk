import type { FititSellerToolsResult, SellerToolsSizeMeasuredPayload } from "../../shared/sellerTypes.js";

export type SellerToolsHostMessage =
  | { type: "fitit:ready" }
  | { type: "fitit:close" }
  | { type: "fitit:sizeMeasured"; payload: SellerToolsSizeMeasuredPayload }
  | { type: "fitit:complete"; payload: FititSellerToolsResult };

export function parseSellerToolsMessage(raw: string): SellerToolsHostMessage | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed.type !== "string") return null;
    if (parsed.type === "fitit:ready") return { type: "fitit:ready" };
    if (parsed.type === "fitit:close") return { type: "fitit:close" };
    if (parsed.type === "fitit:sizeMeasured" && parsed.payload && typeof parsed.payload === "object") {
      return {
        type: "fitit:sizeMeasured",
        payload: parsed.payload as SellerToolsSizeMeasuredPayload,
      };
    }
    if (parsed.type === "fitit:complete" && parsed.payload && typeof parsed.payload === "object") {
      return {
        type: "fitit:complete",
        payload: parsed.payload as FititSellerToolsResult,
      };
    }
    return null;
  } catch {
    return null;
  }
}
