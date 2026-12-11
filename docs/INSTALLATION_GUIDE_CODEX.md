# ApexPlot — installation and continuation guide for Codex on another PC

Snapshot: 14 November 2026. Intended for Windows, macOS or Linux with Node.js 24. The original snapshot passed checks on macOS; installation and physical-device behaviour on another operating system must be verified, not assumed.

## 0. Instructions to the receiving Codex agent

The user's goal is to run this source snapshot locally and continue development. Read `AGENTS.md`, `docs/TECHNICAL_HANDOVER.md`, this guide and `package.json` before changing anything. Before writing application code, read the relevant **installed** Next.js guide under `node_modules/next/dist/docs/`; this repository uses Next.js 16.4.6 with version-specific behaviour.

1. Inspect the extracted directory. Find the root containing `package.json`; do not initialise a different Next.js project or overwrite this code.
2. Ask the user to choose **existing hosted development backend** or **fresh isolated backend** if this is not already explicit. Never infer permission to reset, replace or export the existing backend.
3. Check Node/npm, install exactly from the lockfile, prepare the environment template and let the user provide credentials privately.
4. Start with desktop-only loopback access. No deployment, public tunnels, LAN exposure, certificate installation, firewall/router changes, account creation or paid API calls are implied by installation.
5. Verify login/viewer and checks appropriate to the configured features. Report exactly what passed, what is missing and how to start/stop the app.

Do not paste secrets into chat or tool output. Do not print `.env.local`, browser cookies, tokens or private lead data. Do not silently invent credentials, promote a login to admin or reuse production secrets. The account owner should enter passwords privately. If needed credentials/permissions are absent, complete independent checks and ask only for the missing input.

## 1. What the transfer includes

Extract `ApexPlot-source-2026-11-14.zip`. The archive has one `ApexPlot` root folder and includes source, package lockfile, public fixture assets, tests, SQL migrations, Markdown docs, `.env.example` and `TRANSFER_README.txt`.

The two current handover documents are included in the ZIP and also supplied separately. Historical phase docs are included but contain older status statements. Use `TECHNICAL_HANDOVER.md` for current status.

This is not a database backup or Git checkout. Dependencies/build output, real environment files, credentials, Git history and screenshots are excluded. Hosted users, live projects, availability/prices, leads, uploaded files and publication records do not appear automatically on a fresh backend. Existing source fixtures are not an export of those hosted records.

Do not delete an existing project directory to extract this one. Use a new writable directory, preferably outside cloud-sync folders and with a short path on Windows. Preserve `package-lock.json`, `.nvmrc`, dotfiles, source names and directory structure. Gmail blocks `.mjs` files even inside ZIP archives; use the restricted Drive download without renaming project files.

## 2. Runtime and dependencies

Install **Node.js 24.x** from an official source. Confirm from the extracted project root:

```sh
node --version
npm --version
npm ci
```

`node --version` must start with `v24.`. An existing version manager can use `.nvmrc` (`nvm install` / `nvm use` on systems with compatible nvm). Windows does not require nvm: the official Node 24 installer is sufficient.

Use `npm ci`, not a blanket dependency upgrade. Do not copy `node_modules` from the old Mac to Windows/Linux. Keep npm's lockfile checks and TLS verification enabled. Do not use `npm audit fix --force`, disable certificate verification or regenerate the dependency tree to work around an unexplained install failure.

If PowerShell refuses `npm.ps1` because of execution policy, use `npm.cmd` for the commands instead; do not weaken the machine's execution policy just for this project.

Python is **not** required to run or test the normal app. Only the optional source-PDF reconstruction script needs its documented separate Python environment.

## 3. Create the local environment file without overwriting one

macOS/Linux:

```sh
[ -f .env.local ] || cp .env.example .env.local
```

Windows PowerShell:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Ask the user to fill `.env.local` privately. Keep `.env.example` as a template. Do not email/upload actual environment files or prefix privileged keys with `NEXT_PUBLIC_`.

### Minimum backend configuration

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
APP_URL=http://localhost:3001
```

The user copies the URL and publishable key from the **chosen** Supabase project's Connect/API settings. They must belong to the same project. This public key identifies the project; it does not replace workspace permissions. Login uses the application's Auth account, which is distinct from a Google/Supabase dashboard login.

### Optional capabilities

| Variable | Purpose / when required |
|---|---|
| `GOOGLE_MAP_TILES_API_KEY` | Server-only satellite gateway; enable/restrict Map Tiles API appropriately |
| `GOOGLE_PLACES_API_KEY` | Optional separate Places API (New) key; otherwise search tries the server map key |
| `SUPABASE_SECRET_KEY` | Server-only, guarded **Auth invitation** action; not needed for ordinary existing-password login |
| `RESEND_API_KEY`, `ENQUIRY_EMAIL_FROM` | Actual enquiry email provider/sender; recipient remains a private project setting |
| `SUPABASE_NOTIFICATION_SERVER_KEY` | Separate server-only privileged client for automatic notification dispatch |
| `ENQUIRY_WORKER_SECRET` | Protects the notification worker POST endpoint when a scheduler is configured |

Blank optional keys mean those features are unavailable, not that installation failed. Leads can be saved without email delivery. Public/private layout browsing can use local plan rendering when imagery is not configured. Keep map budgets/pause in place; existing quotas/credit balances are not bundled or guaranteed on a new key.

## 4A. Continue with the existing hosted development backend

Choose this only with the owner's authorisation. The same backend means edits on the new PC affect the same hosted development data used on the old PC.

1. Privately configure that backend's URL/publishable key and only the feature keys the owner authorises.
2. **Do not rerun migrations 001–019.** They were applied through SQL Editor in the existing environment. Do not use `supabase db reset`, blindly run `db push`, recreate tables or rerun first-admin bootstrap.
   Migration **019** (`202611150019_inventory_batches.sql`) is a new, additive function for atomic availability batches. It was applied once and its execution privileges verified on the existing backend during the 15 November 2026 staging release. Do not reapply it. Preserve all existing inventory and audit rows.
3. SQL Editor does not automatically register Supabase CLI migration history. If CLI workflows are later adopted, compare the hosted schema/history with the checked-in migration files and reconcile deliberately before pushing anything.
4. Sign in with an existing authorised application account. The source archive does not provide its password.
5. The existing public URL suffix is `/p/82d4e9cc-b7f7-4c82-813b-02876a139d5b` only for this backend's existing published edition. It is a local app route, not a deployed internet website.
6. Check the new computer's Google server-key restrictions before satellite use; an old machine's server/IP restrictions may correctly reject it. Do not broadly remove restrictions to bypass a failure.

If no authorised app account is available, stop at that boundary and let the owner provision/access one. Do not promote an arbitrary user merely to make the screen work.

## 4B. Use a fresh isolated Supabase development backend

This is a separate path; it must not alter the original backend.

1. The user creates/chooses a new Supabase development project in their own account and privately supplies its URL/publishable key. Keep it isolated from production.
2. Review and apply every SQL file in `supabase/migrations/` in **lexicographic filename order, 001 through 019**, as the database owner. Do not sort by file modification time. Supabase must provide its normal `auth`, `storage`, `anon`, `authenticated` and `service_role` primitives. Migration 005 creates PostGIS in the extensions schema. This is not a migration set for arbitrary plain PostgreSQL without Supabase Auth/Storage.
3. Record which migrations were applied. If any file fails, inspect the transaction/schema and error, resolve the prerequisite and continue deliberately. Do not rerun the entire set blindly or disable RLS to silence the error.
4. In Supabase Auth, use Site URL `http://localhost:3001` and exact redirect `http://localhost:3001/auth/confirm`. Keep public signup and anonymous Auth sign-in disabled; anonymous buyer reading does not require anonymous Auth accounts. Preserve email verification.
5. The owner creates their intended initial application Auth user through the Supabase dashboard and enters their own password privately. For that controlled, explicitly verified bootstrap account, follow `docs/PHASE1_SETUP.md` and the dashboard's confirmation workflow.
6. Only after the owner identifies the intended platform-admin user's exact UUID, review `supabase/bootstrap-admin.sql` and run it with that UUID as database owner. Its all-zero placeholder deliberately promotes nobody. Never give admin to every user or automatically promote the first login.
7. Use the admin UI to create a developer workspace and project, upload the matching source plan, import prepared geometry, review it and save approximate placement. A fresh backend is empty; do not promise that the original buyer link, users, leads or uploaded files will exist.
8. Provision developer/sales through the authorised invitation flow after email configuration, or an explicitly approved controlled test-account process. Never store plaintext passwords in application tables or source.
9. Publishing must be an explicit owner-reviewed action. Enable only chosen buyer content and approved approximate geography; keep the accuracy disclaimer and Google attribution.

The original project's Phase 1/entrance context is guarded by original IDs in `src/features/viewer/site-context.ts`. New project IDs will not receive those annotations automatically. This is intentional isolation, not a reason to remove the guard or falsify source data.

## 5. Start desktop-only local development

After `npm ci`, run the installed local Next CLI with an explicit loopback binding:

```sh
npm exec -- next dev --hostname 127.0.0.1 --port 3001
```

Open `http://localhost:3001/login` on the same computer. The explicit loopback command is preferred here because the current `npm run dev` script includes `--hostname 0.0.0.0`, which permits listening on network interfaces. Do not change shared source defaults automatically just to install the app. Verify the listening address if network isolation matters.

If port 3001 is occupied, identify the owning process. Do not kill unrelated applications. Agree a different local port and update `APP_URL` and any email callback allowlist consistently if necessary.

Keep the terminal running; stop this server with Ctrl+C. There is no deployment, tunnel or router change in this step.

### Corporate certificate chains

On the original managed Mac, outbound Node TLS to Supabase needed the operating system's trusted CA store. Apply this only if the same certificate-chain issue is actually reproduced and the appropriate enterprise root is already trusted by the OS.

macOS/Linux:

```sh
NODE_OPTIONS=--use-system-ca npm exec -- next dev --hostname 127.0.0.1 --port 3001
```

Windows PowerShell:

```powershell
$env:NODE_OPTIONS = '--use-system-ca'
npm exec -- next dev --hostname 127.0.0.1 --port 3001
```

Preserve other intentionally configured `NODE_OPTIONS` when adapting the command. Never use `NODE_TLS_REJECT_UNAUTHORIZED=0` or disable certificate verification. If the required trust chain is absent, ask the device owner/IT for the correct certificate configuration.

## 6. Verify the installation

From the project root, in another terminal if appropriate:

```sh
npm run typecheck
npm test
npm run format:check
```

Then stop the development server before building:

```sh
npm run build
```

The script uses the supported Webpack builder. Do not switch builders or upgrade the framework merely because the original machine had a Turbopack production-worker limitation.

To inspect the built app locally:

```sh
npm exec -- next start --hostname 127.0.0.1 --port 3001
```

Source-snapshot baseline is **152 passing tests**. Report the actual count/results on this PC. The isolated PGlite tests do not require access to the hosted application's real customer data. Their Auth adapter/PostGIS limitations are documented in the tests; real hosted RLS/PostGIS and email/browser checks remain distinct.

Browser acceptance checklist:

- Login with the intended app account; correct role/workspace appears.
- Project pages load without cross-workspace data; owner/sales restrictions remain enforced.
- Existing backend: open the published buyer link in a signed-out/private session and confirm no login is needed.
- Fresh backend: an unpublished buyer link is unavailable until explicitly published; use its newly generated public ID.
- Select/search/filter plots, change units, open project information and verify source areas are retained.
- If imagery is configured, check the approved placement, road labels, map controls and Google/Data sources attribution.
- Only with consent to create test data, submit one clearly fictional enquiry, confirm one saved lead and dashboard visibility, then mark it closed. Avoid generating unnecessary outbound notifications.
- Verify offline/reconnect messaging and inventory refresh without resetting the map camera.
- Confirm missing email configuration retains leads/queue and does not claim delivery.

Do not claim physical-phone, external email or production checks passed because the build is green.

## 7. Email setup is optional for initial local login

Existing password login and the saved lead dashboard can work without SMTP. Invitations/password-reset delivery require Supabase custom SMTP and its sender configuration. Enquiry notifications use the application's provider adapter; SMTP alone does not configure that adapter.

Follow `docs/EMAIL_SETUP.md` and `docs/PUBLIC_PUBLISHING_AND_ENQUIRIES.md` when the user chooses email setup. They supply provider credentials privately, configure the sender/domain and private project recipient, and use controlled consenting recipients for delivery tests. Inspect queued historical development/test jobs before turning on outbound delivery.

No scheduler is required to install the app. If automatic notifications are later enabled, configure the protected POST worker deliberately with its server-only credentials. Never add a public unauthenticated notification trigger to get around missing configuration.

## 8. Real-phone testing is a separate explicit step

Default installation remains loopback-only. For later phone tests, the owner must approve the intended trusted network, temporary listening rule and HTTPS setup. Use the same private Wi-Fi or a controlled private network, restrict exposure, keep the host awake and avoid router port forwarding/public tunnels by default.

A plain HTTP LAN URL is not equivalent to desktop `localhost`: current map/enquiry code uses secure-context `crypto.randomUUID`, and clipboard/location features can have HTTPS requirements. Configure a properly trusted local HTTPS origin rather than promising full functionality on insecure HTTP. A local CA/trust installation is a security-sensitive device change: explain it and let the owner approve/perform the required trust steps. Never upload or share a CA private key or bypass browser certificate warnings.

For the installed Next version, consult `allowedDevOrigins` in its bundled docs and allow only the intended hostname/IP; this setting is **not** a firewall or a client-IP access rule. HTTPS encrypts the connection but does not restrict who can connect. When testing auth email links on the phone, configure the same HTTPS origin in `APP_URL` and the exact Supabase callback allowlist. Restore desktop-only exposure after testing.

## 9. Troubleshooting without destructive shortcuts

| Symptom | Check |
|---|---|
| Unsupported engine / install issues | Node is 24.x; correct project root; lockfile preserved; platform dependencies installed locally |
| Blank login / backend configuration error | URL/key exist privately and refer to the selected Supabase project |
| Login works but projects missing | Correct Auth identity and workspace memberships; fresh backend is expected to start empty |
| Project/publishing RPC or table not found | Correct backend and migration state, especially 012–018; do not reset the database |
| Buyer link unavailable | Correct backend/public ID and active publication; not a reason to make draft tables public |
| Satellite denied or paused | Server map key, Maps API enablement/restrictions, saved placement, category limits and operator pause |
| Map fails only on an HTTP LAN IP | Secure-context/browser-origin setup; follow the separate phone-testing step |
| No email arrives | SMTP vs provider-API setup, recipient, sender verification and queue status; acceptance is not delivery |
| Self-signed-chain TLS error | Correct OS trust chain and conditional `--use-system-ca`; keep TLS verification enabled |
| Dev server/build artefact errors | Stop the relevant local dev process before a production build; preserve source/environment |

## 10. Final report expected from Codex

Report: extraction path; selected backend mode; actual Node version; installed dependency result; start command/loopback URL; keys configured by presence only; successful checks; verified role/browser paths; any user action still needed; and remaining unverified features. State whether any hosted records were intentionally changed. Do not deploy, email, grant public sharing, commit/push, enable paid services or alter machine security settings unless separately requested and authorised.
