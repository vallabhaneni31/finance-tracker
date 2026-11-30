# Money ledger

A personal finance tracker built for irregular freelance income, in rupees. You log income (by platform and client), expenses, savings and investments. The dashboard shows:

- monthly cash flow over six months
- where money went and where it came from
- savings rate
- an emergency fund meter that targets six months of spending
- plain-language insights: client concentration, income swings, and an advance-tax reminder

**Stack:** Next.js 15 (App Router, TypeScript) · MongoDB Atlas (official driver) · email + password login (bcrypt hashes, signed JWT in an httpOnly cookie) · deployed on Vercel.

## Deploy (Vercel + MongoDB Atlas)

### 1. MongoDB Atlas
1. In your Atlas project, create a free **M0** cluster, or reuse an existing one.
2. Go to **Database Access → Add new database user**. Pick a username and generate a password, give it the role *Read and write to any database*, and save the password somewhere safe.
3. Go to **Network Access → Add IP address → Allow access from anywhere** (`0.0.0.0/0`). Vercel's servers don't have fixed IPs, so this is needed.
4. Open **Database → Connect → Drivers** and copy the `mongodb+srv://...` string. Replace `<db_password>` with the password from step 2.

### 2. Vercel
1. Go to **Add New → Project** and import `finance-tracker` from GitHub. The framework is detected as Next.js, so leave the defaults.
2. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `MONGODB_URI` | the Atlas connection string from step 1.4 |
   | `MONGODB_DB` | `finance` |
   | `AUTH_SECRET` | a long random string. Run `openssl rand -base64 32`, or use any password generator at 40+ characters |
   | `ALLOW_SIGNUP` | `true` |

3. Click **Deploy**. Open the URL, click **Create an account**, and sign up.
4. **Lock it down:** once your account exists, set `ALLOW_SIGNUP` to `false` in Vercel (Settings → Environment Variables) and redeploy. After that nobody else can create an account on your app.

Every push to `main` redeploys automatically.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in MONGODB_URI and AUTH_SECRET
npm run dev                  # http://localhost:3000
npm test                     # unit tests for the finance maths and validation
npm run typecheck
```

## How it's organised

```
src/
  middleware.ts          redirects signed-out visitors to /login, 401s the API
  lib/
    constants.ts         categories, sources, targets: edit here to add a category
    schemas.ts           zod validation for every API input
    finance.ts           pure calculations (totals, emergency fund, insights), unit-tested
    db.ts                MongoDB client (cached), collections, indexes
    session.ts, auth.ts  JWT session cookie and helpers
    sample.ts            six months of example data
  app/
    api/auth/*           register, login, logout
    api/entries          GET all, POST one; api/entries/[id] PUT, DELETE
    api/settings         emergency fund starting balance
    api/sample           load / clear example data
    page.tsx, login/     the two screens
  components/            Dashboard, EntryForm, CashFlowChart, BarList, api client
tests/                   vitest
```

**Data model.** `users {email, passwordHash, settings}`. `entries {userId, kind: exp|inc|sav|inv, amt, date YYYY-MM-DD, cat, note, client, sample, createdAt}`, indexed on `{userId, date}`. Every query is filtered by the signed-in user's id.

**Adding a feature.** Put any new calculation in `lib/finance.ts` with a test, add an API route under `app/api` that validates with zod and filters by `currentUserId()`, then render it in a component.

## Ideas for next

Budgets per category · recurring entries (rent, SIPs) · CSV import from bank statements · CSV export · live investment values from Groww · multi-currency for USD payments from Upwork with the INR received · login rate limiting.

## Pages

Overview, Entries, Income, Savings & investments, Recurring and Settings, each at its own URL. Laptops get a top nav, phones a bottom tab bar.

## Recurring entries

Rules live in the `recurring` collection. Whenever the app loads entries (`GET /api/entries`) it posts every occurrence that has come due, dated on the rule's day (India time; days 29 to 31 fall back to the month's last day). No cron is needed because the dates are exact whenever the posting happens. A unique index on `entries {recurringId, period}` stops duplicates when requests race. Editing a rule changes future months only, pausing skips the paused months, and deleting a rule keeps what it already posted.

## Accounts and transfers

Each entry and recurring rule belongs to an account (`accounts` collection: savings, current, credit card, cash or wallet, with an opening balance; cards store what is owed as a negative). The first time a user loads data, a "Main account" is created and every existing entry and rule is moved into it. Balances are opening balance + income − spending − savings − investments ± transfers (`transfers` collection). Transfers move money between accounts and never count as income or spending. Accounts with history can be archived but not deleted.

## Theme

Light, dark or system, saved in `settings.theme` and mirrored in `localStorage` so the page paints in the right theme before data loads.

## Portfolio (free prices)

Holdings live in the `holdings` collection: stocks/ETFs keyed by Yahoo symbol (e.g. `RELIANCE.NS`), mutual funds by AMFI scheme code. Prices come from Yahoo Finance's public chart endpoint and NAVs from mfapi.in, cached in `prices` for 15 minutes; if a source is down the last known price is used. A Groww (or other broker) holdings statement in .xlsx or .csv is parsed in the browser (`src/lib/holdings.ts`, header-row detection) and matched server-side by ISIN, symbol or name. Groww's own Trade API needs a paid subscription, so it isn't used.

## Custom categories, banks and logos

Any category dropdown can add your own option; it is saved to `settings.cats` the first time an entry or rule uses it. The bank picker and subscription presets live in `src/lib/brands.ts`; logos are loaded from Google's public favicon service with coloured initials as fallback.
