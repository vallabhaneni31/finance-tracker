import { describe, expect, it } from "vitest";
import { dateIn, dueOccurrences, nextDate, todayIST } from "@/lib/recurring";

const rule = (o: Partial<{ day: number; start: string; end: string; lastPosted: string }> = {}) => ({ day: 5, start: "2026-09", end: "", lastPosted: "", ...o });

describe("recurring", () => {
  it("clamps the day to short months", () => {
    expect(dateIn("2026-02", 31)).toBe("2026-02-28");
    expect(dateIn("2028-02", 30)).toBe("2028-02-29");
    expect(dateIn("2026-04", 31)).toBe("2026-04-30");
  });
  it("backfills from the start month up to today", () => {
    expect(dueOccurrences(rule(), "2026-11-30").map((o) => o.date)).toEqual(["2026-09-05", "2026-10-05", "2026-11-05"]);
  });
  it("does not post this month before the day arrives", () => {
    expect(dueOccurrences(rule({ day: 20 }), "2026-11-10").map((o) => o.period)).toEqual(["2026-09", "2026-10"]);
  });
  it("skips months already posted", () => {
    expect(dueOccurrences(rule({ lastPosted: "2026-10" }), "2026-11-30").map((o) => o.period)).toEqual(["2026-11"]);
    expect(dueOccurrences(rule({ lastPosted: "2026-11" }), "2026-11-30")).toEqual([]);
  });
  it("stops at the end month", () => {
    expect(dueOccurrences(rule({ end: "2026-10" }), "2026-12-30").map((o) => o.period)).toEqual(["2026-09", "2026-10"]);
  });
  it("restarts from a later start month even if posted before", () => {
    expect(dueOccurrences(rule({ start: "2027-01", lastPosted: "2026-10" }), "2027-01-06").map((o) => o.period)).toEqual(["2027-01"]);
  });
  it("finds the next date", () => {
    expect(nextDate(rule({ lastPosted: "2026-11" }), "2026-11-30")).toBe("2026-12-05");
    expect(nextDate(rule({ day: 31, start: "2027-02" }), "2026-11-30")).toBe("2027-02-28");
    expect(nextDate(rule({ end: "2026-11", lastPosted: "2026-11" }), "2026-11-30")).toBe("");
  });
  it("uses India time for today", () => {
    expect(todayIST(new Date("2026-11-30T20:00:00Z"))).toBe("2026-12-01");
  });
});
