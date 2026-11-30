export const KINDS = ["exp", "inc", "sav", "inv"] as const;
export type Kind = (typeof KINDS)[number];

export const CATEGORIES: Record<Kind, string[]> = {
  exp: ["Rent", "Food & groceries", "Eating out", "Transport", "Bills & recharge", "Subscriptions", "Shopping", "Health", "Family", "Work tools", "Travel", "Other"],
  inc: [
    "Upwork", "Fiverr", "Contra", "Freelancer.com", "Toptal", "PeoplePerHour", "Direct client",
    "Rapido", "Uber", "Ola", "Swiggy", "Zomato", "Zepto", "Blinkit", "Urban Company", "Amazon Flex",
    "YouTube", "Instagram", "Salary", "Rent received", "Interest & other",
  ],
  sav: ["Emergency fund", "FD / RD", "Goal savings"],
  inv: ["Mutual fund SIP", "Stocks", "PPF", "NPS", "Gold", "Other"],
};

export const KIND_LABEL: Record<Kind, string> = { exp: "expense", inc: "income", sav: "saving", inv: "investment" };
export const CAT_LABEL: Record<Kind, string> = { exp: "Category", inc: "Source", sav: "Bucket", inv: "Type" };

export const ACCOUNT_TYPES = ["salary", "savings", "current", "credit", "cash", "wallet", "demat", "deposit", "loan", "other"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  salary: "Salary account", savings: "Savings account", current: "Current account", credit: "Credit card", cash: "Cash",
  wallet: "Wallet / UPI", demat: "Demat / brokerage", deposit: "Fixed / recurring deposit", loan: "Loan", other: "Other",
};
/** Types whose balance is money you owe, entered as a positive amount and stored negative. */
export const OWED_TYPES: AccountType[] = ["credit", "loan"];
export const BANK_TYPES: AccountType[] = ["salary", "savings", "current"];
/** Label for an account: your own type name if you made one, else the built-in label. */
export const accountTypeLabel = (a: { type: AccountType; custom?: string }) => (a.type === "other" && a.custom) || ACCOUNT_TYPE_LABEL[a.type];

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Income sources that count as freelance income for client and tax insights. */
export const FREELANCE_SOURCES = ["Upwork", "Fiverr", "Contra", "Freelancer.com", "Toptal", "PeoplePerHour", "Direct client"];
/** Delivery, ride and gig platforms (paid per trip or order). */
export const GIG_SOURCES = ["Rapido", "Uber", "Ola", "Swiggy", "Zomato", "Zepto", "Blinkit", "Urban Company", "Amazon Flex"];

/** How many months of spending the emergency fund should cover. */
export const EMERGENCY_MONTHS = 6;
/** Savings rate considered healthy for irregular income. */
export const TARGET_SAVINGS_RATE = 0.2;
