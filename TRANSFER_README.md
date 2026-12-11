# ClearSquare (ApexPlot) — transfer snapshot for Codex on another PC

Snapshot: 11 December 2026, zipped as `clearsquare-transfer-2026-12-11.zip`. Source branch: `codex/phase1-foundation` (not `main`). This is a direct copy of a live working directory, not a release build.

## 0. Instructions to the receiving Codex agent — read this first

The user's goal is to resume development on this exact project on a new computer, continuing from where the old machine left off — not to start a fresh project. Before changing anything:

1. Read `AGENTS.md`, `docs/TECHNICAL_HANDOVER.md`, and `package.json`. Before writing any Next.js code, read the relevant guide under `node_modules/next/dist/docs/` (generate it with `npm ci` first if missing) — this repo pins Next.js 16.4.6 and AGENTS.md says the framework has breaking changes from training-data assumptions.
2. Unlike a typical source-only export, **this ZIP already contains**:
   - `.git/` — full commit history. `git log`, `git status`, and existing branches (`main`, `codex/phase1-foundation`) all work immediately. Do not re-init git.
   - **Uncommitted working-tree changes** — whatever `git status` showed modified/untracked on the old machine is present here as real file content, not just in history. Do not discard or revert these (no `git checkout .`, `git reset --hard`, `git clean`) without asking the user first; they may be in-progress work.
   - `.env.local` — **real, live secrets** for the existing hosted Supabase project (and possibly Google Maps / Resend / Cloudflare keys). This means the new machine points at the **same hosted backend** the old machine used. Do not treat this as a fresh/empty environment, do not run `supabase db reset`, do not rerun early migrations, do not run `supabase/bootstrap-admin.sql` again — all of that was already applied on this same backend.
   - `tmp/` — scratch exports/assets (old zip snapshots, marketing/video assets). Not part of the application; safe to ignore unless the user asks about it specifically.
3. **Excluded** from this ZIP: `node_modules/` (any depth) and `.next/` build cache — both regenerate. `.DS_Store` and `tsconfig.tsbuildinfo` are also excluded.
4. Do not commit, push, deploy, or share this ZIP/its contents anywhere. Do not print `.env.local` contents to chat/logs. Ask the user before any network-exposing or destructive action.

## 1. Runtime setup

```sh
node --version   # must be 24.x — see .nvmrc / package.json "engines"
npm --version
npm ci            # installs from package-lock.json; do not copy node_modules between machines
```

If an nvm-compatible version manager is installed: `nvm install && nvm use` picks up `.nvmrc` automatically.

## 2. Environment file

`.env.local` is already present in the extracted folder — do **not** overwrite it with `.env.example`. Confirm it's there and non-empty:

```sh
test -s .env.local && echo "present" || echo "MISSING — ask the user"
```

If genuinely missing, copy `.env.example` to `.env.local` and ask the user to fill it in privately (never invent credentials).

## 3. Start the app

```sh
npm run dev -- --port 3001
```

(`dev` binds `--hostname 0.0.0.0` per `package.json`; for a desktop-only loopback-restricted start instead, run `npm exec -- next dev --hostname 127.0.0.1 --port 3001`.) Open `http://localhost:3001/login` and sign in with an existing application account — this ZIP does not include passwords.

## 4. Verify the install

```sh
npm run typecheck
npm test
npm run format:check
```

Stop the dev server, then:

```sh
npm run build
```

Report actual results (pass/fail counts) rather than assuming success.

## 5. Confirm parity with the old machine

```sh
git status        # should match what the old machine showed before zipping
git log --oneline -5
```

If these match, the working tree transferred correctly and the user can resume exactly where they left off — including committing the currently-uncommitted changes from here if they choose to.

## 6. Final report expected from Codex

State: extracted path, Node version used, `npm ci` result, whether `.env.local` was already present, dev server start command/URL used, typecheck/test/build results, and `git status`/`git log` output confirming parity. Flag anything that looks different from what's described above (e.g. missing `.git`, missing `.env.local`, unexpected `node_modules`) rather than silently working around it.
