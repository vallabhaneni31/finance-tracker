import { describe, expect, it } from "vitest";
import { findBrand } from "@/lib/brands";

describe("findBrand", () => {
  it("finds platforms and banks by whole word", () => {
    expect(findBrand("Rapido")?.domain).toBe("rapido.bike");
    expect(findBrand("Ola", "")?.domain).toBe("olacabs.com");
    expect(findBrand("HDFC Millennia", "HDFC Bank")?.domain).toBe("hdfcbank.com");
    expect(findBrand("Union Bank of India")?.domain).toBe("unionbankofindia.co.in");
  });
  it("does not match inside other words", () => {
    expect(findBrand("Coca Cola")).toBeUndefined();
    expect(findBrand("Solar panel")).toBeUndefined();
  });
});
