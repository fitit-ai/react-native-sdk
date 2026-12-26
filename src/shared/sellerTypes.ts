import type { StyleProp, ViewStyle } from "react-native";
import type { Environment, ErrorPayload, FititEngine } from "./types.js";

export type SellerToolsSaveTarget = "table" | "product";

export interface SellerToolsSizeMeasuredPayload {
  size: string;
  measures: Record<string, number>;
}

export interface FititSellerToolsResult {
  sizeTable: Record<string, Record<string, number>>;
  unit: string;
  productType: { key: string; id: number };
  sessionId: string;
  storeId?: string | null;
  sellerId?: string | null;
  fit?: string | null;
  documentId?: string | null;
  collection?: "storeSizeTables" | "storeProducts" | null;
  measurements: Array<{
    size: string;
    measures: Record<string, number>;
    jobId: string;
  }>;
}

export interface FititSellerToolsProps {
  storeId: string;
  appKey?: string;
  productType: string;
  sizes: string[];
  sellerId?: string;
  fit?: string;
  sku?: string;
  url?: string;
  target?: SellerToolsSaveTarget;
  environment?: Environment;
  sellerToolsUrl?: string;
  engine?: FititEngine;
  readyTimeoutMs?: number;
  style?: StyleProp<ViewStyle>;
  onReady?: () => void;
  onSizeMeasured?: (payload: SellerToolsSizeMeasuredPayload) => void;
  onComplete?: (result: FititSellerToolsResult) => void;
  onClose?: () => void;
  onError?: (error: ErrorPayload) => void;
}
