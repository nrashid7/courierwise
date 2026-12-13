# CourierWise deployment

CourierWise builds as a standalone TanStack Start application with Nitro using the Node server preset. It does not depend on Lovable at build or runtime.

## Requirements

- Node.js 22.12 or newer
- Bun 1.2 or newer for the lockfile
- A Supabase project
- HTTPS and a reverse proxy in front of the Node process

## Environment

Copy `.env.example` to `.env` and fill:

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | server | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | server | Public key used by SSR reads |
| `SUPABASE_PROXY_SECRET` | server secret | Signs trusted proxy IPs to the database RPC layer |
| `ADMIN_PASSPHRASE` | server secret | Temporary admin gate |
| `VITE_SUPABASE_URL` | public | Browser Supabase URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | public | Browser publishable key |
| `VITE_SITE_URL` | public | Canonical public origin, no trailing slash |
| `VITE_PLAUSIBLE_DOMAIN` | optional public | Plausible domain |
| `VITE_GA4_ID` | optional public | GA4 measurement ID |

The service-role key is not required by the application. Writes run through validated security-definer RPCs and the public Supabase key.

## Database

Apply all files in `supabase/migrations/` in filename order.

Production uses the isolated Supabase project `courierwise-production` in `ap-southeast-1`. The migration filenames match the applied project migration history. The final migrations add database constraints and indexes, route every submission/admin mutation through validated RPCs, and move `btree_gist` into the Supabase `extensions` schema. The RPC migration stores SHA-256 verifiers for the generated admin and trusted proxy secrets; plaintext values are stored as encrypted Vercel environment variables and in machine-bound DPAPI files under `%LOCALAPPDATA%\CourierWise`.

The rate-card refresh migration `20261213063706_courierwise_official_rate_card_refresh.sql` expands directional zones, refreshes Pathao's official slab provenance, and adds eCourier and disputed Paperfly reference rows. `20261213064052_directional_suburban_rate_classes.sql` preserves Pathao's separate suburban-to-district directions. Both have been applied to production and verified by read-only queries. Their changes do not remove or rewrite user submissions.

Before the cutover:

1. Take a Supabase database backup or point-in-time recovery marker.
2. Apply pending migrations.
3. Verify anonymous roles cannot insert directly into `rate_reports` or `rate_verifications`.
4. Verify anonymous/authenticated roles can only select active rate slabs.
5. Submit one synthetic report and one verification through the app.
6. Confirm both appear in `/admin` with the passphrase.

`20261213051650_close_public_submission_bypass.sql` removes the direct PostgREST insert path that bypassed server-side honeypot and IP throttling. `20261213052115_production_rpc_security_boundary.sql` defines the protected write and admin RPCs. `20261213055635_move_btree_gist_to_extensions.sql` clears the Supabase extension-in-public security warning.

Public reads use the Supabase publishable key and RLS. The Vercel server forwards a client IP only with the private proxy header; the database ignores forwarded IPs without that proof. Do not add a Supabase service-role key to Vercel.

Supabase's static database linter still reports the public `SECURITY DEFINER` RPCs because they are callable with the publishable key. This is intentional for the server-only write/admin gateway: submissions require the private proxy secret, and admin calls require both that secret and the admin passphrase. The live database check rejects calls without proxy proof and accepts the authorized server credentials. The security scan reports no critical findings.

## Build and run

```bash
bun install --frozen-lockfile
npm run check
npm run build
npm start
```

The Node process listens on `PORT` (default `3000`) and serves `.output/server/index.mjs`.

Recommended reverse-proxy behavior:

- Forward the original host and client IP headers.
- Set a request timeout above the live courier adapter timeout of 8 seconds.
- Enable TLS and gzip/brotli.
- Cache hashed static assets for one year and HTML for no longer than five minutes.

## Release smoke test

```bash
curl -I https://your-host/
curl -f https://your-host/compare
curl -f https://your-host/privacy
npm run verify:live
```

Then manually compare one single-parcel and one bulk-parcel quote on desktop and a 360px mobile viewport.

## Rollback

Application rollback is safe because the launch change is additive:

1. Stop the new Node process.
2. Deploy the previous build.
3. Keep additive tables and migrations in place.
4. Do not reverse the submission-security migration while public traffic is live.

If a migration must be reversed, first stop public writes, export affected rows, and use a separate reviewed migration. Never run an unreviewed destructive SQL rollback.

For the two rate-card refresh migrations, a rollback should restore the four-zone constraint only after the application is rolled back and stop accepting comparisons on the newer directional zones. Remove only the added eCourier/Paperfly rows and the Pathao rows in the newly introduced route zones; restore existing Pathao slab metadata from the pre-change backup before resetting its 2026-05-30 source-check values. Do not delete the rate reports or verification records that reference courier names.
