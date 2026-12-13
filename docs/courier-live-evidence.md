# Courier pricing source review

Reviewed 2026-12-13. Synthetic parcels only. Public unauthenticated calculator endpoints are used server-side; no merchant credentials or customer data are used. `VERIFIED` refers to checking the linked official source on this date; it does not mean a courier approved CourierWise or that a negotiated merchant contract matches the public standard rate.

## Pricing acquisition by courier

| Courier | Acquisition method | Current comparison treatment |
| --- | --- | --- |
| REDX | Public calculator `GET https://api.redx.com.bd/v4/logistics/charge-calculator`; area IDs from `GET https://api.redx.com.bd/v2/area-tree?sort=true`. | Live delivery and COD quote; public calculator UI and response are compared by the daily Playwright check. |
| Steadfast | Public calculator `GET https://steadfast.com.bd/pricing/quote` with origin/destination districts, parcel type, weight, service, delivery type and COD. | Live delivery and 1% COD/risk charge; VAT/tax excluded. Negotiated merchant rates and parcel size can change the bill. |
| CarryBee | Official calculator uses `GET /api/v2/country/1/cities`, `GET /api/v2/cities/available-zones?city_id=…`, then `GET /api/v2/orders/landing-price-calculation` with city and zone IDs. | Live delivery charge for the selected city/zone pair. The public calculator has no COD input, so a COD-inclusive total remains unavailable and is never fabricated. |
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

## Location coverage and additional courier audit

Reviewed 2026-12-13. The compare form now collects a district and a locality from live REDX and CarryBee address lists. Provider IDs are resolved independently and an exact area mismatch suppresses that provider's quote. A locality is still not a street address, and provider coverage/price detail differs by courier.

| Operator | Public evidence found | Location/pricing dimensions and decision |
| --- | --- | --- |
| REDX | Official calculator area tree and quote endpoint; calculator UI selects district then exact area and sends area IDs. | Quotes now require exact pickup/delivery area names and resolve IDs within the selected district; no arbitrary fallback area. Pickup and home-delivery/COD availability flags are enforced. Delivery and COD are live for the exact selected areas. Street number is not an API quote input. |
| Steadfast | Official pricing calculator accepts pickup district, delivery district, parcel category, weight, service, delivery mode and COD. Coverage page indexes district → upazila → union; merchant booking API takes a free-text full recipient address. | Price calculator itself is district-level. CourierWise shows that scope in quote notes; defaults to regular home delivery and current weight/COD. It does not ask dimensions, so oversize charges may change the bill. The coverage page says remote unions can take longer; terms disclose possible off-grid charges, 1% COD after delivery charge, VAT/tax excluded, negotiated rates, and return treatment. |
| CarryBee | Official calculator UI selects city then zone. It calls `GET /api/v2/country/1/cities`, `GET /api/v2/cities/available-zones?city_id=…`, then passes `from_city_id`, `city_id`, `from_zone_id`, and `zone_id` to `GET /api/v2/orders/landing-price-calculation`. | CourierWise now fetches the live zone lists and sends exact zone IDs for the selected origin/destination. The public calculator has no COD input. Merchant terms say the service fee may include COD and failed/cancelled return service adds 30% of original delivery charge. COD totals remain unavailable, not assumed zero. |
| eCourier | Official public plan card and official merchant API PDF. API address structure uses city, thana, area/address, and supports area/postcode lookups; those location endpoints require merchant credentials. | Outside Dhaka requires metro (৳130) vs thana/union (৳160); current user-selected locality does not establish eCourier's metro/union classification. Outside rate stays reference-only. Weight is up to 1 kg then +৳30 per started kg; COD minimums/percent differ in/outside. |
| Sundarban | Official non-document/gift-item service page lists yellow poly 200g–1kg: ৳110 office / ৳120 home; white poly 1–2kg: ৳150/৳160; blue poly 2–3kg: ৳210/৳220. Official rate chart adds surcharges to item base fares, including home delivery +20%, transit +50%, upazila +20%, union +100%. The official homepage calculator needs origin branch, destination branch, item and parcel inputs and only displays an approximate/contact result publicly. | Keep out of comparable merchant COD rankings: the published poly rates are retail non-doc/gift service, not confirmed e-commerce/condition rates; route/branch, item category, rural surcharge and COD/condition commission are not resolved by our current inputs. Never apply these blanket rates to ecommerce COD. Sources: <https://operation.sundarbancourierltd.com/Service/ScsService>, <https://rate.sundarbancourierltd.com/>, <https://sundarban.com.bd/>. |
| D.M. Courier (DMC) | Official home page publishes 1/2/3kg values: inside Dhaka ৳70/85/100; Dhaka Division outside Dhaka ৳150/180/210; Narayanganj District ৳100/115/130; outside Dhaka Division ৳130/160/190. | This is materially useful published data, but the table does not define origin/destination direction or town vs upazila/union, and publishes no COD, return, VAT, or merchant-plan treatment. Do not inject as a COD-inclusive ranked quote. Verify route definitions, fee rules, and e-commerce applicability with DMC. Source: <https://dmcourierbd.com/>. |
| AJR | Official site confirms e-commerce delivery, merchant registration and 64-district coverage; no public tariff/calculator found. | Request a quote/merchant terms; no rate to seed. Source: <https://ajrcms.ajrgroupbd.org/>. |
| Janani Express | Official terms/FAQ say charges depend on size, weight and distance and are provided at booking; bookings are currently at physical offices. | No public rate card. Third-party flat prices are not used because they lack official route, service, freshness, COD, and tax terms. Sources: <https://jananiexpress.com/faqs>, <https://jananiexpress.com/terms-and-condition>. |
| S.A. Paribahan | Official branch/service information, but no public standardized e-commerce rate card or calculator located. | Branch, product, weight/size, COD/condition and delivery method need confirmation. Exclude unsourced blogs/social rates. |
| Delivery Tiger | No current official public tariff/calculator verified in this review. | Existing community numbers remain reference-only and excluded from rankings. |

### Location data corrections still needed

- Expand the selector from 64 districts and a few suburban labels to hierarchical district → upazila/area (and where provider-required, union/branch) choices. Preserve provider-specific IDs instead of converting precise inputs back to a district.
- Add a delivery-mode selector where the source distinguishes home vs office/point; add parcel dimensions/service type only where the courier uses them in its live quote.
- Until then, label district-level calculator outputs as district-level, and suppress rank eligibility when the courier's pricing depends on a more precise locality. Do not claim nationwide exact coverage from a 64-district list.
- Do not compare prices from retail branch couriers with e-commerce COD tariffs unless service type, COD collection fee, returns, extra-area charges, and taxes are known.

## Monitoring and reproducing

- `npm run verify:live` checks REDX, CarryBee and Steadfast in official browser calculators and matches the observed UI with captured public HTTP responses.
- The daily GitHub Actions workflow fingerprints Pathao, eCourier and Paperfly's official pricing/terms pages. If a source changes or a calculator check fails, it opens one review issue and never edits rates automatically.
- `npm run verify:published` reproduces the official source checks.
- No authenticated merchant pricing was requested. Public standard prices may differ from negotiated account prices.
