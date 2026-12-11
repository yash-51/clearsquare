# Plot Sales Viewer V1 Build Brief

Build a responsive web product that helps land developers present a project and capture buyer interest through one permanent link and QR code. A buyer opens the project without signing in, understands its location and layout, selects a plot, and sends an enquiry that reaches the developer with the plot and campaign context intact.

**Default experience:** Scan QR → satellite map with the project fitted to the screen → explore plots in overhead or perspective mode → inspect details → enquire or request a site visit.

**Users:** Buyers explore public projects without login. One shared login system serves our platform admins, developer owners and sales members. Our admins onboard projects and prepare layouts; developers maintain their content, prices, availability, sales team and leads; sales members update availability and follow up on leads. Use shared forms and three fixed roles, with the precise editing scope in the [technical plan](TECHNICAL_PLAN.md).

**V1 scope**

| Area | Included |
| --- | --- |
| Project presentation | Scheme name, logo, developer/contact details, highlights, entrance, directions, and curated nearby places. |
| Interactive layout | Numbered, selectable plots; boundaries, internal roads, parks, and amenity areas; pan, zoom, compass, reset, and fullscreen. |
| Satellite and perspective | Layout aligned to its real location over satellite imagery. Smooth overhead/angled transition, rotation, plot focus, and previous/next plot navigation. |
| Plot exploration | Number, area, dimensions, facing, optional price, availability, search, basic filters, and links to individual plots. |
| Project content | Developer uploads photos and documents/brochures and controls public visibility. Amenities labelled Existing, Under construction, or Proposed. Illustrative material identified. |
| Inventory | Mobile-friendly Available/Hold/Sold updates, bulk CSV import/export, buyer-visible availability timestamp, and periodic/on-return refresh. |
| Enquiries and leads | Contact details, selected plots, preferences, contact consent, and optional visit request. Developer lead list, stages, notes, next follow-up, email notification, and CSV export. Visit requests require confirmation. |
| Permanent QR and campaigns | Stable project URL survives updates. Separate banner, WhatsApp, and agent links/QRs; visits, submitted enquiries, and WhatsApp clicks counted separately. |
| Setup and publishing | Source-file upload, assisted geometry preparation, prepared geometry/inventory import, draft preview, developer review, and publishing. |

**Perspective means an angled view of the plot-and-road map.** Building models, interiors, photographic Street View, and architectural walkthroughs are outside V1. Also deferred: apartment/floor selection, automatic conversion of arbitrary CAD/PDF files, a full CAD editor, payments/bookings, advanced CRM integrations, and AI chat.

**Layout preparation:** The user supplied `U-255-Model.pdf` for Crystal City Phase III and a Magical Foods landmark link with annotated location screenshots. The PDF contains vector geometry; CAD is not needed for the initial plan viewer. Preserve the combined 101–105 block and source-stated areas. The plan is marked N.T.S.; the landmark pin does not establish exact alignment. Confirm geographic placement using reliable reference points and obtain developer review before publishing. See [source assessment](SOURCE_ASSESSMENT.md).

**Stack:** Next.js, React, TypeScript, and Node.js route handlers; Supabase PostgreSQL, Auth, and Storage; GeoJSON and PostGIS for geographic data; MapLibre GL JS with react-map-gl and Google Maps Platform's official 2D Map Tiles API for satellite imagery; Tailwind CSS and customized shadcn/ui components; React Hook Form and Zod. Use QGIS for assisted layout preparation. Deploy the application on Vercel.

**Map provider decision:** Google is the selected imagery provider. MapLibre renders Google's satellite tiles alongside our own plot geometry and controls the overhead/angled camera; V1 does not require Google's photorealistic 3D service. Implement tile-session renewal, viewport attribution, supported zoom limits, restricted API credentials, usage monitoring, and quotas. Verify imagery clarity and phone performance at the first project location. Geometry and measurements come from developer-provided plans or survey data, not from tracing Google imagery. Keep caching of our geometry separate from Google's tile caching rules. See [2D Tiles integration](https://developers.google.com/maps/documentation/tile/2d-tiles-overview), [usage policies](https://developers.google.com/maps/documentation/tile/policies), and [India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india).

**Later Google features:** Roadmap/hybrid display, Places, Routes, and available Street View can be evaluated as later additions. Street View coverage does not provide a future development's internal walkthrough or a view from every plot; those experiences need project-specific captures or models. Additional APIs have their own usage charges and coverage requirements.

**Data and access:** Use stable plot IDs across geometry, inventory, enquiries, and layout revisions. Keep public project data separate from private leads and notes. Enforce developer/project access in the backend and database. Cache published geometry separately from changing availability.

**Design and mobile quality:** Follow the [buyer UI reference](UI_REFERENCE.md): Spacer-inspired satellite-first mobile view with compact floating controls, and MapBhoomi-informed desktop composition and plan presentation. Use one responsive viewer, a mobile plot-details bottom sheet, clear enquiry actions, availability freshness and usable touch targets. Keep developer customization to branding, content, price visibility and a few display settings rather than a page builder. Establish shared typography, spacing, colours and motion; distinguish map gestures from panel scrolling. Test Android Chrome and iPhone Safari with slower connections, readable labels, complete loading/error states and reduced-motion support.

**Launch acceptance checks**

- The original QR still opens the correct project after a content or layout revision.
- The approved layout stays geographically aligned while zooming, panning, and tilting; the same plot remains selected across modes.
- A phone user can find a plot, read its details, and submit an enquiry without help.
- The developer receives the selected plot(s), preferences, and campaign source; retrying the same submission does not create a duplicate lead.
- Inventory edits reach buyers within the configured refresh interval and show the correct update timestamp.
- Private leads/notes are absent from public responses; another developer cannot access them.
- Existing/proposed amenity labels and public document choices are preserved in the buyer view.

**Delivery estimate:** The first viewer prototype is complete. The [technical plan](TECHNICAL_PLAN.md) estimates about 18–25 additional working days for the remaining scoped V1, with phase-level deliverables and checks. This assumes one experienced developer working full-time with Codex, assisted onboarding, one reusable design and timely sample inputs. Account waiting, survey clarification and preparation of additional customer layouts are separate. Re-estimate after the upload and Google integration milestones using actual results.

**Current status:** The Crystal City viewer is preserved as the first prototype. Phase 1 Batch 1 now adds the Supabase application clients, five RLS-protected tables, platform-admin/developer/sales access rules, authentication and basic workspace screens. The initial migration is applied to `apexplot-dev`; the first platform-admin sign-in and protected dashboard are verified. Dashboard polish and responsive Chrome previews are implemented. Invitation/recovery email delivery, hosted developer/sales journeys and physical-device verification remain Phase 1 follow-up work. Uploads, Google imagery, publishing and lead capture remain later phases. See [verified progress](PHASE1_PROGRESS.md). Desktop and mobile reference screens are captured in the [buyer UI reference](UI_REFERENCE.md); the prototype has not yet been restyled to match. Continue using the [phased technical plan](TECHNICAL_PLAN.md) and [account setup checklist](SETUP_CHECKLIST.md). The selected imagery provider remains Google; validate the Map Tiles delivery and credential approach in Phase 3 rather than assuming website-referrer restrictions secure that API. Google Cloud setup remains deferred.
