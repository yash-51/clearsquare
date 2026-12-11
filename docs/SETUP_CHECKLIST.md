# Account Setup and Responsibilities

Prepared 11 November 2026 for the [V1 technical plan](TECHNICAL_PLAN.md). Accounts and billing stay under Yash's ownership. Codex handles application code, packages, schema migrations, access policies, integration and tests once the required project configuration is available.

## Development setup status — 11 November 2026

The hosted [apexplot-dev project](https://supabase.com/dashboard/project/rmvtpqsbuqpweisllqzf) is created and reports **Healthy**, under the **ApexPlot Free** organisation in **South Asia (Mumbai), `ap-south-1`**, with Nano compute.

- Phase 1 migration applied: `platform_admins`, `organisations`, `memberships`, `projects` and `invitations`, all with explicit grants and RLS. Private access-event logging and guarded invitation RPCs are included.
- Email provider and email confirmation enabled; public sign-ups and anonymous sign-ins disabled. Site URL is `http://localhost:3001`; exact allowed redirect is `http://localhost:3001/auth/confirm`.
- Project URL and publishable key are saved in the ignored `.env.local` and consumed by the workspace. No database password or privileged secret key was saved by Codex. `APP_URL` matches the local site URL.
- First application admin provisioned; hosted sign-in and the protected dashboard verified in Chrome. Invitation/recovery email delivery has not been verified; custom SMTP and the server-only invitation key remain to configure.
- GitHub is **not connected**, as requested. Local Git tracks the prototype and foundation work. The private `project-files` Storage bucket is created in Phase 2.

See [Phase 1 setup](PHASE1_SETUP.md) for the local certificate-store startup flag, already-applied migration history and remaining email configuration. See [progress](PHASE1_PROGRESS.md) for implemented versus verified behaviour.

## What to prepare first

| Item                             | Yash does                                                                                                                                      | Codex does                                                                                                | Needed                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Supabase                         | Create an account/organisation and one hosted development project; select South Asia Mumbai if available; save the database password privately | Add SDKs, Auth, migrations, database policies and Storage configuration                                   | Phase 1                                                    |
| GitHub                           | After transferring to the other PC, choose the owning account/repository and authorise the connection there                                    | Keep this workspace local-only; prepare reproducible code, migrations and setup instructions for transfer | Later, on the other PC; not required for local development |
| First project information        | Confirm project name, contact person, plot schedule, availability, prices if public, and amenity status                                        | Validate the fields and load the sample project                                                           | Phases 2–4                                                 |
| Google Cloud                     | Create/select a project, enable billing and Map Tiles API when ready                                                                           | Implement and test Google imagery, credentials configuration, sessions and attribution                    | Phase 3                                                    |
| Email provider and sender domain | Create a provider account and verify a sender/domain using its DNS records                                                                     | Configure Supabase SMTP, auth callbacks, invitations/recovery and lead notifications                      | Before external developers use email authentication        |
| Vercel                           | Create/sign in to the account and authorise the intended GitHub repository; select suitable billing when deploying commercially                | Configure builds, environment variables, preview/production deployment and domain                         | Preview integration and Phase 6                            |
| Product domain                   | Own/control the domain and its DNS; decide the permanent public hostname                                                                       | Configure the destination, TLS and stable QR paths                                                        | Before printing real banners                               |

## Supabase is hosted

You do not need to install a database server or Supabase application on your laptop. The initial integration uses the hosted project above. Its Project URL and publishable key have been copied from the Connect panel into the local environment file; no passwords or secret keys need to be pasted into chat. [Next.js integration](https://supabase.com/docs/guides/getting-started/quickstarts/nextjs).

Mumbai is currently listed as `ap-south-1`; choose the specific region in the project creation screen if offered. Production should use an appropriate region as well. [Available regions](https://supabase.com/docs/guides/platform/regions).

The browser-facing Supabase URL/publishable key does not grant administrative authority. RLS remains essential. Privileged secrets stay server-side in ignored local environment files and Vercel's environment settings. We can apply reviewed SQL through your dashboard or an authenticated CLI session; a project-scoped development connector is optional, not a prerequisite. Do not grant every customer developer access to your Supabase dashboard: their accounts are inside our product.

I handle Node/package setup and can add the Supabase CLI for migrations. Docker is only needed if we choose to run the complete Supabase stack locally; it is not required for the hosted development approach. Before real customer data, create a separate production Supabase project and apply the tested migrations there.

## Google setup

No Google setup is required to begin accounts and uploads. When Phase 3 starts, the project needs billing enabled and Map Tiles API enabled. Create a dedicated API key and apply the API/application restrictions suitable for the verified integration. We will configure this together rather than treating it as an unrestricted public browser key. [Google setup](https://developers.google.com/maps/documentation/tile/get-api-key).

The earlier prototype note suggesting website-referrer restrictions alone has been corrected. Map Tiles API and Maps JavaScript API have different credential guidance; the technical plan includes a server-side delivery check. [Google security guidance](https://developers.google.com/maps/api-security-best-practices).

Set usage quotas and billing alerts. Alerts-only budgets notify; they do not act as a hard spending cap. [Google budget behaviour](https://cloud.google.com/billing/docs/how-to/budgets). Start with the APIs the V1 viewer actually uses. Places, Routes, Street View and photorealistic 3D are not setup requirements for this milestone.

## Email and deployment

For testing with real developer accounts, use a custom SMTP provider for verification, invitations and password recovery. Supabase's default sender is restricted to project-team addresses and is not intended for production. A provider such as Resend can also handle lead notifications; the final choice is an implementation detail to confirm before setup. [Supabase SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).

Vercel can deploy automatically from the connected Git repository. Configure that connection after the planned transfer to the other PC. This workspace uses local Git only and must not push or connect GitHub. I prepare builds, application environment variables and deployment instructions; you handle sign-in, repository authorisation and billing when ready. [Git deployments](https://vercel.com/docs/git).

Plan for Vercel Pro for this commercial product: Hobby is restricted to personal, non-commercial use. We do not need to purchase or activate hosting merely to continue local development. [Vercel Hobby scope](https://vercel.com/docs/plans/hobby).

Choose the permanent domain before generating banner QRs. A temporary Vercel preview URL is useful for review but should not be printed as the permanent customer destination.

## Site information to obtain

- Confirm which part of the supplied plan is the current phase, the entrance and road orientation.
- Obtain reliable corner/control coordinates or georeferenced survey/CAD information for alignment. A CAD drawing without geographic references may still need alignment work.
- Confirm plot numbers, source area units, availability and optional prices.
- Supply approved project branding, photographs, public documents, developer contact details and amenity completion states.
- Decide who reviews and approves each layout before it is published.

The supplied PDF is sufficient to continue development. CAD is requested only where it resolves a concrete geometry or alignment issue.

## Smallest next action

Project forms, private uploads, prepared layout revisions, the database-backed private viewer and an admin-only Google satellite workbench are implemented. Google development billing, the restricted server key and ₹500 budget alerts are configured; the workbench adds persistent request limits and a pause switch. See [Google setup](GOOGLE_MAPS_SETUP.md).

Next, confirm the current phase extent and supply corresponding PDF corners with independent survey/CAD/GPS coordinates, plus a fourth check point. The [alignment preparation screen](ALIGNMENT_PREPARATION.md) now records these points, provenance and fit diagnostics as private drafts. We can then review placement and connect the approved plot overlay to buyer satellite viewing. The restaurant pin is only a neighbourhood focus.
External invitations/recovery still need a sending domain and [email setup](EMAIL_SETUP.md); this is separate from map development. Vercel is not needed for local development. Keep GitHub disconnected and do not push from this workspace.


- Visual placement: migrations 009 and 010 applied to hosted development on 14 November 2026. No need to rerun them. Operators can position the complete prepared plan and save approximate drafts; the site phase/orientation still needs Yash's review. Normal map allowance is 1,000 per day. A temporary approved 2,000 allowance was used during verification and restored without resetting usage.
