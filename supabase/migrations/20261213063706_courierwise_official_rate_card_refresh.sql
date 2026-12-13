-- Expand directional route classes and refresh official published pricing.
-- All rates are standard public merchant rates, not negotiated merchant prices.

ALTER TABLE public.courier_rate_slabs
  DROP CONSTRAINT courier_rate_slabs_canonical_zone_chk;

ALTER TABLE public.courier_rate_slabs
  ADD CONSTRAINT courier_rate_slabs_canonical_zone_chk
  CHECK (canonical_zone IN (
    'INSIDE_DHAKA', 'SUBURBAN', 'OUTSIDE_DHAKA', 'INTER_DISTRICT',
    'INBOUND_DHAKA', 'LOCAL_DISTRICT', 'SUBURBAN_CROSS_CITY'
  ));

-- Pathao's dated help card is the authority for delivery slabs. Its help article
-- says COD is 1% everywhere, while its current courier page FAQ says 0.5% in
-- Dhaka metro and 1% outside. Keep Dhaka COD rows visible but disputed.
UPDATE public.courier_rate_slabs
SET source_url = 'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/',
    source_type = 'official',
    verification_status = CASE WHEN canonical_zone = 'INSIDE_DHAKA' THEN 'DISPUTED' ELSE 'VERIFIED' END,
    confidence_score = CASE WHEN canonical_zone = 'INSIDE_DHAKA' THEN 0.65 ELSE 0.95 END,
    extra_kg_price = CASE WHEN canonical_zone IN ('INSIDE_DHAKA','LOCAL_DISTRICT') THEN 15 ELSE 25 END,
    cod_percent = CASE WHEN canonical_zone = 'INSIDE_DHAKA' THEN 0.5 ELSE 1 END,
    estimated_flag = false,
    notes = CASE
      WHEN canonical_zone = 'INSIDE_DHAKA' THEN 'Official delivery slab checked 2026-12-13. COD is disputed: help article says 1% for all deliveries; current courier page FAQ says 0.5% inside Dhaka metro. VAT/tax excluded; return fee is 50% of delivery outside Dhaka.'
      ELSE 'Official published standard rate card checked 2026-12-13. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.'
    END,
    last_verified_date = '2026-12-13',
    last_verified_at = '2026-12-13 06:25:00+00',
    verified_by = 'CourierWise official-source review'
WHERE courier_name = 'Pathao' AND active = true;

-- Fill the directional Pathao groups documented on the same official card.
INSERT INTO public.courier_rate_slabs
  (courier_name, zone, canonical_zone, min_weight, max_weight, price, extra_kg_price,
   cod_percent, cod_fixed_fee, min_charge, estimated_delivery_time, notes,
   verification_status, confidence_score, estimated_flag, source_url, source_type,
   verified_by, last_verified_date, last_verified_at, active)
VALUES
  ('Pathao','Inbound to Dhaka','INBOUND_DHAKA',0,0.5,110,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Inbound to Dhaka','INBOUND_DHAKA',0.5,1,130,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Inbound to Dhaka','INBOUND_DHAKA',1,2,170,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Same district outside Dhaka','LOCAL_DISTRICT',0,0.5,60,15,1,0,0,'24 hours','Official published standard rate card checked 2026-12-13. Same-city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Same district outside Dhaka','LOCAL_DISTRICT',0.5,1,70,15,1,0,0,'24 hours','Official published standard rate card checked 2026-12-13. Same-city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Same district outside Dhaka','LOCAL_DISTRICT',1,2,90,15,1,0,0,'24 hours','Official published standard rate card checked 2026-12-13. Same-city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Between suburban cities','SUBURBAN_CROSS_CITY',0,0.5,80,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Different suburban city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Between suburban cities','SUBURBAN_CROSS_CITY',0.5,1,100,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Different suburban city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Between suburban cities','SUBURBAN_CROSS_CITY',1,2,130,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Different suburban city rate. COD 1%; VAT/tax excluded.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true);

-- Published eCourier rates. The district picker cannot distinguish a metro from
-- a thana/union drop, so the outside-Dhaka row is deliberately reference-only.
INSERT INTO public.courier_rate_slabs
  (courier_name, zone, canonical_zone, min_weight, max_weight, price, extra_kg_price,
   cod_percent, cod_fixed_fee, min_charge, estimated_delivery_time, notes,
   verification_status, confidence_score, estimated_flag, source_url, source_type,
   verified_by, last_verified_date, last_verified_at, active)
VALUES
  ('eCourier','Inside Dhaka','INSIDE_DHAKA',0,1,80,30,1,10,0,'24–48 hours','Official standard plan checked 2026-12-13. Up to 1 kg; each started additional kg ৳30. COD is the greater of 1% or ৳10. Tax treatment is not stated on the public pricing page.','VERIFIED',0.95,false,'https://ecourier.com.bd/pricing-information/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('eCourier','Dhaka to Outside Dhaka','OUTSIDE_DHAKA',0,1,130,30,2,20,0,'3–4 days','Reference only: official card lists Outside Dhaka Metro ৳130 and Thana/union ৳160, but CourierWise currently selects districts rather than metro vs thana/union localities. Up to 1 kg; each started additional kg ৳30. COD is the greater of 2% or ৳20. Tax treatment is not stated on the public pricing page.','VERIFIED',0.95,false,'https://ecourier.com.bd/pricing-information/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Paperfly','Inside Dhaka','INSIDE_DHAKA',0,1,70,0,0.5,0,0,'24 hours','Official pages conflict: pricing page says same-city COD 0% and additional kg ৳20; terms say COD 0.5% and additional kg ৳15. Other zone charges also differ. Reference only pending reconciliation.','DISPUTED',0.5,false,'https://paperfly.com.bd/pricing','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Paperfly','Dhaka suburbs','SUBURBAN',0,1,110,0,1,0,0,'24–72 hours','Official pages conflict: pricing page calculator and footnotes do not reconcile with terms schedule (suburb ৳110; extra kg differs). COD outside same-city is listed as 1%. Reference only pending reconciliation.','DISPUTED',0.5,false,'https://paperfly.com.bd/pricing','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Paperfly','Dhaka to Outside Dhaka','OUTSIDE_DHAKA',0,1,130,0,1,0,0,'24–72 hours','Official pages conflict: terms schedule lists ৳130 for rest of Bangladesh and ৳30 per additional kg; pricing calculator describes different over-2-kg charges. COD outside same-city is listed as 1%. Reference only pending reconciliation.','DISPUTED',0.5,false,'https://paperfly.com.bd/pricing','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Paperfly','Outside Dhaka to Outside Dhaka','INTER_DISTRICT',0,1,130,0,1,0,0,'24–72 hours','Official terms schedule covers rest-of-Bangladesh delivery; the pricing page does not reconcile all route classes and weight rules. COD outside same-city is listed as 1%. Reference only pending reconciliation.','DISPUTED',0.5,false,'https://paperfly.com.bd/pricing','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Paperfly','Same district outside Dhaka','LOCAL_DISTRICT',0,1,70,0,0.5,0,0,'24 hours','Official pages conflict: pricing page says same-city COD 0% and additional kg ৳20; terms say COD 0.5% and additional kg ৳15. Reference only pending reconciliation.','DISPUTED',0.5,false,'https://paperfly.com.bd/pricing','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true);
