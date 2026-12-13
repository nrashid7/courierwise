-- Preserve Pathao's distinct official prices in both Dhaka-suburb directions.
ALTER TABLE public.courier_rate_slabs
  DROP CONSTRAINT courier_rate_slabs_canonical_zone_chk;

ALTER TABLE public.courier_rate_slabs
  ADD CONSTRAINT courier_rate_slabs_canonical_zone_chk
  CHECK (canonical_zone IN (
    'INSIDE_DHAKA', 'SUBURBAN', 'OUTSIDE_DHAKA', 'INTER_DISTRICT',
    'INBOUND_DHAKA', 'LOCAL_DISTRICT', 'SUBURBAN_CROSS_CITY',
    'SUBURBAN_TO_OUTSIDE', 'OUTSIDE_TO_SUBURBAN'
  ));

INSERT INTO public.courier_rate_slabs
  (courier_name, zone, canonical_zone, min_weight, max_weight, price, extra_kg_price,
   cod_percent, cod_fixed_fee, min_charge, estimated_delivery_time, notes,
   verification_status, confidence_score, estimated_flag, source_url, source_type,
   verified_by, last_verified_date, last_verified_at, active)
VALUES
  ('Pathao','Dhaka suburbs to outside Dhaka','SUBURBAN_TO_OUTSIDE',0,0.5,110,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Suburbs-to-OSD route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Dhaka suburbs to outside Dhaka','SUBURBAN_TO_OUTSIDE',0.5,1,130,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Suburbs-to-OSD route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Dhaka suburbs to outside Dhaka','SUBURBAN_TO_OUTSIDE',1,2,170,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. Suburbs-to-OSD route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Outside Dhaka to Dhaka suburbs','OUTSIDE_TO_SUBURBAN',0,0.5,110,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. OSD-to-suburbs route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Outside Dhaka to Dhaka suburbs','OUTSIDE_TO_SUBURBAN',0.5,1,130,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. OSD-to-suburbs route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true),
  ('Pathao','Outside Dhaka to Dhaka suburbs','OUTSIDE_TO_SUBURBAN',1,2,170,25,1,0,0,'72 hours','Official published standard rate card checked 2026-12-13. OSD-to-suburbs route. COD 1%; VAT/tax excluded; return fee is 50% of delivery outside Dhaka.','VERIFIED',0.95,false,'https://help.pathao.com/what-is-the-delivery-charge-inside-or-outside-the-city/','official','CourierWise official-source review','2026-12-13','2026-12-13 06:25:00+00',true);
