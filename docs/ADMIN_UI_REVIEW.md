# Availability diagnosis and admin UI review

14 November 2026.

## Availability diagnosis

The owner's open buyer tab included `sample=1`. That development-only presentation mode replaces real statuses with example values and intentionally disables polling. The database records were present; the mismatch was the viewer mode.

Saved availability/pricing now takes priority over demo mode. An old sample link returns the real viewer once any plot has a saved inventory timestamp, a non-unknown status or visible saved pricing. The client removes the obsolete sample query parameter while preserving the selected plot. Status colours start enabled. Demo mode, where still usable for an untouched draft, explicitly says Demo data / Not live / Use real data. The availability editor links to a real-data preview and explains its 30-second check interval. Availability writes invalidate the correct Next.js dynamic preview page pattern.

Chrome verification compared all 35 admin parcels against all 35 buyer search results using their displayed labels and statuses. There were no mismatches: 10 Available, 3 On hold, 6 Sold, 16 No info. Plot 119 showed Sold both in its admin radio selection/history and in its map popup. No availability, price, lead or alignment data was changed during this review.

## Shared admin changes

- Fixed the `.inlineAction button` specificity rule that overwrote the primary button's white text and underlined it. Primary/secondary buttons now retain their own colours inside action rows.
- Added readable disabled states, focus treatments and consistent file input styling.
- Updated the shared admin palette to slate, neutral backgrounds and an amber brand mark. Semantic inventory colours remain unchanged.
- Improved panel, action and help-text spacing. Enquiry cards have clearer sections and compact, aligned follow-up controls.
- Availability has saved status totals. Inventory/pricing editors stack based on the content container width, avoiding narrow columns beside the desktop sidebar.
- Amenity/nearby forms use a dedicated two-column resource grid with a one-column narrow layout. Contact settings use paired fields at wide widths.
- Mobile project tabs scroll horizontally and automatically reveal the current section without scrolling the page vertically. Settings retains the project navigation.
- Dark map placeholder text and disabled map controls retain readable contrast.

## Screen review

Read-only browser navigation reviewed these existing admin routes and their action/form labels:

| Screen | Route |
| --- | --- |
| Project directory | `/dashboard/projects` |
| Create project | `/dashboard/projects/new` |
| Project overview | `/dashboard/projects/[id]` |
| Project settings | `/dashboard/projects/[id]/edit` |
| Files | `/dashboard/projects/[id]/files` |
| Amenities and nearby | `/dashboard/projects/[id]/content` |
| Layout revisions | `/dashboard/projects/[id]/layout` |
| Revision review and schedule | `/dashboard/projects/[id]/layout/[revisionId]` |
| Alignment editor | `/dashboard/projects/[id]/layout/[revisionId]/alignment` |
| Availability | `/dashboard/projects/[id]/inventory` |
| Pricing | `/dashboard/projects/[id]/pricing` |
| Enquiries | `/dashboard/projects/[id]/enquiries` |
| Team and access | `/dashboard/team` |
| Developer workspaces | `/dashboard/organisations` |
| Map connection | `/dashboard/maps` |
| Map preview/request controls | `/dashboard/maps/preview` |

Desktop visual review covered the shared layout and representative forms, cards, pricing, content, workspace, map and alignment screens. Phone emulation at 440 × 956 verified enquiry follow-up controls, selected plot 119 and its Save availability button, status totals, stacked editors and active-tab visibility. Real-phone and cross-account release checks remain separate.

Validation: 143 tests passed, including a regression for saved values overriding old sample links; TypeScript, Prettier and whitespace checks passed. The production build passed after the final UI changes. The existing permission and mutation contracts are unchanged.
