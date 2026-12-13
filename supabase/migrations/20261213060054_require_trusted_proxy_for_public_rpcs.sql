-- Public RPCs remain callable with the public Supabase key, but only the
-- CourierWise server can use them. Admin RPCs require both server proof and
-- the separate admin passphrase; submission IPs are accepted only with proof.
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
