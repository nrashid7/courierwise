-- Public submissions must pass through the server functions so honeypots and
-- IP throttling cannot be bypassed through PostgREST.

REVOKE INSERT ON public.rate_reports FROM anon, authenticated;
REVOKE INSERT ON public.rate_verifications FROM anon, authenticated;

DROP POLICY IF EXISTS "Anyone can submit a valid rate report"
  ON public.rate_reports;
DROP POLICY IF EXISTS "Anyone can submit a verification"
  ON public.rate_verifications;

GRANT ALL ON public.rate_reports TO service_role;
GRANT ALL ON public.rate_verifications TO service_role;
