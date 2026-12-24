import { describe, expect, it } from "vitest";
import { buildSellerToolsMeasureUrl, DEFAULT_SELLER_TOOLS_URLS, resolveSellerToolsUrl } from "../src/shared/config.js";
import { parseSellerToolsMessage } from "../src/engines/webview/sellerBridge.js";

describe("SellerTools config and URL builder", () => {
  it("resolves default seller-tools URLs per environment and respects custom override", () => {
    expect(resolveSellerToolsUrl("production")).toBe(DEFAULT_SELLER_TOOLS_URLS.production);
    expect(resolveSellerToolsUrl("staging")).toBe(DEFAULT_SELLER_TOOLS_URLS.staging);
    expect(resolveSellerToolsUrl("production", "http://localhost:3004")).toBe("http://localhost:3004");
  });

  it("builds /measure URL with storeId, sizes, sellerId, fit, sku, and target", () => {
    const built = buildSellerToolsMeasureUrl({
      environment: "production",
      storeId: "store-meli",
      productType: "t-shirt",
      sizes: ["S", "M", "L"],
      sellerId: "seller-42",
      fit: "Oversize",
      sku: "SKU-123",
      target: "product",
    });

    const parsed = new URL(built);
    expect(parsed.origin).toBe("https://seller.fitit.ai");
    expect(parsed.pathname).toBe("/measure");
    expect(parsed.searchParams.get("storeId")).toBe("store-meli");
    expect(parsed.searchParams.get("productType")).toBe("t-shirt");
    expect(parsed.searchParams.get("sizes")).toBe('["S","M","L"]');
    expect(parsed.searchParams.get("sellerId")).toBe("seller-42");
    expect(parsed.searchParams.get("fit")).toBe("Oversize");
    expect(parsed.searchParams.get("sku")).toBe("SKU-123");
    expect(parsed.searchParams.get("target")).toBe("product");
  });
});

describe("parseSellerToolsMessage", () => {
  it("parses fitit:ready, fitit:close, fitit:sizeMeasured, and fitit:complete", () => {
    expect(parseSellerToolsMessage(JSON.stringify({ type: "fitit:ready" }))).toEqual({
      type: "fitit:ready",
    });
    expect(parseSellerToolsMessage(JSON.stringify({ type: "fitit:close" }))).toEqual({
      type: "fitit:close",
    });
    expect(
      parseSellerToolsMessage(
        JSON.stringify({ type: "fitit:sizeMeasured", payload: { size: "M", measures: { chest: 52 } } }),
      ),
    ).toEqual({
      type: "fitit:sizeMeasured",
      payload: { size: "M", measures: { chest: 52 } },
    });
    expect(
      parseSellerToolsMessage(
        JSON.stringify({
          type: "fitit:complete",
          payload: { sizeTable: { M: { chest: 52 } }, unit: "cm", measurements: [] },
        }),
      )?.type,
    ).toBe("fitit:complete");
  });

  it("returns null for malformed or unknown messages", () => {
    expect(parseSellerToolsMessage("not-json")).toBeNull();
    expect(parseSellerToolsMessage(JSON.stringify({ type: "unknown" }))).toBeNull();
    expect(parseSellerToolsMessage(JSON.stringify({ type: "fitit:complete" }))).toBeNull();
  });
});
