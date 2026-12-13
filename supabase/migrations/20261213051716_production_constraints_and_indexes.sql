CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

ALTER TABLE public.courier_rate_slabs
  ADD CONSTRAINT courier_rate_slabs_weight_range_chk
    CHECK (min_weight >= 0 AND max_weight > min_weight),
  ADD CONSTRAINT courier_rate_slabs_money_chk
    CHECK (price >= 0 AND extra_kg_price >= 0 AND min_charge >= 0),
  ADD CONSTRAINT courier_rate_slabs_cod_chk
    CHECK (cod_percent >= 0 AND cod_percent <= 100 AND cod_fixed_fee >= 0),
  ADD CONSTRAINT courier_rate_slabs_source_url_chk
    CHECK (source_url IS NULL OR source_url ~* '^https://');

ALTER TABLE public.courier_rate_slabs
  ADD CONSTRAINT courier_rate_slabs_no_overlap
  EXCLUDE USING gist (
    courier_name WITH =,
    canonical_zone WITH =,
    numrange(min_weight, max_weight, '[)') WITH &&
  ) WHERE (active);

CREATE INDEX IF NOT EXISTS courier_rate_slabs_active_zone_idx
  ON public.courier_rate_slabs (canonical_zone)
  WHERE active;
CREATE INDEX IF NOT EXISTS courier_rate_slabs_courier_zone_idx
  ON public.courier_rate_slabs (courier_name, canonical_zone, min_weight);
CREATE INDEX IF NOT EXISTS courier_rate_slabs_updated_at_idx
  ON public.courier_rate_slabs (updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS zone_mappings_district_courier_uidx
  ON public.zone_mappings (lower(district), coalesce(courier_name, ''));
CREATE INDEX IF NOT EXISTS rate_reports_reviewed_created_idx
  ON public.rate_reports (reviewed, created_at DESC);
CREATE INDEX IF NOT EXISTS rate_verifications_status_created_idx
  ON public.rate_verifications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS submission_throttle_log_created_idx
  ON public.submission_throttle_log (created_at DESC);

REVOKE INSERT, UPDATE, DELETE ON public.courier_rates FROM anon, authenticated;
GRANT SELECT ON public.courier_rates TO anon, authenticated;
GRANT ALL ON public.courier_rates TO service_role;
