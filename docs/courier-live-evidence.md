# Courier pricing source review

Reviewed 2026-12-13. Synthetic parcels only. Public unauthenticated calculator endpoints are used server-side; no merchant credentials or customer data are used. `VERIFIED` refers to checking the linked official source on this date; it does not mean a courier approved CourierWise or that a negotiated merchant contract matches the public standard rate.

## Pricing acquisition by courier

| Courier | Acquisition method | Current comparison treatment |
| --- | --- | --- |
| REDX | Public calculator `GET https://api.redx.com.bd/v4/logistics/charge-calculator`; area IDs from `GET https://api.redx.com.bd/v2/area-tree?sort=true`. | Live delivery and COD quote; public calculator UI and response are compared by the daily Playwright check. |
| Steadfast | Public calculator `GET https://steadfast.com.bd/pricing/quote` with origin/destination districts, parcel type, weight, service, delivery type and COD. | Live delivery and 1% COD/risk charge; VAT/tax excluded. Negotiated merchant rates and parcel size can change the bill. |
| CarryBee | Public calculator `GET https://api-merchant.carrybee.com/api/v2/orders/landing-price-calculation`. | Live delivery charge only. Public response omits COD; no COD-inclusive total is ranked or fabricated. |
| Pathao | Official weight/route card; no unauthenticated public pricing API found. | Published standard delivery slabs. Dhaka metro COD stays disputed because the help article says 1% for all orders while the current courier page FAQ says 0.5% in Dhaka metro and 1% outside. Dhaka metro Pathao rows are reference-only until reconciled. Public rates exclude VAT/tax. |
| eCourier | Official public merchant-plan card. | Inside Dhaka is a verified published rate: ৳80 through 1 kg, +৳30 per started additional kg, COD `max(1%, ৳10)`. Outside-Dhaka metro is ৳130; thana/union is ৳160; COD is `max(2%, ৳20)`. The district-only picker cannot tell a metro from a thana/union, so the ৳130 outside row is visibly reference-only and excluded from ranking. Tax treatment is not stated on the source page. |
| Paperfly | Official pricing page plus official merchant terms. | Reference-only. The pricing page and terms disagree on same-city COD (0% vs 0.5%), additional-kg amounts, and some zone pricing. Conflicting rows are labelled `Disputed` and excluded from rankings. |
| Delivery Tiger | No current official public tariff or permitted public calculator verified. | Existing community-sourced numbers remain reference-only and excluded from rankings. |

## Live calculator evidence

The UI/network regression script visits each official calculator, captures the calculator response and confirms the visible result matches.

### Steadfast

- Page: <https://steadfast.com.bd/pricing>
- Endpoint: `GET /pricing/quote`
- Synthetic route: Dhaka City → Chattogram; 1 kg; COD ৳1,500
- Response and visible UI: delivery ৳135, COD/risk charge ৳14, merchant receives ৳1,351.
- The calculator describes standard rates, says negotiated merchants are billed on their negotiated rates, and excludes VAT/tax.

### REDX

- Page: <https://redx.com.bd/>
- Location source: `GET https://api.redx.com.bd/v2/area-tree?sort=true`
- Endpoint: `GET https://api.redx.com.bd/v4/logistics/charge-calculator`
- Synthetic route: Adabor (Mohammadpur) → Agargaon (Dhaka); 1 kg; product value ৳1,500
- Response: delivery ৳65, COD fee ৳0 inside Dhaka. The displayed ৳1,565 is payable cash including the product price, not a ৳1,565 delivery cost.

### CarryBee

- Page: <https://carrybee.com/calculator>
- City lookup: `GET https://api-merchant.carrybee.com/api/v2/country/1/cities`
- Endpoint: `GET https://api-merchant.carrybee.com/api/v2/orders/landing-price-calculation`
- Synthetic route: Dhaka / Adabor → Dhaka / Adabor; 1 kg
- Response and visible UI: delivery ৳70. The public response has no COD fee field, so the total stays incomplete.

## Official published cards

### Pathao

Source card: <https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/> (latest update shown as 2026-05-21). Weight columns are 0–200 g, 0–500 g, 500 g–1 kg and 1–2 kg.

| Official route class | 0–500 g | 500 g–1 kg | 1–2 kg |
| --- | ---: | ---: | ---: |
| Inside Dhaka → inside Dhaka | ৳60 | ৳70 | ৳90 |
| Inside Dhaka → suburbs | ৳80 | ৳100 | ৳130 |
| Inside Dhaka → outside Dhaka | ৳110 | ৳130 | ৳170 |
| Suburbs → same city | ৳60 | ৳70 | ৳90 |
| Suburbs → inside Dhaka | ৳80 | ৳100 | ৳130 |
| Suburbs → different suburban city | ৳80 | ৳100 | ৳130 |
| Suburbs → outside Dhaka | ৳110 | ৳130 | ৳170 |
| Outside Dhaka → same city | ৳60 | ৳70 | ৳90 |
| Outside Dhaka → inside Dhaka | ৳110 | ৳130 | ৳170 |
| Outside Dhaka → suburbs | ৳110 | ৳130 | ৳170 |
| Outside Dhaka → another outside-Dhaka city | ৳120 | ৳145 | ৳180 |

For weights above 2 kg, the official page lists +৳15/kg for same-city and +৳25/kg for inter-city routes. See the source link for its full route definitions. It excludes VAT/tax and adds a 50% return charge outside Dhaka. COD conflict is described above; current source text is monitored daily.

### eCourier

Source card: <https://ecourier.com.bd/pricing-information/>. The standard plan lists inside Dhaka next-day standard ৳80, outside-Dhaka metro ৳130, outside-Dhaka thana/union ৳160, up to 1 kg; each additional started kg adds ৳30. COD is the higher of 1% or ৳10 inside, and the higher of 2% or ৳20 outside. Same-day and guaranteed services are marked unavailable and are not included.

### Paperfly

Sources: [published pricing page](https://paperfly.com.bd/pricing) and [merchant terms](https://www.paperfly.com.bd/terms), updated 2026-11-08. Terms list same-city ৳70, periphery/suburb ৳110, rest of Bangladesh ৳130; additional kg ৳15/৳15/৳30; COD 0.5% same city and 1% elsewhere; VAT/tax included. The pricing page shows same-city ৳70, additional kg ৳20 in its table, says same-city COD is 0%, and its calculator footnotes give different over-2-kg rules. Do not use the shown reference figures as a definitive quote until Paperfly resolves the discrepancies.

## Other researched operators

- Sundarban's current official homepage has a live weight-based calculator requiring branches, item type and parcel information, but it returns an approximate cost/contact prompt in the public page, with no publicly displayed merchant COD commission. It is not comparable to an e-commerce COD total yet: <https://sundarban.com.bd/>.
- Delivery Tiger's previously identified public numbers come from community sources; no official public tariff was verified. Do not rank them.
- Do not infer a charge for an operator whose official tariff, calculator response, service type or COD component is unavailable.

## Monitoring and reproducing

- `npm run verify:live` checks REDX, CarryBee and Steadfast in official browser calculators and matches the observed UI with captured public HTTP responses.
- The daily GitHub Actions workflow fingerprints Pathao, eCourier and Paperfly's official pricing/terms pages. If a source changes or a calculator check fails, it opens one review issue and never edits rates automatically.
- `npm run verify:published` reproduces the official source checks.
- No authenticated merchant pricing was requested. Public standard prices may differ from negotiated account prices.
