# Crystal City buyer content and file workflow audit

Verified 15 November 2026 using the public buyer page and the controlled developer login in Codex's built-in browser. No publication, price or availability changes were submitted during this audit.

## Public buyer page

- The page loaded without requiring sign-in before the developer login. Its heading presents Crystal City, Phase 2 and Uruli Dewachi, Pune.
- Search listed all 35 selectable parcels, including the combined 101–105 parcel at 10,000 sq ft. Spot checks included 106 at 3,050 sq ft, 112 at 900 sq ft, 112A at 555 sq ft and 134 at 3,530 sq ft.
- Availability labels reflected saved inventory: examples were 106 Available, 112 Sold, 112A On hold and 123 No info. Plot 106's details showed the restored availability and the 15 November update time from the preceding sales check.
- The status switch returned `aria-checked=false` and hid the legend when off; switching it back on restored the legend and checked state. Computed legend colours were Available `#64ce8a`, On hold `#73b9ee`, Sold `#ef8580` and No info `#c4cbd2`. The map and legend share the inventory colour model.
- Plot 106's summary and detailed panel both displayed Price on request. Numeric-price display remains hidden; this audit did not enable price publishing or change prices.
- The published edition has no brochure, gallery photos, amenity entries or nearby-place entries. The panels give empty-state messages; the About text remains development verification copy and needs real project content before launch.
- Satellite startup failed in this session. The illustrated layout, plot interactions and inventory remained usable. The server log recorded a public satellite startup failure without enough diagnostic detail to establish its cause. Satellite imagery is not marked verified by this audit, and no Google configuration or request allowance was changed.

## Demo file workflow

Created one original, clearly labelled demo PDF and two original test-card images. They contain no property claims or real site photographs. Uploaded through the normal Files page as one buyer document and two project photos; the original source PDF was not modified or archived.

| Check | Result |
| --- | --- |
| PDF and PNG upload | Passed; files reached Uploaded · private |
| Caption and display-order editing | Passed; saved values and ordering persisted across reload |
| Intended-for-buyers flag | Passed; private preview included selected files, while the existing public edition continued to exclude them |
| PDF download | Passed; downloaded bytes matched the uploaded PDF exactly |
| Photo loading | Passed in private preview; loaded image dimensions were 1200 × 800 |
| Replacement workflow | Passed by uploading a second image, selecting it and archiving the first; the preview showed the replacement caption/image |
| PDF and photo archive/restore | Passed; archived files lost their download/edit controls and could be restored |
| Final cleanup | All three demo uploads archived; buyer-selection flags cleared before final archive; reload confirmed only the original source remains active |
| Preview cleanup | Reload showed no selected photos or documents; the photo panel displayed its empty state |

The product uses Archive as recoverable removal. These tests did not permanently erase storage objects. File replacement currently means uploading the replacement and archiving the old file; there is no in-place binary editor. Publishing the demo assets and testing their anonymous download route were not performed. The active public edition was not republished.

## Remaining content and UI observations

- Supply a real brochure, site photographs, project description, amenity completion statuses and verified nearby-place details when available.
- Configure actual contact/WhatsApp information separately when ready.
- The source-file card says Awaiting layout preparation even though the associated plan has been reviewed; the label should be made neutral or connected to actual preparation state in a later UI change.
- Very small files round to 0.00 MB on the Files page; showing KB would be clearer.
- Satellite follow-up completed after this audit: the owner approved removing the development key's IP restriction, preserving its two API restrictions. The public buyer map then rendered satellite imagery and attribution successfully in Chrome. See [map request audit](MAP_REQUEST_AUDIT.md). Actual-phone testing remains outstanding.

## Evidence

Ignored local fixtures and screenshots are under `tmp/content-audit/`. Evidence includes the public plot list, loaded private gallery, public overview and final archived-file state. No source code was changed in this audit. Documentation whitespace validation passed.
