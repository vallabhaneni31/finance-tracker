// Pure date logic for recurring entries. No I/O here.
import { pad, shiftMonth } from "./finance";

export type RuleTiming = {
  /** Day of month it posts on, 1..31. Short months use their last day. */
  day: number;
  /** First month it posts, YYYY-MM. */
  start: string;
  /** Last month it posts, YYYY-MM, or "" for no end. */
  end: string;
  /** Last month already posted, YYYY-MM, or "" if never. */
  lastPosted: string;
};

const daysIn = (k: string) => new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate();

/** The date a rule posts on in month k, clamped to the month's length. */
export const dateIn = (k: string, day: number) => `${k}-${pad(Math.min(day, daysIn(k)))}`;

/** Today's date in India (YYYY-MM-DD), whatever timezone the server runs in. */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Every occurrence that is due on or before `today` and not yet posted, oldest first. Capped to avoid runaway backfills. */
export function dueOccurrences(r: RuleTiming, today: string, cap = 36): { period: string; date: string }[] {
  const out: { period: string; date: string }[] = [];
  let k = r.lastPosted && r.lastPosted >= r.start ? shiftMonth(r.lastPosted, 1) : r.start;
  const thisMonth = today.slice(0, 7);
  while (k <= thisMonth && (!r.end || k <= r.end) && out.length < cap) {
    const date = dateIn(k, r.day);
    if (date > today) break;
    out.push({ period: k, date });
    k = shiftMonth(k, 1);
  }
  return out;
}

/** The next date this rule will post, or "" if it has ended. */
export function nextDate(r: RuleTiming, today: string): string {
  let k = r.lastPosted && r.lastPosted >= r.start ? shiftMonth(r.lastPosted, 1) : r.start;
  for (let i = 0; i < 400; i++) {
    if (r.end && k > r.end) return "";
    const d = dateIn(k, r.day);
    if (d > today) return d;
    k = shiftMonth(k, 1);
  }
  return "";
}
