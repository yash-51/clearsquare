# Controlled developer and sales account verification

Started 15 November 2026. This checks hosted sign-in and workspace permissions before invitation email is configured. Do not treat isolated database tests as proof that these real-account journeys have completed.

## Provisioning

- The owner supplies two email addresses they control, one developer owner and one sales member. Keep passwords out of source, SQL, chat, logs and screenshots.
- The owner creates the two Auth users and enters/submits passwords privately in Supabase. Auto confirmation is appropriate only for these explicitly owner-controlled test identities. Keep public signup and anonymous Auth sign-in disabled, and preserve normal email verification.
- Check the exact project/workspace, confirmed identities, existing membership and absence of platform-admin assignments before preparing access.
- Review the workspace scope with the owner before granting access. Membership applies to the whole workspace, including its private projects and enquiries.
- Prefer the existing invitation reservation and verified acceptance functions. Saving an invitation without sending email does not establish membership or prove delivery. Normal sign-in accepts matching, verified pending invitations.
- Never grant platform-admin access to either test identity, overwrite an existing conflicting role, borrow another account's session, or disable row-level security.

## Browser checks

Use the Codex built-in browser for ApexPlot. The owner signs into each account privately, one at a time. Keep the platform-admin session separate. Use normal role sessions rather than service credentials for all permission checks.

| Check | Developer owner | Sales |
|---|---|---|
| Workspace identity | Developer badge and correct workspace | Sales member badge and correct workspace |
| Assigned projects | Can open | Can open |
| Other workspace, including a direct URL | Denied | Denied |
| Project settings and content | Can manage own workspace | Cannot edit |
| Pricing | Can edit | Read only after layout review |
| Availability | Can update validated layouts | Can update only reviewed layouts |
| Enquiries | Can read and update follow-up | Can read and update follow-up |
| Publish/unpublish/restore | Manager access | Denied, including direct URL |
| Team management | Can invite sales only in own workspace | Denied |
| Operator map controls, imports and alignment | Denied | Denied |
| Promote self or change own membership | Denied | Denied |
| Sign out | Private pages require sign-in again | Private pages require sign-in again |

Use clearly identified test records for reversible mutation checks and restore their original values. Do not change a real buyer's lead, prices, publication state, placement or plot status just to test a button. A sales account correctly seeing no inventory on an unreviewed layout is an expected access boundary.

## Current evidence

- 54 access and database tests passed on 15 November 2026, including role restrictions, cross-workspace isolation, invitation acceptance/revocation, inventory/pricing boundaries, private enquiries and publication permissions.
- Both owner-controlled Auth identities were verified in the hosted development database: email confirmed, no platform-admin assignment and no existing workspace memberships. The initial sales-account attempt left no user record; the owner's subsequent submission created it successfully.
- After explicit owner approval, two matching invitations were reserved for the existing ApexPlot development workspace: developer `owner` and `sales`. Both reservations were observed unaccepted, with seven-day invitation expiry. The guarded transaction rejected missing/unconfirmed identities, existing platform admins, conflicting memberships and conflicting invitations. No email was sent and no platform-admin record was created.
- Both normal sign-ins activated the expected memberships. The developer badge and sales-member badge were observed for the corresponding identities; final hosted inspection confirmed both accepted invitations, confirmed emails, correct roles, no platform-admin assignments and no remaining rollback-probe workspace.
- Developer browser checks passed: own project visible, project settings and price-review controls available, publication controls available, private enquiries visible, team invitation limited to sales, and direct operator-map URL denied. Signing out returned to login; reopening private enquiries required login.
- Sales browser checks passed: assigned project and private enquiry follow-up controls available; project-creation controls absent. Direct URLs for Team, Developer workspaces, Map connection, Create project, Edit project and Publish all returned 404. No pricing-review or CSV-import action was available.
- Crystal City's plan was subsequently approved on 15 November 2026. A hosted transaction using the authenticated sales role and real sales-user subject read all 35 reviewed parcels and successfully saved availability; price editing remained denied. That database transaction was rolled back with zero retained probe events, and the complete business-state fingerprint was unchanged. See [plan review](PLAN_REVIEW_2026-11-15.md).
- The post-review sales browser save also passed on 15 November 2026 at approximately 18:09 IST. The owner signed into the controlled sales identity privately, and the Account menu showed Sales member. Through the normal inventory form, plot 106 changed from Available (version 1) to On hold (version 2), persisted across a full reload, then returned to Available (version 3), also verified after reload. All 35 parcel status labels matched the starting snapshot. Prices and publication were not edited. These two committed UI saves intentionally retain their audit events and the newer inventory timestamp/version; the original status was restored, not the audit metadata. Evidence is in ignored `tmp/sales-browser-check/`.
- Additional hosted database checks passed under the actual `authenticated` database role with each real test-user subject: both identities could not read a foreign-workspace probe; only the owner could update their own project; neither could promote itself to platform admin; an owner could not invite another owner; sales could not invite teammates. Both roles could call the follow-up update function on an existing explicitly fictional test lead. All probe fixtures and mutations ran in one transaction and were rolled back, so project names, lead statuses/versions and audit rows from the probe did not persist.
- Both test sessions were signed out after the initial onboarding verification. Reopening private enquiries returned to the login page. The developer later signed in again for plan review, then signed out before the sales browser check. Sales was signed out after restoration and the login page was verified. Temporary Supabase setup tabs were closed; the existing Chrome platform-admin session was not signed out.
- SMTP, invitation delivery, password-reset email and enquiry notification delivery are separate setup work. No email delivery is claimed by this procedure.

## Vercel staging follow-up

The same controlled developer/sales identities were separately signed into the protected Vercel host on 15 November. Listed browser role restrictions, reversible availability saves and automatic buyer refresh, fictional public-enquiry receipt/dashboard visibility and sales Closed follow-up passed. All 35 statuses were restored; two new availability audit events remain (plot 106 now version 5), plus one Closed fictional enquiry and its unsent notification job. Both sessions were signed out and private lead access returned to login. See [hosted verification](STAGING_ACCOUNT_CHECK_2026-11-15.md) for exact scope and evidence.
