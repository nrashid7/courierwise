-- Keep all report, verification, and admin mutations behind validated RPCs.
-- The two SHA-256 digests are verifiers for randomly generated 256-bit secrets;
-- the corresponding plaintext values live only in Vercel's encrypted env store
-- and the developer's machine-bound DPAPI files.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.app_config (
  key text PRIMARY KEY,
  value text NOT NULL
);
REVOKE ALL ON private.app_config FROM PUBLIC, anon, authenticated;
INSERT INTO private.app_config (key, value) VALUES
  ('admin_passphrase_sha256', '08ac8a2bda118ce26c5af589b2bb078e7b67dd394218751d93428d41c1db4787'),
  ('proxy_secret_sha256', '42768cc7c35b0933229f1bab4dba8eb2faf35750670f79d7ff0a599eaae3166d')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

CREATE OR REPLACE FUNCTION private.hash_matches(p_value text, p_key text)
RETURNS boolean LANGUAGE sql STABLE
SET search_path = private, extensions, pg_temp AS $$
  SELECT encode(extensions.digest(coalesce(p_value, ''), 'sha256'), 'hex') =
    (SELECT value FROM private.app_config WHERE key = p_key);
$$;

CREATE OR REPLACE FUNCTION private.is_admin(p_passphrase text)
RETURNS boolean LANGUAGE sql STABLE
SET search_path = private, extensions, pg_temp AS $$
  SELECT private.hash_matches(p_passphrase, 'admin_passphrase_sha256')
    AND private.hash_matches(
      coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb)->>'x-courierwise-proxy',
      'proxy_secret_sha256'
    );
$$;

CREATE OR REPLACE FUNCTION private.request_ip(p_ip text, p_headers jsonb)
RETURNS text LANGUAGE plpgsql STABLE
SET search_path = private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.hash_matches(p_headers->>'x-courierwise-proxy', 'proxy_secret_sha256') THEN
    RAISE EXCEPTION 'Trusted CourierWise server required';
  END IF;
  RETURN left(coalesce(nullif(p_ip, ''), 'unknown'), 100);
END;
$$;
REVOKE ALL ON FUNCTION private.hash_matches(text, text), private.is_admin(text), private.request_ip(text, jsonb)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_rate_report(
  p_courier_name text, p_zone text, p_issue text, p_actual_amount numeric,
  p_user_weight numeric, p_user_cod_amount numeric, p_screenshot_note text,
  p_reporter_contact text, p_ip text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
DECLARE v_ip text; v_count integer;
BEGIN
  IF length(p_courier_name) NOT BETWEEN 1 AND 100
    OR length(p_issue) NOT BETWEEN 3 AND 2000
    OR (p_zone IS NOT NULL AND length(p_zone) > 100)
    OR (p_actual_amount IS NOT NULL AND (p_actual_amount < 0 OR p_actual_amount > 1000000))
    OR (p_user_weight IS NOT NULL AND (p_user_weight < 0 OR p_user_weight > 1000))
    OR (p_user_cod_amount IS NOT NULL AND (p_user_cod_amount < 0 OR p_user_cod_amount > 10000000))
    OR (p_screenshot_note IS NOT NULL AND length(p_screenshot_note) > 1000)
    OR (p_reporter_contact IS NOT NULL AND length(p_reporter_contact) > 200)
  THEN RAISE EXCEPTION 'Invalid report submission'; END IF;
  v_ip := private.request_ip(p_ip, coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb));
  SELECT count(*) INTO v_count FROM public.submission_throttle_log
    WHERE ip = v_ip AND kind = 'report' AND created_at >= now() - interval '1 hour';
  IF v_count >= 5 THEN RAISE EXCEPTION 'Too many reports from your network. Please try again later.'; END IF;
  INSERT INTO public.submission_throttle_log (ip, kind) VALUES (v_ip, 'report');
  INSERT INTO public.rate_reports (courier_name, zone, issue, actual_amount, user_weight, user_cod_amount, screenshot_note, reporter_contact)
    VALUES (p_courier_name, p_zone, p_issue, p_actual_amount, p_user_weight, p_user_cod_amount, p_screenshot_note, p_reporter_contact);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_rate_verification(
  p_slab_id uuid, p_courier_name text, p_zone text, p_weight numeric,
  p_submitted_price numeric, p_evidence_url text, p_submitter_contact text,
  p_notes text, p_ip text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
DECLARE v_ip text; v_count integer;
BEGIN
  IF length(p_courier_name) NOT BETWEEN 1 AND 100
    OR (p_zone IS NOT NULL AND length(p_zone) > 100)
    OR (p_weight IS NOT NULL AND (p_weight < 0 OR p_weight > 1000))
    OR (p_submitted_price IS NOT NULL AND (p_submitted_price < 0 OR p_submitted_price > 1000000))
    OR (p_evidence_url IS NOT NULL AND (length(p_evidence_url) > 500 OR p_evidence_url !~* '^https://'))
    OR (p_submitter_contact IS NOT NULL AND length(p_submitter_contact) > 200)
    OR (p_notes IS NOT NULL AND length(p_notes) > 2000)
  THEN RAISE EXCEPTION 'Invalid verification submission'; END IF;
  v_ip := private.request_ip(p_ip, coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb));
  SELECT count(*) INTO v_count FROM public.submission_throttle_log
    WHERE ip = v_ip AND kind = 'verification' AND created_at >= now() - interval '1 hour';
  IF v_count >= 5 THEN RAISE EXCEPTION 'Too many verifications from your network. Please try again later.'; END IF;
  INSERT INTO public.submission_throttle_log (ip, kind) VALUES (v_ip, 'verification');
  INSERT INTO public.rate_verifications (slab_id, courier_name, zone, weight, submitted_price, evidence_url, submitter_contact, notes)
    VALUES (p_slab_id, p_courier_name, p_zone, p_weight, p_submitted_price, p_evidence_url, p_submitter_contact, p_notes);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_slabs(p_passphrase text)
RETURNS SETOF public.courier_rate_slabs LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY SELECT * FROM public.courier_rate_slabs ORDER BY courier_name, zone, min_weight;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_slab(p_passphrase text, p_slab jsonb, p_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
DECLARE v_min numeric := (p_slab->>'min_weight')::numeric; v_max numeric := (p_slab->>'max_weight')::numeric;
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF v_min IS NULL OR v_max IS NULL OR v_min < 0 OR v_max <= v_min THEN RAISE EXCEPTION 'Invalid slab weight range'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.courier_rate_slabs (
      courier_name, zone, canonical_zone, min_weight, max_weight, price, cod_percent, cod_fixed_fee,
      extra_kg_price, min_charge, estimated_delivery_time, notes, source_url, source_type,
      verification_status, confidence_score, estimated_flag, verified_by, last_verified_date, last_verified_at, active
    ) VALUES (
      p_slab->>'courier_name', p_slab->>'zone', p_slab->>'canonical_zone', v_min, v_max,
      (p_slab->>'price')::numeric, (p_slab->>'cod_percent')::numeric, (p_slab->>'cod_fixed_fee')::numeric,
      (p_slab->>'extra_kg_price')::numeric, (p_slab->>'min_charge')::numeric,
      p_slab->>'estimated_delivery_time', p_slab->>'notes', p_slab->>'source_url', p_slab->>'source_type',
      p_slab->>'verification_status', (p_slab->>'confidence_score')::numeric,
      coalesce((p_slab->>'estimated_flag')::boolean, true), p_slab->>'verified_by',
      nullif(p_slab->>'last_verified_date', '')::date, now(), coalesce((p_slab->>'active')::boolean, true)
    );
  ELSE
    UPDATE public.courier_rate_slabs SET
      courier_name=p_slab->>'courier_name', zone=p_slab->>'zone', canonical_zone=p_slab->>'canonical_zone',
      min_weight=v_min, max_weight=v_max, price=(p_slab->>'price')::numeric,
      cod_percent=(p_slab->>'cod_percent')::numeric, cod_fixed_fee=(p_slab->>'cod_fixed_fee')::numeric,
      extra_kg_price=(p_slab->>'extra_kg_price')::numeric, min_charge=(p_slab->>'min_charge')::numeric,
      estimated_delivery_time=p_slab->>'estimated_delivery_time', notes=p_slab->>'notes',
      source_url=p_slab->>'source_url', source_type=p_slab->>'source_type',
      verification_status=p_slab->>'verification_status', confidence_score=(p_slab->>'confidence_score')::numeric,
      estimated_flag=coalesce((p_slab->>'estimated_flag')::boolean, true), verified_by=p_slab->>'verified_by',
      last_verified_date=nullif(p_slab->>'last_verified_date', '')::date, last_verified_at=now(),
      active=coalesce((p_slab->>'active')::boolean, true), updated_at=now() WHERE id=p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Slab not found'; END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_slab(p_passphrase text, p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  DELETE FROM public.courier_rate_slabs WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Slab not found'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_toggle_slab(p_passphrase text, p_id uuid, p_active boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  UPDATE public.courier_rate_slabs SET active=p_active, updated_at=now() WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Slab not found'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_list_rate_reports(p_passphrase text)
RETURNS SETOF public.rate_reports LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY SELECT * FROM public.rate_reports ORDER BY created_at DESC;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_mark_report_reviewed(p_passphrase text, p_id uuid, p_reviewed boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  UPDATE public.rate_reports SET reviewed=p_reviewed WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_list_rate_verifications(p_passphrase text)
RETURNS SETOF public.rate_verifications LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY SELECT * FROM public.rate_verifications ORDER BY created_at DESC;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_update_verification_status(p_passphrase text, p_id uuid, p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private, extensions, pg_temp AS $$
BEGIN
  IF NOT private.is_admin(p_passphrase) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF p_status NOT IN ('pending','approved','rejected','merged') THEN RAISE EXCEPTION 'Invalid verification status'; END IF;
  UPDATE public.rate_verifications SET status=p_status WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Verification not found'; END IF;
END; $$;

REVOKE ALL ON FUNCTION public.submit_rate_report(text,text,text,numeric,numeric,numeric,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_rate_verification(uuid,text,text,numeric,numeric,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_slabs(text), public.admin_upsert_slab(text,jsonb,uuid),
  public.admin_delete_slab(text,uuid), public.admin_toggle_slab(text,uuid,boolean),
  public.admin_list_rate_reports(text), public.admin_mark_report_reviewed(text,uuid,boolean),
  public.admin_list_rate_verifications(text), public.admin_update_verification_status(text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_rate_report(text,text,text,numeric,numeric,numeric,text,text,text),
  public.submit_rate_verification(uuid,text,text,numeric,numeric,text,text,text,text),
  public.admin_list_slabs(text), public.admin_upsert_slab(text,jsonb,uuid),
  public.admin_delete_slab(text,uuid), public.admin_toggle_slab(text,uuid,boolean),
  public.admin_list_rate_reports(text), public.admin_mark_report_reviewed(text,uuid,boolean),
  public.admin_list_rate_verifications(text), public.admin_update_verification_status(text,uuid,text)
  TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.rate_reports, public.rate_verifications FROM anon, authenticated;
REVOKE SELECT ON public.rate_reports, public.rate_verifications FROM anon, authenticated;
