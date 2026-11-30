export const KINDS = ["exp", "inc", "sav", "inv"] as const;
export type Kind = (typeof KINDS)[number];

export const CATEGORIES: Record<Kind, string[]> = {
  exp: ["Rent", "Food & groceries", "Eating out", "Transport", "Bills & recharge", "Subscriptions", "Shopping", "Health", "Family", "Work tools", "Travel", "Other"],
  inc: ["Upwork", "Fiverr", "Contra", "Direct client", "Salary", "Interest & other"],
  sav: ["Emergency fund", "FD / RD", "Goal savings"],
  inv: ["Mutual fund SIP", "Stocks", "PPF", "NPS", "Gold", "Other"],
};

export const KIND_LABEL: Record<Kind, string> = { exp: "expense", inc: "income", sav: "saving", inv: "investment" };
export const CAT_LABEL: Record<Kind, string> = { exp: "Category", inc: "Source", sav: "Bucket", inv: "Type" };

export const ACCOUNT_TYPES = ["savings", "current", "credit", "cash", "wallet"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  savings: "Savings account", current: "Current account", credit: "Credit card", cash: "Cash", wallet: "Wallet / UPI",
};

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Income sources that count as freelance income for client and tax insights. */
export const FREELANCE_SOURCES = ["Upwork", "Fiverr", "Contra", "Direct client"];

/** How many months of spending the emergency fund should cover. */
export const EMERGENCY_MONTHS = 6;
/** Savings rate considered healthy for irregular income. */
export const TARGET_SAVINGS_RATE = 0.2;
