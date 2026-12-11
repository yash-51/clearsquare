# Hosted account and enquiry verification

Completed 15 November 2026 against https://apexplot-staging-apex-plot.vercel.app using the existing development backend. The owner entered both controlled passwords privately. Vercel authentication remained enabled throughout; no service/admin credential or protection bypass was used.

## Developer account

- Hosted email/password sign-in passed. Account menu confirmed Developer and the expected controlled developer email.
- Assigned Crystal City project opened. Settings displayed the saved notification address and “Email service not configured.”
- Pricing offered Amount, Price basis and Review price; publishing offered publish/unpublish controls. These were inspected without saving settings, prices or publication changes.
- Private enquiries displayed the newly submitted fictional lead with the expected plot, consent and reference.
- Account sign-out returned to the hosted login page.

## Public enquiry round trip

The normal buyer form submitted one fictional record named `TEST — Staging verification 2026-11-15` for plot 106, using reserved example contact data and an explicit no-contact test message. The receipt showed reference `ED691A95`.

Developer and sales dashboards both displayed exactly one matching **Public buyer enquiry**, plot 106, the fictional fields and the contact-consent timestamp. Sales changed New to Closed through the normal follow-up form; Closed remained after Reload. No real lead was edited. The test record is intentionally retained Closed.

The developer notification panel showed 4 queued / 0 retrying / 0 provider accepted / 0 review after submission, compared with 3 queued before this test. No delivery processing, email or WhatsApp handoff was triggered. Review historical test jobs before enabling email delivery; closing a lead does not delete its queued notification.

## Sales permissions

- Hosted email/password sign-in passed. Account menu confirmed Sales member and the expected controlled sales email.
- Assigned project and enquiries were accessible; create-project/team navigation was absent.
- Direct publishing, project-edit and team-management URLs rendered 404.
- Pricing was view-only: selecting plot 106 exposed no Amount, Review price or CSV controls.
- Availability and lead follow-up writes succeeded through the actual hosted UI.

These are browser observations for the listed boundaries, supplementing the earlier database/RLS checks in [controlled accounts](CONTROLLED_ACCOUNT_TESTING.md); they are not a new exhaustive adversarial authorization audit.

## Availability and buyer refresh

Captured all 35 saved status labels before mutation. Plot 106 started Available, version 3. Sales saved On hold, version 4, and it survived a full browser reload. The already-open buyer tab updated its selected-plot card to On hold with a newer freshness timestamp without manual reload.

Sales restored Available, version 5. After full reload, all 35 status labels matched the starting snapshot with zero differences. The open buyer tab automatically returned to Available and the newer timestamp. Prices, geometry, placement and publication were not edited. The two normal availability audit events and version/timestamp changes remain intentionally.

## Final session state and evidence

Sales signed out through Account. Directly reopening private enquiries returned to the hosted login page, with no test lead displayed. Both tested ApexPlot role sessions are signed out; the separate Vercel access session and unrelated local platform-admin session were preserved.

Evidence is stored in ignored `tmp/staging-account-check/`: developer project/lead screenshots, fictional enquiry receipt, sales denial/Closed lead screenshots, before/restored inventory snapshots and buyer On hold/restored captures. No passwords or authentication tokens were recorded.

Actual-phone gestures/performance, live email delivery and a commercial production release remain separate checks.
