# Open-source reuse shortlist

Reviewed 11 November 2026. Scope: public GitHub repositories, documentation, selected manifests, license declarations and release notes. These candidates have not been installed, executed, performance-tested or security-audited in ApexPlot. No GitHub connection, remote fork or push was made.

## Decision

Keep the existing Next.js, React, TypeScript, Supabase and MapLibre architecture. Use established libraries for individual capabilities and selectively adapt small components where they save work. The repositories reviewed did not establish a mature, ready-to-run equivalent of the required Spacer/MapBhoomi product.

## Related applications

| Repository | What it provides | Fit for ApexPlot |
| --- | --- | --- |
| [Real Estate DataMap](https://github.com/NDHoang2003/real-estate-datamap) | Parcel maps, property context and development massing; TypeScript, Leaflet, Node and Rust. GitHub lists MIT. The public edition has three curated demo projects. | Useful reference for spatial data organisation. Its feasibility workflow and architecture differ substantially from our plot-sales product; do not adopt as the application base. |
| [Plot Booking](https://github.com/raju4789/plot-booking) | React and Spring Boot app with login, booking/unbooking and status colours; uses H2. | Partial functional overlap. Different backend and no verified satellite/import workflow. No reuse license was confirmed from the inspected root/README, so do not copy code until permission is established. |
| [rplt](https://github.com/SethNC/rplt) | Agricultural research-plot grids over imagery, numbering and geographic exports. GPL-3.0. | A geometry reference, not a land-sales platform. Do not select its code as our base without deliberately addressing its copyleft license requirements. |

## Useful building blocks

| Candidate | License | Proposed use and phase |
| --- | --- | --- |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | BSD-3-Clause | Already in the prototype. Keep map camera, layers and interaction work for Phase 3, subject to the planned Google imagery integration check. |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | Select accessible form, dialog, sheet and table primitives during Phases 1–2. Apply our own design tokens and layouts. |
| [Terra Draw](https://github.com/JamesLMilner/terra-draw) | MIT | Optional admin polygon editing in Phases 2–3 if assisted import needs it. Load only in the admin tool. It does not convert PDF/CAD into an approved layout. |
| [Turf.js](https://github.com/Turfjs/turf) | MIT | Selected geometry helpers during import/viewer work. Keep source-stated areas separate from calculated estimates; enforce final validation on the server. |
| [PDF.js](https://github.com/mozilla/pdf.js) | Apache-2.0 | Phase 2 source-plan previews where a custom viewer is useful. Rendering a PDF does not identify its plots or geographically align them. |
| [ezdxf](https://github.com/mozman/ezdxf) | MIT | Optional offline operator script for DXF preparation. This does not require a Python web service. Request a DXF export when supplied native DWG files need conversion. |
| [Atomic CRM](https://github.com/marmelab/atomic-crm) | MIT | Phase 5 reference or selective component reuse for leads, notes, follow-up and pipeline UI. React, shadcn and Supabase overlap with our stack, but its application uses Vite. Keep our own project/plot schema and organisation access model. |

[dxf-parser](https://github.com/gdsestimating/dxf-parser), MIT, is a JavaScript alternative worth checking against a real DXF if a Node-only preparation script is sufficient. Avoid installing both parsers before there is a demonstrated need.

## Checks before adoption

- Terra Draw's [release history](https://github.com/JamesLMilner/terra-draw/releases) includes 1.39.0 on 28 October. Its README lists MapLibre 4/5, while the [adapter manifest](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/packages/terra-draw-maplibre-gl-adapter/package.json) accepts MapLibre >=4. Our installed version is 6.17.0; verify editing and selection with that version before adopting the adapter.
- Atomic CRM's [v1.6.1 release](https://github.com/marmelab/atomic-crm/releases/tag/v1.6.1) fixes a public-signup access vulnerability. The fix includes database and edge-function changes. Use patched sources; copying frontend components is not a substitute for our organisation isolation and role policies.
- Pin versions when adopting code and preserve the applicable copyright/license notices. Verify licenses for any separately copied assets and dependencies at that point.

Google imagery remains a separate API integration and expense; an open-source renderer does not supply Google satellite imagery. Keep the existing integration decision and delivery checks in [TECHNICAL_PLAN.md](TECHNICAL_PLAN.md).

## Effect on scope and effort

Reuse reduces work on low-level map interactions, UI primitives and document rendering. Our product-specific work remains: assisted layout review/alignment, role boundaries, inventory, revision publication, permanent campaign links and plot-specific enquiries.

The existing 18–25 working-day planning range already assumes framework/library reuse. Do not subtract another speculative time saving from it. Re-estimate after the relevant integration succeeds; a full CRM or unrelated map-app fork could add more adaptation work than it saves.
