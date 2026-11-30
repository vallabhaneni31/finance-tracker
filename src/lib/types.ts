import type { AccountType, Kind, Theme } from "./constants";

export type Entry = {
  id: string;
  kind: Kind;
  amt: number;
  date: string; // YYYY-MM-DD
  cat: string;
  note: string;
  client: string;
  sample: boolean;
  /** Account the money moved in or out of. */
  accountId?: string;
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
  accountId?: string;
  day: number; // 1..31, short months use their last day
  start: string; // YYYY-MM
  end: string; // YYYY-MM or ""
  active: boolean;
  lastPosted: string; // YYYY-MM or ""
  createdAt: number;
};

export type Settings = { efStart: number; theme: Theme };

export type Account = {
  id: string;
  name: string;
  bank: string;
  type: AccountType;
  /** Balance on the day you started tracking. Negative for money owed on a card. */
  opening: number;
  archived: boolean;
  createdAt: number;
};

export type Transfer = { id: string; from: string; to: string; amt: number; date: string; note: string; createdAt: number };
