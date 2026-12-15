# ClearSquare handoff for Claude

## Project and codebase

ClearSquare is a real estate project dashboard and interactive plot map. GitHub repository: [yash-51/clearsquare](https://github.com/yash-51/clearsquare).

The stable GitHub checkout on Yash’s PC is `C:\Users\Yash\.codex\worktrees\clearsquare-visuals\ClearSquare`. Use it for stable product work. `C:\Users\Yash\Documents\ChatGPT\ClearSquare` is a separate, experimental layout-extraction checkout. Check the branch and working tree before making changes in either.

At the time of writing, the stable checkout is on `codex/visual-improvements`, commit `43fb281`, pushed to GitHub `main` and deployed to Cloudflare.

## Stack and services

- Next.js 16, React 19, TypeScript 7, Node.js 24.
- Supabase Auth, PostgreSQL, PostGIS, Storage and row-level security. Database migrations are in `supabase/migrations`.
- MapLibre GL JS for maps, with Google satellite imagery delivered by the server.
- Cloudflare Workers hosts `https://clearsquare.in`. Production does not run on Vercel.
- GitHub Actions verifies pushes and deploys after a non-prerelease GitHub Release is published from `main`.
- Resend handles enquiry email delivery.

Routes are under `src/app`; business logic is under `src/features`. Read `docs/DEVELOPMENT.md` for conventions and `docs/TECHNICAL_HANDOVER.md` for a deeper architecture overview.

## Service links

- GitHub repository: [yash-51/clearsquare](https://github.com/yash-51/clearsquare)
- Production releases and Cloudflare deploy workflow: [GitHub Actions](https://github.com/yash-51/clearsquare/actions/workflows/cloudflare.yml)
- Live site: [clearsquare.in](https://clearsquare.in)
- Cloudflare dashboard: [ClearSquare Worker observability](https://dash.cloudflare.com/9ef8917f0219fd0dd9a49e65428f84c7/workers/services/view/clearsquare-preview/production/observability/events)
- Supabase project: `apexplot-dev`, project ref `rmvtpqsbuqpweisllqzf`, region Mumbai (`ap-south-1`). [Supabase dashboard](https://supabase.com/dashboard/project/rmvtpqsbuqpweisllqzf)
- Email provider: [Resend dashboard](https://resend.com/overview)

These are account-console links, not credentials. The production/runtime secrets and Supabase dashboard access stay in their respective accounts and private configuration.

## From source plan to interactive map

The source plan and the prepared JSON are separate inputs. In the admin project, upload the PDF/CAD under **Source plan**. For a hand-prepared layout, prepare local-coordinate JSON using the `apexplot-layout-v1` schema in `docs/LAYOUT_IMPORT.md`, choose the matching source file under **Layout**, import it, and review the resulting private revision. The JSON contains closed plot polygons with stable keys, labels, source areas and units; roads and other known features are separate polygons. Keep source areas from the document. Do not infer area from drawing scale, invent missing plots, or turn local XY into geographic coordinates.

For a PDF, selectable vector geometry is the best input. The configured background-preparation workflow can queue supported vector PDF and DXF files after its database migration is present and the Python layout worker is running. It extracts candidate faces, labels and available measurements into a draft for operator review. OCR can recover text from some PDFs, but OCR alone cannot establish parcel boundaries. Scanned PDFs, flattened or fragmented CAD exports, unsupported DWG input and ambiguous boundaries may need a vector export or operator-prepared JSON. The worker is a separate Python process under `workers/layout`, not part of a Cloudflare request. Check `docs/LAYOUT_IMPORT.md` and current migrations before assuming automatic preparation is active in a particular environment.

A model such as Claude can help turn a supplied plan into candidate `apexplot-layout-v1` JSON without application code changes. Treat that as proposed geometry: validate the JSON, compare every parcel and road with the source, and review labels and stated dimensions in ClearSquare. Do not use generated geometry as survey evidence.

After import, the app renders the polygons with the shared MapLibre plot, road-marking and landscape artwork. The Asset Library stores per-revision trees, gates, signs and road labels. Admins can place and adjust the layout over satellite imagery and save approximate placement evidence. Plan approval, geographic accuracy review, publication and the public buyer URL are later, distinct steps. A project-specific road or placement edit belongs to that project's revision unless explicitly promoted to shared renderer behavior.

Useful code locations: schema and parsing `src/features/layouts/validation.ts`; import and review `src/features/layouts`; queue worker `workers/layout`; alignment `src/features/alignment`; reusable map scene and artwork `src/features/viewer/scene.ts`, `src/features/viewer/plan-artwork.ts` and `src/features/viewer/layout-linework.ts`; per-revision assets `src/features/viewer/layout-decoration.ts`.

## Run locally

Use Node 24 (`.nvmrc`) and the committed `package-lock.json`.

```powershell
cd C:\Users\Yash\.codex\worktrees\clearsquare-visuals\ClearSquare
npm ci
npm run dev -- --port 3001
```

Admin: `http://localhost:3001/login`. Buyer: `http://localhost:3001/`.

The existing `.env.local` has private service configuration. Do not overwrite, print, share or commit it. For a fresh setup, use `.env.example` to identify required variable names, then get credentials from the owner through the service dashboards. Never put secrets in this handoff.

## Deployments and production data

Follow `.github/workflows/cloudflare.yml`. Verify changes, push the intended commit to `main`, publish a GitHub Release and confirm the Actions deployment succeeds. Verify the live page afterwards.

For Yash's step-by-step PowerShell and GitHub instructions, read [DEPLOY_FOR_YASH.md](DEPLOY_FOR_YASH.md).

The closer 3D Sahyadri opening view was deployed in release `v2026.12.15-sahyadri-3d-view`. A later public-page check confirmed Sahyadri revision 3 is published. The pending R-area display update uses the existing source values to show the PDF's R notation. The published buyer map and private drafts are separate. Check the live publication before changing it, and publish drafts only when Yash asks.

Inspect database migrations, RLS and scoped server actions before making backend changes. Protect private source plans, customer data and credentials.

## First steps when continuing work

Check `git status`, `git branch -vv` and `git log -5 --oneline`. Read the repo `AGENTS.md`. Before editing Next.js code, read the relevant guide in `node_modules/next/dist/docs/`, as the repository requires. Preserve existing plot geometry and customer-facing behavior unless the task asks to change it. Treat visual map placement as approximate, not survey data.
