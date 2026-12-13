# CourierWise reuse decision register

Last reviewed: 2026-12-13

| Component | Existing CourierWise state | Internal / open-source option | Decision | Reason and provenance |
| --- | --- | --- | --- | --- |
| Slab pricing and route engine | Existing TypeScript implementation | OrderShune zone estimates; `courier-bd-sdk` rate-card helper | `REUSE_EXISTING` | CourierWise already had the comparison-specific UI contract. Fixed gap extrapolation, directional routes, minimum charge handling, and ranking eligibility instead of replacing it. |
| REDX public calculator | No working adapter | OrderShune REDX adapter is booking-focused; `courier-bd-sdk` REDX charge adapter requires merchant access token | `BUILD_MINIMAL` | The public calculator bundle exposes `GET https://api.redx.com.bd/v4/logistics/charge-calculator`. Adapter uses the official area tree. District-only inputs can map to proxy areas; those quotes are now excluded from rankings unless the area is explicitly district-named. A locality selector remains required for exact ranking. |
| CarryBee public calculator | No integration | `courier-hub` types only; no public calculator implementation found | `BUILD_MINIMAL` | The official calculator calls `GET https://api-merchant.carrybee.com/api/v2/orders/landing-price-calculation`. Adapter sends city-level IDs and weight. Merchant terms state COD can be part of the full service fee, but this request contains no COD amount, so COD totals remain unavailable pending calculator UI/API verification with COD enabled. |
| Steadfast public calculator | Stored slabs only | OrderShune adapter uses merchant API for booking; `courier-bd-sdk` uses caller-supplied rate cards | `BUILD_MINIMAL` | Official `/pricing` calls `GET /pricing/quote` with transparent district IDs and returns delivery and 1% COD charges. Verified against visible output. |
| Pathao published rates | Existing stored slabs | OrderShune Pathao adapter is booking-focused; SDK price-plan requires merchant auth | `REUSE_EXISTING` | Official help page updated 2026-05-21 provides ISD, suburbs, OSD and inter-district slabs with 1% COD. No merchant credentials are needed for the public comparison. |
| eCourier published rates | Listed as a courier but no active slabs | Official public pricing-information page | `BUILD_MINIMAL` | Added the verified inside-Dhaka card with weight increments and minimum COD. Outside-Dhaka metro/Thana distinction is explicit; the district-only selector leaves the outside rate reference-only. |
| Paperfly pricing | No active official slabs | Official pricing page and merchant terms conflict | `DEFER` | Added disputed reference rows with both sources disclosed; kept them out of ranked comparisons until the operator's contradictions are reconciled. |
| Bangladesh geography | Started as 18 hand-entered city labels | `courier-hub` has division/district/thana data; OrderShune has address normalization | `ADAPT_INTERNAL` | Added all 64 districts plus common Banglish aliases and directional route classes. This is adequate only for district-level cards; it does not encode upazila/union, neighborhoods, courier branch or delivery mode. REDX needs exact area IDs, eCourier distinguishes metro vs thana/union, and Sundarban's public calculator is branch/item-based. Do not imply exact location coverage until the hierarchical selector is implemented. |
| Rate provenance and freshness | Slab metadata existed but could overstate verification | OrderShune settlement logic demonstrates strict factual states | `ADAPT_INTERNAL` | Live quotes now override stored slabs and state “Live rate.” Delivery Tiger remains visible but excluded from definitive ranking until official pricing is verified. |
| Report and verification intake | Supabase policies allowed direct anonymous inserts, bypassing throttling | Existing CourierWise server functions already had validation and throttling | `REUSE_EXISTING` | Revoked public insert grants and removed anonymous insert policies. All submissions now pass through server-only handlers. |
| Courier booking adapters | Out of scope for the free comparison launch | OrderShune has real Pathao, REDX and Steadfast booking/status flows | `DEFER` | Booking requires merchant credentials and creates external parcels. Do not couple the free app to OrderShune or its production data. |
| Settlement parsing | Out of scope for launch | OrderShune has synthetic-tested settlement validation and explicit no-guess behavior | `DEFER` | Useful architecture reference for the later paid product; no customer statements or production data were copied. |
| Scheduled source monitoring | Daily GitHub Actions checks for live calculators and a limited source fingerprint | ChakriFit uses Supabase `pg_cron` and Edge Functions | `ADAPT_INTERNAL` | Expanded checks to Pathao, eCourier and Paperfly's official rate pages; source or calculator changes open a single review issue, without auto-publishing changed rates. No new paid service or database scheduler. |
| Bulk pricing | Existing static-slab comparison | Existing deterministic quote engine | `ADAPT_INTERNAL` | Bulk rankings now require a current, official, rank-eligible card for every parcel; community, disputed, stale and geographic-reference prices cannot be called cheapest. Live provider quote calls remain single-parcel only and are disclosed in the bulk UI. |
| API Anything | Not a runtime dependency | MIT-licensed traffic discovery tool | `DEFER` | Useful for endpoint discovery, but permanent browser automation would add operational cost and failure modes. Ordinary HTTP adapters are sufficient. |
| `courier-bd-sdk` | No dependency | MIT; typed Pathao/REDX/Steadfast clients, rate-card helper | `DEFER` | Valuable reference for authenticated future adapters. Its pricing does not solve the public-calculator problem, and adding the package now would duplicate the small live adapters. |
| `courier-hub` | No dependency | MIT; TypeScript courier types and Bangladesh location data | `DEFER` | Useful comparison and location reference, but its public pricing coverage does not justify another SDK dependency. |
| `bangladesh-api-docs` | No dependency | MIT; OpenAPI/Postman references and provider documentation | `ADOPT_OPEN_SOURCE` | Used as documentation evidence for REDX charge parameters, Pathao price-plan contracts, and provider validation. No runtime code was vendored. |
| Lovable build wrapper | Original project depended on it | Standard TanStack Start + Nitro Node server | `REUSE_EXISTING` | Replaced the wrapper with first-party Vite plugins. Build now emits `.output/server/index.mjs` for independent Node hosting. |

## Source snapshots inspected

- CourierWise: `9016270`
- OrderShune: `7eb9b41ea04df4ed938b9e62d9fc779000f5655f`
- ChakriFit: `95ac8490666addcb7d03706036e003cf88484c1d`
- `courier-bd-sdk`: `1cdf04c520db67b1db2ed1ad237872f86c39e457` (MIT)
- `courier-hub`: `86f90fc49c3f235ba87917e7632408afaec6c4b2` (MIT)
- `bangladesh-api-docs`: `d9bf44d939dec9f4ef189a729c08b9217bd844f2` (MIT)
- `api-anything`: `57f0abfa6d81ef2918a8b5210310e719fb6e6144` (MIT)

Current OrderShune research included merged COD reconciliation PR #28 and a review of closed PR #33's settlement validation work (synthetic fixtures only; no merchant records or settlement statements copied). OrderShune booking/status adapters were treated as merchant-authenticated workflows, not as public-pricing evidence. The reuse remains reference/adaptation only, with no shared runtime or production database.

No project secrets, merchant credentials, customer records, or production settlement files were copied.
