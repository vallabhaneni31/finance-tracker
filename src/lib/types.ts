import type { Kind } from "./constants";

export type Entry = {
  id: string;
  kind: Kind;
  amt: number;
  date: string; // YYYY-MM-DD
  cat: string;
  note: string;
  client: string;
  sample: boolean;
  /** Posted automatically by a recurring rule. */
  recurring?: boolean;
  createdAt: number;
};

export type Rule = {
  id: string;
  kind: Kind;
  amt: number;
  cat: string;
  note: string;
  client: string;
  day: number; // 1..31, short months use their last day
  start: string; // YYYY-MM
  end: string; // YYYY-MM or ""
  active: boolean;
  lastPosted: string; // YYYY-MM or ""
  createdAt: number;
};

export type Settings = { efStart: number };
