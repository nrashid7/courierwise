# Courier live verification evidence

Checked on 2026-12-12 America/Chicago using synthetic parcels. Requests were made only to public, unauthenticated calculator endpoints. The production adapters cache location metadata for 24 hours and are called only from server functions.

## Steadfast

- Public page: `https://steadfast.com.bd/pricing`
- Endpoint: `GET https://steadfast.com.bd/pricing/quote`
- Test route: Dhaka City to Chattogram
- Test parcel: 1 kg, BDT 1,500 COD
- Response: delivery `135`, COD `14`, merchant receives `1,351`
- Visible calculator output matched `৳135`, `৳14`, and `৳1,351`.
- Public rule: 1% COD and risk-management charge; VAT/tax excluded.

## REDX

- Public page: `https://redx.com.bd/`
- Location source: `GET https://api.redx.com.bd/v2/area-tree?sort=true`
- Endpoint: `GET https://api.redx.com.bd/v4/logistics/charge-calculator`
- Test route: Adabor (Mohammadpur) to Agargaon (Dhaka)
- Test parcel: 1 kg, BDT 1,500 selling price
- Response: delivery `65`, COD `0`
- Visible calculator showed a BDT 1,565 payable amount because it adds the COD cash to fees; CourierWise compares the `65` service cost.
- Public page states COD is 0% inside Dhaka and 1% outside Dhaka.

## CarryBee

- Public page: `https://carrybee.com/calculator`
- Cities: `GET https://api-merchant.carrybee.com/api/v2/country/1/cities`
- Endpoint: `GET https://api-merchant.carrybee.com/api/v2/orders/landing-price-calculation`
- Test route: Dhaka to Dhaka, Adabor zone
- Test parcel: 1 kg
- Response: delivery fee `70`
- Visible calculator showed `৳70`.
- The public calculator does not return a COD fee. CourierWise therefore excludes CarryBee from COD-inclusive totals until the merchant panel provides that fee.

## Pathao

- Official source: `https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/`
- Source updated: 2026-05-21
- Published columns: 0-200g, 0-500g, 500g-1kg, 1-2kg
- Inside Dhaka: 60 / 60 / 70 / 90
- Dhaka to suburbs: 80 / 80 / 100 / 130
- Dhaka to outside Dhaka: 110 / 110 / 130 / 170
- Outside Dhaka to outside Dhaka: 120 / 120 / 145 / 180
- COD: 1% for all deliveries

## Blockers and deferred providers

- eCourier’s public site exposes API/media-kit documents and a flipbook brochure, but no machine-readable public price table was found. Do not claim a live eCourier quote until a current rate card or authorized API response is verified.
- Paperfly pricing conflicts remain unresolved and were not enabled.
- Delivery Tiger remains a reference-only community rate and is excluded from the definitive cheapest ranking.
- Authenticated merchant rate APIs were not called and no merchant credentials were used.

## Reproduce

Run:

```bash
npm run verify:live
```

The same command runs daily in `.github/workflows/live-courier-check.yml`. A failure means a public source changed shape, became unavailable, or no longer matches its visible calculator output.
