# Inventory updates and enquiries

Implemented 14 November 2026 for the authenticated project preview. Public buyer access still depends on the publishing phase.

## Updating availability and prices

In a project's workspace, open **Availability**, find a plot, choose its status and save. Use **Pricing** to enter prices individually or by CSV. Project settings must have **Show prices when supplied** enabled before numeric prices appear in the viewer. A combined source parcel such as 101–105 has one availability record until separate geometry is provided.

An open real-data viewer checks the current revision's availability and prices every 30 seconds while visible. It uses one inventory endpoint and one consistent database snapshot, with no map API calls or map remount. Hidden tabs and offline phones pause checks. Reconnecting or returning to the tab resumes them. Requests never overlap; failures back off to at most five minutes between attempts. A 15-second timeout releases a stalled request. Retry is available after failures. Existing values remain visible with offline/delayed warnings; the displayed time advances only after a successful, validated response. Sample mode deliberately does not poll.

Selected plots, saved plots, filters and camera position survive refreshes. A status change can remove a plot from the active filter; selected plot details still show its latest status.

## Configuring the project team

Open the project overview, choose **Edit project**, then **Buyer contact**. An owner or platform admin can enter the developer/team name, contact phone, email and WhatsApp number with country code. These fields remain optional and editable. The Enquiries page links directly to these settings when WhatsApp is blank.

## Buyer enquiry flow

The single **Enquire** action opens a form with required name, phone and contact permission. Email and message are optional. A selected plot is included automatically. One non-blocking, dismissible invitation appears after 60 seconds of active browsing. Its dismissal is remembered for that project in the browser tab's session; no contact details are stored in browser storage.

The form saves the enquiry before showing success and a reference. If WhatsApp is configured, success offers **Continue on WhatsApp** with project/plot context and the reference. This opens a draft conversation only when the buyer chooses it. No message is sent automatically. Without WhatsApp configuration, the enquiry is still saved in the dashboard. Sending an enquiry does not reserve a plot or take payment.

## Managing enquiries

Open **Enquiries** within the project. The authorised workspace team sees contact details, selected plot, message, timestamp and recorded contact permission. Follow-up statuses are New, Contacted, Visit scheduled and Closed. Saves use version checks and append status history. Lists are paginated in groups of 30; search/status controls explicitly filter the current page.

The database prevents duplicate submission for the same request key and payload. After an uncertain network result, retrying unchanged details uses the same key. Changing details creates a new request. The authenticated preview limits each account to five new enquiries per minute and 20 per day per project. Repeated retries of a saved enquiry do not consume this limit.

## Code and database

- `src/features/enquiries/`: validation, server actions, scoped queries, form, dashboard and browsing prompt.
- `src/features/viewer/live-inventory-model.ts`: snapshot validation and immutable commercial-field merge.
- `src/features/viewer/inventory-poller.ts`: single-flight scheduler, timeout, pause and backoff.
- `src/features/viewer/components/use-live-inventory.ts`: browser lifecycle and inventory fetch.
- `supabase/migrations/202611140014_viewer_inventory.sql`: minimal revision-scoped inventory RPC.
- `supabase/migrations/202611140015_enquiries.sql`: lead storage, consent, idempotency, rate limits and audited follow-up.

Both migrations are applied to apexplot-dev. Enquiry records are private to the existing organisation members/platform admins; anonymous collection is disabled for unpublished drafts. No service-role credentials reach the client and contact data is not logged. Public form access, abuse controls for anonymous buyers, retention/deletion policy and email/CRM notifications require the later publishing/release work.

Browser verification saved one clearly named **TEST — UI verification** enquiry with fictional contact information and marked it Closed. No external contact was made. Automated database tests roll back their records.
