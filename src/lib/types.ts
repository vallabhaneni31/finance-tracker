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
  createdAt: number;
};

export type Settings = { efStart: number };
