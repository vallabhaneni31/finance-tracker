import { describe, expect, it } from "vitest";
import { categorize, cleanNote, detectMapping, extractTxns, importRefs, parseAmount, parseDate, pdfPagesToRows } from "@/lib/statement";
import { parseCsv } from "@/lib/holdings";

const read = (rows: unknown[][]) => { const m = detectMapping(rows); if (!m) throw new Error("no header"); return extractTxns(rows, m); };

describe("dates and amounts", () => {
  it("reads Indian date formats", () => {
    expect(parseDate("05/04/2025")).toBe("2025-04-05");
    expect(parseDate("05-04-25")).toBe("2025-04-05");
    expect(parseDate("05.04.2025 10:31")).toBe("2025-04-05");
    expect(parseDate("05-Apr-2025")).toBe("2025-04-05");
    expect(parseDate("5 Apr 25")).toBe("2025-04-05");
    expect(parseDate("05 Sept 2025")).toBe("2025-09-05");
    expect(parseDate("2025-04-05")).toBe("2025-04-05");
    expect(parseDate(45752)).toBe("2025-04-05");
    expect(parseDate(new Date(Date.UTC(2025, 3, 5)))).toBe("2025-04-05");
    expect(parseDate("31/02/2025")).toBeNull();
    expect(parseDate("Opening balance")).toBeNull();
  });
  it("reads amounts with commas, symbols and Dr/Cr", () => {
    expect(parseAmount("1,23,456.78").n).toBe(123456.78);
    expect(parseAmount("₹ 500")).toEqual({ n: 500 });
    expect(parseAmount("500.00 (Dr)")).toEqual({ n: 500, dir: "dr" });
    expect(parseAmount("1,000.00 Cr")).toEqual({ n: 1000, dir: "cr" });
    expect(parseAmount("(250.00)").n).toBe(-250);
    expect(parseAmount("").n).toBeNaN();
  });
});

describe("bank layouts", () => {
  it("SBI: Txn Date, Value Date, Description, Debit, Credit", () => {
    const rows = [
      ["Account Name", "KARTHIK"], [],
      ["Txn Date", "Value Date", "Description", "Ref No./Cheque No.", "Debit", "Credit", "Balance"],
      ["1 Apr 2025", "1 Apr 2025", "BY TRANSFER-UPI/CR/509112/UPWORK ESCROW", "TRF", "", "45,000.00", "60,000.00"],
      ["2 Apr 2025", "2 Apr 2025", "TO TRANSFER-UPI/DR/509233/SWIGGY", "TRF", "450.00", "", "59,550.00"],
    ];
    expect(read(rows)).toEqual([
      { date: "2025-04-01", desc: "BY TRANSFER-UPI/CR/509112/UPWORK ESCROW", amt: 45000, dir: "cr" },
      { date: "2025-04-02", desc: "TO TRANSFER-UPI/DR/509233/SWIGGY", amt: 450, dir: "dr" },
    ]);
  });
  it("HDFC: Date, Narration, Withdrawal Amt., Deposit Amt., with wrapped narration", () => {
    const rows = [
      ["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"],
      ["03/04/25", "UPI-NETFLIX COM-NETFLIXUPI@HDFC", "0000509", "03/04/25", "649.00", "", "10,000.00"],
      ["", "AUTOPAY", "", "", "", "", ""],
      ["04/04/25", "NEFT CR-PAYONEER", "N0945", "04/04/25", "", "80,000.00", "90,000.00"],
    ];
    const t = read(rows);
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ date: "2025-04-03", amt: 649, dir: "dr", desc: "UPI-NETFLIX COM-NETFLIXUPI@HDFC AUTOPAY" });
    expect(t[1]).toMatchObject({ amt: 80000, dir: "cr" });
  });
  it("ICICI: Transaction Date preferred over Value Date", () => {
    const rows = [
      ["S No.", "Value Date", "Transaction Date", "Cheque Number", "Transaction Remarks", "Withdrawal Amount (INR )", "Deposit Amount (INR )", "Balance (INR )"],
      ["1", "06/04/2025", "05/04/2025", "-", "UPI/RAPIDO/payout", "0.00", "1,250.00", "5,000.00"],
    ];
    expect(read(rows)[0]).toMatchObject({ date: "2025-04-05", amt: 1250, dir: "cr" });
  });
  it("Axis: Tran Date, PARTICULARS, DR, CR", () => {
    const rows = [["Tran Date", "CHQNO", "PARTICULARS", "DR", "CR", "BAL", "SOL"], ["07-04-2025", "", "ATM-CASH WDL", "2000", "", "3000", "123"]];
    expect(read(rows)[0]).toMatchObject({ amt: 2000, dir: "dr" });
  });
  it("Kotak: Amount with a Dr / Cr column", () => {
    const rows = [["Sl. No.", "Date", "Description", "Chq / Ref number", "Amount", "Dr / Cr", "Balance", "Dr / Cr"], ["1", "08-04-2025", "UPI/AIRTEL", "", "299.00", "DR", "1000", "CR"]];
    expect(read(rows)[0]).toMatchObject({ amt: 299, dir: "dr" });
  });
  it("Union: one Amount column with (Dr)/(Cr) inside", () => {
    const rows = [["Tran Id", "Tran Date", "Remarks", "Amount (Rs.)", "Balance (Rs.)"], ["S1", "09/04/2025", "UPI/SALARY APR", "52,000.00 (Cr)", "60,000.00 (Cr)"], ["S2", "10/04/2025", "UPI/ZERODHA", "5,000.00 (Dr)", "55,000.00 (Cr)"]];
    expect(read(rows).map((t) => t.dir)).toEqual(["cr", "dr"]);
  });
  it("generic CSV: Date, Description, signed Amount; skips opening balance", () => {
    const rows = parseCsv('Date,Description,Amount\n2025-04-01,Opening Balance,1000\n2025-04-02,"Rent, April",-15000\n2025-04-03,Refund,200\n');
    expect(read(rows)).toEqual([
      { date: "2025-04-02", desc: "Rent, April", amt: 15000, dir: "dr" },
      { date: "2025-04-03", desc: "Refund", amt: 200, dir: "cr" },
    ]);
  });
  it("returns null when there is no header", () => {
    expect(detectMapping([["a", "b"], ["1", "2"]])).toBeNull();
  });
});

describe("categories", () => {
  it("guesses income sources", () => {
    expect(categorize("UPI/CR/UPWORK ESCROW", "cr")).toEqual({ kind: "inc", cat: "Upwork" });
    expect(categorize("NEFT-ROPPEN TRANSPORTATION", "cr").cat).toBe("Rapido");
    expect(categorize("SALARY FOR APR", "cr").cat).toBe("Salary");
    expect(categorize("UPI FROM RAVI", "cr").cat).toBe("Interest & other");
  });
  it("guesses spending, savings and investments", () => {
    expect(categorize("UPI-SWIGGYINSTAMART", "dr").cat).toBe("Eating out");
    expect(categorize("UPI/OLACABS", "dr").cat).toBe("Transport");
    expect(categorize("COCA COLA", "dr").cat).toBe("Other");
    expect(categorize("ACH D- BSE STAR MF", "dr")).toEqual({ kind: "inv", cat: "Mutual fund SIP" });
    expect(categorize("TO RD INST 12", "dr")).toEqual({ kind: "sav", cat: "FD / RD" });
    expect(categorize("NETFLIX.COM", "dr").cat).toBe("Subscriptions");
  });
  it("flags likely transfers", () => {
    expect(categorize("ATM-CASH WDL", "dr").transfer).toBe(true);
    expect(categorize("CRED CLUB CC BILL", "dr").transfer).toBe(true);
  });
  it("cleans narrations into short notes", () => {
    expect(cleanNote("UPI/509233112233/SWIGGY/swiggy@icici/Payment")).toBe("SWIGGY · Payment");
  });
});

describe("import refs", () => {
  it("are stable and keep identical rows apart", () => {
    const t = { date: "2025-04-01", desc: "TEA", amt: 20, dir: "dr" as const };
    const a = importRefs([t, t]);
    expect(a[0]).not.toBe(a[1]);
    expect(importRefs([t])[0]).toBe(a[0]);
  });
});

describe("pdf layout", () => {
  it("keeps empty debit cells in place using header positions", () => {
    const it = (str: string, x: number, y: number, w = 30) => ({ str, x, y, w });
    const page = [
      it("Date", 10, 700), it("Narration", 80, 700, 50), it("Debit", 300, 700), it("Credit", 380, 700), it("Balance", 460, 700),
      it("01/04/2025", 10, 680, 50), it("UPI/UPWORK", 80, 680, 60), it("45,000.00", 375, 680, 40), it("60,000.00", 455, 680, 40),
      it("02/04/2025", 10, 660, 50), it("UPI/SWIGGY", 80, 660, 60), it("450.00", 300, 660, 30), it("59,550.00", 455, 660, 40),
    ];
    const t = read(pdfPagesToRows([page]));
    expect(t).toEqual([
      { date: "2025-04-01", desc: "UPI/UPWORK", amt: 45000, dir: "cr" },
      { date: "2025-04-02", desc: "UPI/SWIGGY", amt: 450, dir: "dr" },
    ]);
  });
});
