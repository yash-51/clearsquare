# ApexPlot invitation and recovery email setup

Prepared 11 November 2026. Yash confirmed there is no sending domain or email provider yet. Resend is the proposed provider; no account, paid subscription, DNS change, SMTP configuration or email delivery was completed in this batch.

## Current setup status — 15 November 2026

The owner confirmed there is still no sending domain, explicitly deferred live sending, and selected the controlled developer account as Crystal City's enquiry-notification recipient. That project's recipient is now saved in the hosted development database. It remains privately editable by the platform admin or the developer owner under **Project settings → New-enquiry notifications**; sales cannot change it. This is a project setting, not a recipient hard-coded in application source.

Hosted inspection showed custom SMTP disabled. The local environment has no Auth invitation admin key, Resend key, notification sender, notification-worker database key or worker bearer secret. The project had **3 queued notifications, 0 provider-accepted notifications and 0 delivery attempts** after saving its recipient. No email job was claimed or sent. Before enabling delivery, review the historical development/test jobs so they are not mistaken for new buyer activity.

Current provider documentation confirms that Resend SMTP setup requires a verified domain and API key. Its shared `resend.dev` sender is limited to the email registered on the Resend account, so it is not a replacement for onboarding arbitrary developer/sales recipients. Supabase's default sender is separately limited to Supabase organization-team addresses, not every Auth user created for ApexPlot. Actual invitation, reset and notification inbox delivery remain unverified pending sender/provider setup.

References checked on 15 November: [Resend SMTP prerequisites](https://resend.com/docs/send-with-supabase-smtp), [shared test-sender restriction](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), [Supabase default SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp).

## What is needed

1. Choose a domain you own and can edit DNS for. The email sender can be on a subdomain such as `auth.your-domain.com`; the website does not need to be deployed first. The example is not a registered or configured ApexPlot address.
2. Create a Resend account under your ownership. Enter credentials and accept account terms yourself. Add the sending domain and copy the exact DNS records Resend supplies into your registrar's DNS settings. Do not invent record values or replace unrelated records. Wait until Resend reports verification complete.
3. Choose a sender, for example `ApexPlot <accounts@auth.your-domain.com>`, using the domain actually verified. Keep click tracking disabled for authentication emails so reset/invitation links are not rewritten.
4. Create a Resend key with sending access for that domain. Enter it privately into Supabase's SMTP password field. Never paste it into chat or commit it.

Sources: [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction), [Supabase SMTP integration](https://resend.com/docs/send-with-supabase-smtp).

## Supabase configuration

In `apexplot-dev`, open Authentication → Email → SMTP Settings. Enable custom SMTP and set:

| Field | Value |
| --- | --- |
| Sender name | ApexPlot |
| Sender email | Your chosen address on the verified sending domain |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | The Resend sending key, entered privately |

Save only after the real sender and credentials are ready. Supabase's built-in sender only permits project-team addresses; it is not the external developer onboarding solution. Check the active Auth and provider rate limits before testing. [Supabase SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).

The app needs a separate **Supabase server secret key** for its guarded invitation action. Set `SUPABASE_SECRET_KEY` in the ignored `.env.local`, then restart the app. This is different from the Resend key. The browser must never receive either secret. The app disables invitation sending when its server credentials are absent; credentials being present does not prove SMTP delivery works.

Keep the current local Auth settings:

- Site URL and `APP_URL`: `http://localhost:3001`.
- Allowed redirect: `http://localhost:3001/auth/confirm`.
- Public registration remains disabled.
- After SMTP is ready, install the versioned `supabase/templates/invite.html` and `recovery.html` templates. Default template links are also supported by the application.

Localhost links must be opened on the computer running the app. Before inviting actual developers on other devices, provide an HTTPS staging/production address and update `APP_URL`, Site URL and the exact callback allowlist together. That deployment is separate from the current local-only Git workflow.

## Verification after setup

Use consenting test recipients whose inboxes Yash controls. Do not use invented or unrelated email addresses.

1. Create a clearly labelled test workspace through the platform-admin app.
2. Invite a developer owner. Confirm delivery, open the link, set the password privately and verify the resulting workspace/role. Check both provider delivery logs and the app result; a pending invitation row alone is not proof of delivery.
3. From the owner account, invite a sales account. Verify projects are visible but workspace/team administration is unavailable. Test direct URLs as well as navigation.
4. With two separate workspaces, confirm each account sees only its own projects. Automated PostgreSQL tests already cover these boundaries; this step checks the hosted browser journey.
5. Exercise Forgot password using a real test account, open the delivered link, save a new password privately, then verify sign-in. Verify used/expired links show a useful error.
6. Verify invitation retry/revocation and the no-pending-invitations message. Confirm repeated acceptance does not create duplicate membership.

Do not mark these email/browser checks complete until they have actually run. The current missing inputs are the domain, DNS verification, provider account/key, server invitation key and test recipient addresses.
