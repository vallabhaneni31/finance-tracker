import { describe, expect, it } from "vitest";
import { parseCsv, parseHoldingRows } from "@/lib/holdings";

describe("parseHoldingRows", () => {
  it("reads a stocks sheet with title rows above the header", () => {
    const rows = [
      ["Holdings statement as on 30-11-2026"], [],
      ["Stock Name", "ISIN", "Quantity", "Average buy price", "Buy value", "Closing price"],
      ["Reliance Industries", "INE002A01018", 10, "1,250.50", 12505, 1386.9],
      ["Tata Motors", "INE155A01022", "5", 700, 3500, 720],
      ["Total", "", 15, "", 16005, ""],
    ];
    expect(parseHoldingRows(rows)).toEqual([
      { type: "stock", name: "Reliance Industries", isin: "INE002A01018", symbol: "", qty: 10, avg: 1250.5 },
      { type: "stock", name: "Tata Motors", isin: "INE155A01022", symbol: "", qty: 5, avg: 700 },
    ]);
  });
  it("reads a mutual fund sheet and derives average NAV from invested value", () => {
    const rows = [
      ["Scheme Name", "AMC", "Category", "Folio No.", "Units", "Invested Value", "Current Value"],
      ["Parag Parikh Flexi Cap Fund Direct Growth", "PPFAS", "Equity", "123", "52.345", "4,000", 5017],
    ];
    const [h] = parseHoldingRows(rows);
    expect(h.type).toBe("mf");
    expect(h.qty).toBeCloseTo(52.345);
    expect(h.avg).toBeCloseTo(4000 / 52.345, 3);
  });
  it("returns nothing when there is no header", () => {
    expect(parseHoldingRows([["a", "b"], [1, 2]])).toEqual([]);
  });
  it("parses quoted CSV", () => {
    expect(parseCsv('Symbol,Qty,"Avg Price"\r\nINFY,3,"1,500.00"\n')).toEqual([["Symbol", "Qty", "Avg Price"], ["INFY", "3", "1,500.00"]]);
  });
});
