# Protected Vercel staging

Prepared 15 November 2026 for controlled personal prototype testing.

- Vercel account scope: `apex-plot`; project: `apexplot-staging`.
- Project ID: `prj_j1YgrmiPyC9Eo92pATGCALDrbAKg`.
- Browser folder upload only. CLI authorization was cancelled; no CLI credentials were created.
- Vercel Authentication is enabled for **All Deployments**. No shareable bypass link or automation secret was created. Project model-training/data-sharing preference is off.
- Stable buyer URL: https://apexplot-staging-apex-plot.vercel.app/p/82d4e9cc-b7f7-4c82-813b-02876a139d5b
- Uses the existing development Supabase backend. Inventory, project and enquiry edits affect that same database. This is not a separate production database.
- Production environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-secret `GOOGLE_MAP_TILES_API_KEY`, and `APP_URL` set to the verified stable HTTPS origin. Values are never included here.
- No Supabase admin/worker key, notification worker secret, Resend key or live-email sender is configured. Existing email jobs remain unprocessed. Auth-email redirects/custom SMTP remain deferred; normal email/password login is separate.
- Next.js framework preset; Node 24; package build script uses webpack.

## Source preparation

The allowlisted temporary upload folder includes root build manifests/config, `src` and `public`, excluding `src/fixtures/source-plans`. It excludes environment files, original PDF, dependencies, build output, Git data, local certificates, screenshots, tests, migrations, scripts and handover documents. Keep the full repository and source plan locally. Never upload the repository root as a replacement for this sanitized folder.

The original fixture PDF moved from `public/documents` to `src/fixtures/source-plans` so it cannot be downloaded anonymously. Legacy demo viewer source links now point to the private workspace. This does not archive or change the privately uploaded Supabase original.

## Verification

The initial browser deployment completed in 1m13s. Anonymous requests to both its generated URL and stable buyer URL returned 302 redirects to Vercel SSO. The buyer page rendered the 35 parcels and freshness indicator. Satellite startup exposed browser fetches using `credentials: omit`, which drop the Vercel access cookie. Both public map session and credits fetches now use `same-origin`, consistent with existing inventory/tile requests. The server still uses a cookie-free anonymous Supabase client for public data; browser cookies are not forwarded to Google.

Local checks: 155 tests and production build passed before upload; after the cookie fix, all 16 focused map tests and a fresh production build passed, along with targeted formatting and diff whitespace checks. The corrected browser deployment (`dpl_4c1dEoG9Cacdrikx5qjqbTkHPqcT`) is Ready. Hosted Chrome verification confirmed satellite imagery and Google attribution, status colours, road labels, phase/boundary landscaping, inventory freshness, plot 106 as Available / 3,050 sq ft / Price on request, and the consent-based enquiry form. No enquiry was submitted and no inventory was changed. A fresh anonymous request to the stable buyer URL still returned a Vercel SSO redirect. Screenshots are local ignored artifacts under `tmp/vercel-preparation/`. Hosted developer/sales sign-in, listed role boundaries, reversible sales inventory saves, automatic buyer refresh in both directions and the public enquiry-to-dashboard/Closed follow-up journey subsequently passed; see [hosted account verification](STAGING_ACCOUNT_CHECK_2026-11-15.md). Both role sessions were signed out. Actual-phone testing remains unverified.

## Next test

Open the stable buyer URL on a phone with HTTPS. Sign into the owning Vercel account when prompted. Dashboard functions additionally require the existing ApexPlot developer/sales login. Physical-device testing, real buyer content, live email delivery and a commercial production release remain separate work. Do not disable deployment protection to make testing easier.

## Feedback release deployed — 15 November 2026

The accumulated phone-feedback batch is deployed and Ready as `dpl_5xSdo5RLuZzXRnwsvc82PneVhSxx`. The stable buyer URL above is unchanged. Vercel's final Resources table shows Node 24 server functions in Mumbai (`BOM1`), with middleware distributed globally. Project Functions settings were changed to Mumbai only: the first replacement deployment (`dpl_BHqy58K1ZExuJHHSida3sBLeCT8S`) still used Washington despite the source region setting, so it was superseded by a redeployment using the corrected project settings.

Included: password visibility, concurrent dashboard reads/navigation improvements, clarified source PDF versus prepared JSON upload, persistent publish receipts, illustrative amenity assets/labels, inline and multi-select availability/pricing, the redesigned lead inbox, and enquiry plot selection through the existing main map with entered details retained. Warm local navigation timings are documented in [the measurement report](NAVIGATION_PERFORMANCE_2026-11-15.md); physical-phone performance is not established by those measurements.

The corrected sanitized package contains 260 hash-verified app/config files (1,018,245 bytes unpacked). All 260 uploaded filenames matched the manifest before deployment. The first upload review exposed an unanchored ignore rule excluding eight `src/lib/supabase` modules; that incomplete 253-file drop was not deployed. The corrected archive omits `.vercelignore`; the repository rule is anchored to `/supabase/` for future use. No credentials, source PDF, local artifacts or dependencies were uploaded.

Migration `202611150019_inventory_batches.sql` was applied once through SQL Editor to the existing apexplot-dev backend. Catalog checks confirmed anonymous EXECUTE false, authenticated EXECUTE true, SECURITY DEFINER true and empty search_path. No inventory rows changed. Do not reapply migrations 001–019 or reset the existing database.

Release checks: 181 tests, typecheck and production webpack build passed before upload. Hosted Chrome confirmed the final stable buyer page and freshness indicator, the new availability selectors/multi-select controls inline pricing and the redesigned Enquiries inbox with status filters/search/follow-up controls. Enquiry-to-main-map selection reopened the form for plot 107 while retaining an unsent synthetic name, which was cleared afterward. No lead was submitted and no availability or price was saved during release checks. The actual hosted atomic batch Save and physical-phone regression tests remain to be exercised. Existing anonymous stable aliases redirect to Vercel SSO; deployment protection was retained throughout.

Release evidence and the manifest are local ignored artifacts under `tmp/vercel-preparation/release-2026-11-15/`, including `final-deployment-ready.jpg`, `final-mumbai-functions.jpg` and `hosted-enquiry-verified.jpg`. No new provider credentials, live email delivery or production database were configured.
