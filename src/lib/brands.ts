// Indian banks, card issuers, wallets and common subscriptions, with the website used to show each logo.

export type Brand = { name: string; domain: string };

export const BANKS: Brand[] = [
  { name: "State Bank of India", domain: "onlinesbi.sbi" },
  { name: "HDFC Bank", domain: "hdfcbank.com" },
  { name: "ICICI Bank", domain: "icicibank.com" },
  { name: "Axis Bank", domain: "axisbank.com" },
  { name: "Kotak Mahindra Bank", domain: "kotak.com" },
  { name: "Punjab National Bank", domain: "pnbindia.in" },
  { name: "Bank of Baroda", domain: "bankofbaroda.in" },
  { name: "Canara Bank", domain: "canarabank.com" },
  { name: "Union Bank of India", domain: "unionbankofindia.co.in" },
  { name: "Bank of India", domain: "bankofindia.co.in" },
  { name: "Indian Bank", domain: "indianbank.in" },
  { name: "Central Bank of India", domain: "centralbankofindia.co.in" },
  { name: "Indian Overseas Bank", domain: "iob.in" },
  { name: "UCO Bank", domain: "ucobank.com" },
  { name: "Bank of Maharashtra", domain: "bankofmaharashtra.in" },
  { name: "Punjab & Sind Bank", domain: "punjabandsindbank.co.in" },
  { name: "IndusInd Bank", domain: "indusind.com" },
  { name: "Yes Bank", domain: "yesbank.in" },
  { name: "IDFC FIRST Bank", domain: "idfcfirstbank.com" },
  { name: "Federal Bank", domain: "federalbank.co.in" },
  { name: "IDBI Bank", domain: "idbibank.in" },
  { name: "AU Small Finance Bank", domain: "aubank.in" },
  { name: "RBL Bank", domain: "rblbank.com" },
  { name: "Bandhan Bank", domain: "bandhanbank.com" },
  { name: "South Indian Bank", domain: "southindianbank.com" },
  { name: "Karur Vysya Bank", domain: "kvb.co.in" },
  { name: "Equitas Small Finance Bank", domain: "equitasbank.com" },
  { name: "City Union Bank", domain: "cityunionbank.com" },
  { name: "Karnataka Bank", domain: "karnatakabank.com" },
  { name: "Tamilnad Mercantile Bank", domain: "tmb.in" },
  { name: "J&K Bank", domain: "jkbank.com" },
  { name: "DCB Bank", domain: "dcbbank.com" },
  { name: "Ujjivan Small Finance Bank", domain: "ujjivansfb.in" },
  { name: "Standard Chartered", domain: "sc.com" },
  { name: "HSBC India", domain: "hsbc.co.in" },
  { name: "DBS Bank India", domain: "dbs.com" },
  { name: "Jana Small Finance Bank", domain: "janabank.com" },
  { name: "Utkarsh Small Finance Bank", domain: "utkarsh.bank" },
  { name: "ESAF Small Finance Bank", domain: "esafbank.com" },
  { name: "Suryoday Small Finance Bank", domain: "suryodaybank.com" },
  { name: "Capital Small Finance Bank", domain: "capitalbank.co.in" },
  { name: "Unity Small Finance Bank", domain: "theunitybank.com" },
  { name: "Shivalik Small Finance Bank", domain: "shivalikbank.com" },
  { name: "India Post Payments Bank", domain: "ippbonline.com" },
  { name: "Jio Payments Bank", domain: "jiopaymentsbank.com" },
  { name: "Fino Payments Bank", domain: "finobank.com" },
  { name: "NSDL Payments Bank", domain: "nsdlbank.com" },
  { name: "Airtel Payments Bank", domain: "airtel.in" },
  { name: "Jupiter", domain: "jupiter.money" },
  { name: "Fi Money", domain: "fi.money" },
  { name: "American Express", domain: "americanexpress.com" },
  { name: "SBI Card", domain: "sbicard.com" },
  { name: "OneCard", domain: "getonecard.app" },
  { name: "Scapia", domain: "scapia.cards" },
  { name: "Paytm", domain: "paytm.com" },
  { name: "PhonePe", domain: "phonepe.com" },
  { name: "Google Pay", domain: "pay.google.com" },
  { name: "Amazon Pay", domain: "amazon.in" },
  { name: "Groww", domain: "groww.in" },
  { name: "Zerodha", domain: "zerodha.com" },
];

/** Subscriptions and bills people usually set up as recurring. Amounts are left for you to fill in. */
export const SUBSCRIPTIONS: (Brand & { cat: string })[] = [
  { name: "Netflix", domain: "netflix.com", cat: "Subscriptions" },
  { name: "Amazon Prime", domain: "primevideo.com", cat: "Subscriptions" },
  { name: "JioHotstar", domain: "hotstar.com", cat: "Subscriptions" },
  { name: "Spotify", domain: "spotify.com", cat: "Subscriptions" },
  { name: "YouTube Premium", domain: "youtube.com", cat: "Subscriptions" },
  { name: "Apple iCloud", domain: "icloud.com", cat: "Subscriptions" },
  { name: "Google One", domain: "one.google.com", cat: "Subscriptions" },
  { name: "ChatGPT", domain: "chatgpt.com", cat: "Work tools" },
  { name: "Claude", domain: "claude.ai", cat: "Work tools" },
  { name: "GitHub", domain: "github.com", cat: "Work tools" },
  { name: "Figma", domain: "figma.com", cat: "Work tools" },
  { name: "Canva", domain: "canva.com", cat: "Work tools" },
  { name: "Notion", domain: "notion.so", cat: "Work tools" },
  { name: "Upwork Connects", domain: "upwork.com", cat: "Work tools" },
  { name: "LinkedIn Premium", domain: "linkedin.com", cat: "Work tools" },
  { name: "Jio recharge", domain: "jio.com", cat: "Bills & recharge" },
  { name: "Airtel", domain: "airtel.in", cat: "Bills & recharge" },
  { name: "Vi recharge", domain: "myvi.in", cat: "Bills & recharge" },
  { name: "ACT Fibernet", domain: "actcorp.in", cat: "Bills & recharge" },
  { name: "Swiggy One", domain: "swiggy.com", cat: "Subscriptions" },
  { name: "Zomato Gold", domain: "zomato.com", cat: "Subscriptions" },
  { name: "Cult.fit", domain: "cult.fit", cat: "Health" },
];

/** Income platforms, keyed by the income source name used in the app. */
export const INCOME_BRANDS: Brand[] = [
  { name: "Upwork", domain: "upwork.com" },
  { name: "Fiverr", domain: "fiverr.com" },
  { name: "Contra", domain: "contra.com" },
  { name: "Freelancer.com", domain: "freelancer.com" },
  { name: "Toptal", domain: "toptal.com" },
  { name: "PeoplePerHour", domain: "peopleperhour.com" },
  { name: "Rapido", domain: "rapido.bike" },
  { name: "Uber", domain: "uber.com" },
  { name: "Ola", domain: "olacabs.com" },
  { name: "Swiggy", domain: "swiggy.com" },
  { name: "Zomato", domain: "zomato.com" },
  { name: "Zepto", domain: "zeptonow.com" },
  { name: "Blinkit", domain: "blinkit.com" },
  { name: "Urban Company", domain: "urbancompany.com" },
  { name: "Amazon Flex", domain: "amazon.in" },
  { name: "YouTube", domain: "youtube.com" },
  { name: "Instagram", domain: "instagram.com" },
];

const all = [...INCOME_BRANDS, ...BANKS, ...SUBSCRIPTIONS];
/** The brand whose name appears in the text, e.g. "HDFC Bank" for "HDFC Millennia" or "Netflix" for a note. */
export function findBrand(...texts: (string | undefined)[]): Brand | undefined {
  const t = texts.filter(Boolean).join(" ").toLowerCase();
  if (!t) return undefined;
  const word = (w: string) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`);
  return all.find((b) => word(b.name.toLowerCase()).test(t)) || all.find((b) => b.name.split(" ")[0].length > 2 && word(b.name.split(" ")[0].toLowerCase()).test(t));
}

/** Logo image for a website, from Google's public favicon service. */
export const logoUrl = (domain: string) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
