# CourierWise

CourierWise is a free, independent courier comparison app for Bangladesh. It combines live public calculator quotes with reviewed published rates so merchants can compare delivery and COD costs before booking.

## Current courier status

| Courier | Acquisition method | Status |
| --- | --- | --- |
| REDX | Official public charge calculator | Live-tested |
| CarryBee | Official public calculator API | Live-tested for prepaid delivery; public COD fee unavailable |
| Steadfast | Official public pricing calculator | Live-tested, including 1% COD |
| Pathao | Official route/weight card | Delivery slabs checked 2026-12-13; Dhaka metro COD rate disputed across official pages |
| eCourier | Official public rate card | Inside Dhaka verified; outside-Dhaka metro shown reference-only because metro vs thana/union is not captured by the current location picker |
| Paperfly | Official public pricing page and terms | Disputed reference rates; excluded from rankings |
| Delivery Tiger | Community reference rates | Reference only; excluded from definitive ranking |

Live results take priority over stored slabs. If an official source fails, CourierWise falls back to the last reviewed rate data and labels the result honestly.

See [courier live evidence](docs/courier-live-evidence.md) and the [reuse decision register](docs/reuse-decision-register.md).

## Stack

- TanStack Start, React 19, Vite 7
- Tailwind CSS 4 and shadcn/ui
- Supabase Postgres for reviewed rates, reports, and verifications
- Nitro Node server preset for standalone hosting
- Vitest for unit and parser tests
- Playwright for scheduled live-calculator verification

## Local setup

Requirements: Node.js 22.12+, Bun 1.2+, and a Supabase project.

```bash
bun install --frozen-lockfile
cp .env.example .env
# Fill .env, then apply supabase/migrations in filename order.
npm run dev
```

The app runs at `http://localhost:3000` by default.

## Quality checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run verify:live
```

`npm run check` runs typecheck, lint, tests, and the production build. `verify:live` drives the REDX, CarryBee, and Steadfast public calculators in a real browser and checks the captured responses against visible output.

## Pricing behavior

- Single quotes merge reviewed Supabase slabs with successful live provider quotes.
- A live quote overrides a stored slab for the same courier.
- Missing slab gaps return no quote; extrapolation is allowed only above the largest published slab and only when an extra-kg price exists.
- Delivery Tiger stays visible as a reference quote but cannot become “Cheapest.”
- CarryBee delivery is shown for prepaid comparisons. It is excluded when COD is requested because CarryBee does not publish the COD fee in its calculator.
- Route inference preserves Pathao's directional card classes, including Dhaka inbound/outbound, suburban same/cross-city, suburb-to-district, outside-to-suburb, same-district, and inter-district routes.
- Inputs are limited to 0.1–50 kg and BDT 0–100,000 COD.

## Security

- Public rate data is read-only to anonymous users.
- Rate reports and verifications are accepted only through server functions with validation, honeypot checks, and IP throttling.
- Writes use validated security-definer RPCs backed by the public Supabase key; no service-role key is deployed to Vercel.
- Admin access remains a temporary shared passphrase and should be replaced by Supabase Auth before adding staff.

## Deployment

The build emits a standalone Node server at `.output/server/index.mjs`:

```bash
npm run build
npm start
```

Set `VITE_SITE_URL` to the final public origin so canonical and social metadata use the correct domain. Full hosting, migration, smoke-test, and rollback steps are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Known limitations

- Paperfly's official terms and pricing page conflict on COD, zone prices and extra-weight charges; its rows stay disputed and unranked.
- Pathao's official help article says 1% COD for all routes while the current courier page FAQ says 0.5% in Dhaka metro and 1% outside; Dhaka metro Pathao totals stay disputed.
- eCourier's official pricing card is used for Inside Dhaka. Outside metro and thana/union rates cannot be distinguished by the district-only picker, so that row is reference-only.
- Sundarban has a live official branch/item calculator, but its public page shows only an approximate-cost/contact result and does not disclose an e-commerce COD fee; it is not compared as a COD quote.
- CarryBee COD fees require the merchant panel or an authorized response.
- Bulk comparison uses the reviewed slab engine; it does not fan out live HTTP requests for up to 20 rows.
- Admin authentication is not yet per-user.
