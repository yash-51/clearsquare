# Buyer viewer design reference

Updated direction on 11 November 2026: use [Spacer Nakshatra](https://spacer.land/2QMAh?status=il4klN) as the primary mobile interaction reference, with its satellite map and floating controls. Retain [MapBhoomi Shree Balaji Homes](https://mapbhoomi.com/l/srinidhi-homes/shree-balaji-homes) for desktop composition, plan artwork and information hierarchy. This refines the earlier approximate 90% MapBhoomi reference: mobile should feel familiar to Spacer while using our own button arrangement, branding, project data and artwork.

The existing Crystal City viewer remains a functional prototype. Its selection and camera behaviour can carry forward. Build one responsive viewer with shared state and components; mobile and desktop arrange those components differently. The Phase 3 first batch implements this responsive composition in the private database-backed preview; the original prototype remains separately available. The later artwork pass adds source-labelled roads, small illustrative amenity trees and a sand/mint/lavender palette. Platform admins can inspect the saved approximate placement on Google satellite imagery inside the private buyer preview; reviewed public imagery, published inventory and lead submission remain pending. See [Phase 3 progress](PHASE3_PROGRESS.md).

## Mobile recommendation

Spacer is the better starting point for our mobile QR journey: the satellite context stays behind the layout, the header floats over the map, and search, availability and enquiry remain in the same view. Its lower controls are still crowded. MapBhoomi is useful for clearer status summaries, structured plot details and richer plan presentation. These are design judgements from the inspected projects, not measured performance rankings.

The mobile composition should be:

- Top: compact project identity and share; a small searchable plot field with a filter action below it.
- Map: the satellite image and fitted project remain the main surface. A small right rail contains perspective and recenter; zoom buttons can join it where space permits.
- Bottom: a compact project summary with availability/freshness and three primary actions: Project details, Directions and Enquire. Project details opens tabs for About, Photos and Documents; the enquiry sheet offers the form and contact shortcuts.
- Plot selection: the summary becomes a plot bottom sheet containing number, status, area, facing, optional price and enquiry. Expanding it reveals dimensions and other details without losing selection.
- Secondary controls: layout/satellite background and availability display belong in a small view menu. Zones, measurement tools and overlapping GPS/Locate buttons are not required on the V1 main screen.

No decorative splash screen or always-running scene animation is required. Keep provider attribution clear, avoid a global dark overlay that unnecessarily hides satellite context, and maintain readable dark control surfaces.

Recreating Spacer's simpler map-and-panel interaction pattern should require less scene/asset work than matching MapBhoomi's extensive presentation. With identical V1 features, however, both need the same map integration, geometry, accounts, publishing and leads. The UI choice reduces presentation work; it does not halve the product build or establish which existing website runs faster on phones.

## MapBhoomi reference details

| Area | Observed reference | Our V1 treatment |
| --- | --- | --- |
| Overall layout | Near-black full-screen canvas dominated by the project plan | Retain the dark controls and desktop composition; mobile follows the satellite-first arrangement above. |
| Header | Developer name, project title, location, share/download and contact actions | Keep the hierarchy; compact contact icons on phones with accessible labels. |
| Inventory | Total, Available, Hold and Sold chips, plus optional zone colours | Keep status chips and filtering. Include Unknown when applicable and show availability freshness. Zone tiers are optional future scope, not a requirement inferred from this reference. |
| Plan | Numbered coloured parcels, internal roads, landscaping and amenities | Preserve the illustrated plan quality using our geometry and lightweight project artwork. Road widths, park shapes and readable labels matter as much as the surrounding UI. |
| Controls | Right floating rail for perspective, zoom, search, filters and reset | Keep placement and visual treatment, with usable touch targets and no overlap with open panels. |
| Navigation | Bottom dock for Media, Live, Satellite and About | Keep a compact dock where useful on desktop. Mobile uses Project details, Directions and Enquire as described above. Live is outside V1. |
| Plot details | Floating card with plot, status, area, dimensions, facing, price and contact icons | Desktop side panel; mobile bottom sheet with compact and expanded states. Keep the selected plot visible above the sheet. |
| Satellite | Project over Google imagery, nearby places and address/directions | Desktop nearby-places side panel; horizontal nearby-place chips and compact directions bar on mobile. |

**Opening behaviour remains QR → satellite with the project fitted to the usable viewport.** The reference's fresh page opens the standalone layout; our earlier satellite-first decision still applies. Retain a useful standalone layout when imagery is unavailable. Layout and satellite use the same plot identities and selection. Overhead/perspective is a camera choice, independent of the background.

## Focused improvements

1. Make plot details easier to use on a phone. Use a bottom sheet, one active overlay at a time, and a visible enquiry action that retains the plot, preferences and campaign.
2. Fit the plan to the space left by the header, tools and sheet. Use dynamic viewport height and safe-area spacing; keep map attribution visible. Aim for 44–48 CSS-pixel touch targets and readable labels at useful zoom levels.
3. Make availability trustworthy. Show the actual update time, an offline/stale state and Unknown where necessary. Keep status labels and colours consistent between chips, plots, cards and the inventory editor.
4. Make project information clear. Label amenities Existing, Under construction or Proposed; identify illustrative artwork. Present area, dimension and price units consistently, and avoid suggesting a visit request is already confirmed.
5. Keep motion purposeful. Use brief camera transitions and sheet animations, respect reduced motion, and load media only when needed. Separate map gestures from scrolling inside information panels.

## Scope boundaries

V1 perspective tilts and rotates the plot-and-road layout and supports plot focus/navigation. The reference's building models, interiors, day/night scenes, street walkthroughs, moving vehicles and extensive fly-through controls are deferred. Attractive plan artwork does not require these features.

This direction applies to the public buyer viewer. Developer accounts, project setup, uploads, assisted preparation, inventory and leads still follow the technical plan. No additional database tables are needed merely to reproduce the viewer chrome; its data comes from projects, plots, inventory, amenities, nearby places, published assets and leads.

## Delivery and review

Phase 0 now has a concrete buyer UI baseline: Spacer-inspired mobile, MapBhoomi-informed desktop and project presentation. Phase 1 establishes shared design tokens and account/dashboard foundations. Phase 2 supplies project content and assets. Phase 3 adapts the reusable viewer to this composition and integrates the geographic map. Phase 4 connects publishing, inventory freshness and campaign links; Phase 5 completes enquiries; Phase 6 verifies the complete experience on real phones.

Review the implemented viewer at narrow and wide phone sizes and desktop width, including layout, satellite, selected plot, filters, media/documents, About and enquiry. Verify selection survives background/camera changes, overlays do not conceal essential controls, and enquiry links preserve the selected plot.

## Captured reference screens

Spacer was inspected at the same **390 × 844 CSS-pixel viewport**. Availability colouring, plot search, selection, filters and perspective were exercised. Searching for plot 20 focuses the plot and changes the visible WhatsApp action to “Inquire plot 20”; no message was sent. Its filter bottom sheet offers area range, configured zones, status and a matching-plot count. This public viewer does not establish what Spacer's private developer/admin editors allow.

| Spacer screenshot | State |
| --- | --- |
| [Mobile satellite](references/spacer/mobile-satellite-390.png) | Landing map with availability colours enabled, floating controls and project contact action |
| [Mobile filters](references/spacer/mobile-filters-390.png) | Bottom sheet over the map with area, zone and status controls |

The MapBhoomi screens below were captured in Chrome on 11 November 2026 at a **390 × 844 CSS-pixel viewport**; mobile PNGs are 780 × 1688 pixels. Both reference reviews are responsive viewport inspections, not physical-phone performance tests. MapBhoomi's satellite capture retains the camera from the preceding desktop view and is not evidence of fresh-load mobile framing.

| Screenshot | State |
| --- | --- |
| [Mobile layout](references/mapbhoomi/mobile-layout-390.png) | Fresh page load: header, availability, plan, controls and dock |
| [Selected plot](references/mapbhoomi/mobile-plot-selected-390.png) | Search for plot 24 followed by its Hold/details card |
| [Mobile satellite](references/mapbhoomi/mobile-satellite-390.png) | Project overlay, nearby-place strip and directions bar |
| [Mobile filters](references/mapbhoomi/mobile-filters-390.png) | Status, zone, facing, area and price controls |
| [Additional plot card](references/mapbhoomi/mobile-plot-hover-390.png) | Plot 49 detail state |
| [Desktop satellite](references/mapbhoomi/desktop-satellite.png) | Desktop map composition with nearby places |

Search, plot selection, filters, satellite, media and About were inspected. No enquiry was submitted and no contact action was sent. These files are reference captures, not screenshots of our implemented product.
