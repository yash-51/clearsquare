import { LOCATIONS_PATH } from '@/lib/public-site';

type CityGuide = {
  slug: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  heading: string;
  example: string;
  checklist: string[];
  question: string;
  answer: string;
  reference: { label: string; url: string };
};

const maharashtraGuides: CityGuide[] = [
  {
    slug: 'purandar',
    name: 'Purandar',
    title: 'Interactive plot maps for Purandar layouts',
    description:
      'Turn a Purandar layout PDF into a live plot map. Show the project village, site entrance, plot sizes and availability in one WhatsApp link.',
    intro:
      'Help buyers reach the right layout in Purandar taluka. ClearSquare digitises your plot layout and adds the site location, so someone planning a visit can see the village, check availability and get directions from one link.',
    heading: 'Put the village and meeting point on the buyer map',
    example:
      'Saswad and Jejuri are both in Purandar taluka. If your brochure uses one of them as a nearby town, include the actual project village and use the pin where your salesperson meets visitors. Test the directions from the main approach road before sending the map to a buyer.',
    checklist: [
      'Send the village name and a numbered PDF for the layout you want to publish.',
      'Drop a pin at the gate your team uses and share the final turn or landmark.',
      'Ask a colleague unfamiliar with the site to open the preview and test the directions.',
    ],
    question: 'What if the layout is known by the nearest town?',
    answer:
      'Use the town in your directions for context and keep the project’s actual village in the address. That gives buyers a useful reference without sending them to the town centre.',
    reference: {
      label: 'Pune district’s listing for Saswad and Jejuri',
      url: 'https://pune.gov.in/en/service/aaple-sarkar-2/',
    },
  },
  {
    slug: 'nashik',
    name: 'Nashik',
    title: 'Interactive plot maps for Nashik site visits',
    description:
      'Turn a Nashik plot layout into an interactive map. Show the entrance pin, plot sizes and live availability in the link you send to buyers.',
    intro:
      'Make it easier for buyers to plan a site visit to your Nashik-area project. ClearSquare turns your layout into an interactive map so buyers can see the entrance, check plot sizes and shortlist available plots on their phones.',
    heading: 'Help buyers find the right entrance before a site visit',
    example:
      'If you’re selling a layout near Igatpuri or Trimbakeshwar, share the pin for the gate your team uses for visits. Add any useful approach directions so buyers can shortlist a plot and find the meeting point from the same link.',
    checklist: [
      'Mark the gate used for visits and send its map pin along with your layout PDF.',
      'Identify the approach road and any internal roads buyers should see on the map.',
      'Send the plot size and availability list so visitors can shortlist before leaving home.',
    ],
    question: 'Which pin should I send if the site has more than one gate?',
    answer:
      'Send the pin your team wants buyers to use for visits. If the layout also shows another access point, mark both on the source and identify the visitor entrance when reviewing the private preview.',
    reference: {
      label: 'Nashik district’s taluka directory',
      url: 'https://nashik.gov.in/en/about-district/administrative-setup/tehsil/',
    },
  },
  {
    slug: 'nagpur',
    name: 'Nagpur',
    title: 'Live plot availability maps for Nagpur developers',
    description:
      'Create a live plot availability map for your Nagpur project. Give your sales team and channel partners one link to share on WhatsApp.',
    intro:
      'Give your Nagpur sales team and channel partners one plot map to share. Buyers can open the link from WhatsApp and check which plots are available, on hold or sold as your team updates the map.',
    heading: 'Use one map when multiple people are selling the same plots',
    example:
      'An old layout forwarded by a channel partner can still mark a plot available after it goes on hold. For a layout in Besa or elsewhere around Nagpur, share the map link with the project name and locality. Assign someone on your team to update the map when a hold is placed or released.',
    checklist: [
      'Send the numbered layout and inventory sheet for the plots your team is selling.',
      'Agree on the status of plots already on hold before sharing the buyer link.',
      'Decide which prices buyers should see and who keeps the inventory current.',
    ],
    question: 'How should agents share a plot that is on hold?',
    answer:
      'Keep it marked on hold in the live map until your team releases it. An agent can forward the same link and suggest another available plot while your team confirms the hold.',
    reference: {
      label: 'Godrej Properties’ Besa plotted development',
      url: 'https://www.godrejproperties.com/landing-page/nagpur/plotted/godrej-orchard-estate/',
    },
  },
  {
    slug: 'mumbai-metropolitan-region',
    name: 'Mumbai Metropolitan Region',
    title: 'Interactive plot maps for Mumbai Metropolitan Region',
    description:
      'Give buyers a mobile plot map for your Panvel, Karjat or other MMR layout. Share site directions, plot dimensions and live availability before a visit.',
    intro:
      'Let buyers shortlist plots before travelling to your development in the Mumbai Metropolitan Region. Share one mobile map with plot dimensions, current availability and the project location, so the sales call can start with a specific plot.',
    heading: 'Help buyers shortlist before travelling from Mumbai',
    example:
      'Panvel and Karjat are both in MMR. For a project in either area, use the actual locality in the project name or address and check the route to the gate on a phone. If a buyer is comparing more than one development, give them the project name and plot number together in your follow-up.',
    checklist: [
      'Include the project name and locality used in your brochure with the map pin.',
      'Choose two or three representative plots with verified dimensions to walk through on a call.',
      'Send the buyer map before the visit and confirm the shortlisted plot number when scheduling.',
    ],
    question: 'Can buyers check the plot map before visiting from Mumbai?',
    answer:
      'Yes. They can open the public link on a phone, tap specific plots and use the directions from the map without installing an app.',
    reference: {
      label: 'Mumbai Metropolitan Region Development Authority’s regional overview',
      url: 'https://mmrda.maharashtra.gov.in/en/about-us/about-mmr',
    },
  },
];

const centralWesternGuides: CityGuide[] = [
  {
    slug: 'indore',
    name: 'Indore',
    title: 'Interactive site plans for plotted developments in Indore',
    description:
      'Create an interactive site plan for a plotted development in Indore. Share the active phase, plot dimensions and enquiry link with buyers.',
    intro:
      'Turn the phase you’re launching in Indore into a clickable site plan. Buyers can compare plot dimensions, check availability and enquire about the specific plot they’re considering.',
    heading: 'Prepare a buyer map for the phase you’re launching',
    example:
      'If you’re launching a phase along Indore–Ujjain Road, use the layout and inventory for that phase when you prepare the brochure or site-board QR code. Scan the code from a phone before printing and check that the plot numbers and enquiry details match the phase your team is selling.',
    checklist: [
      'Send the latest phase layout with plot numbers, roads and amenities visible.',
      'Share the dimensions and area for that phase in a sheet, matched by plot number.',
      'Check the buyer link and the enquiry handoff on a phone before printing a QR code.',
    ],
    question: 'Can I start with the phase I am launching?',
    answer:
      'Yes. Send the layout and inventory for the phase currently taking enquiries. Check that the link opens that project and that its visible plot numbers match the brochure before printing the QR code.',
    reference: {
      label: 'Godrej Properties’ Indore–Ujjain Road project announcement',
      url: 'https://nsearchives.nseindia.com/corporate/GODREJPROP_13112026055158_SEintimationPressrelease.pdf',
    },
  },
  {
    slug: 'raipur',
    name: 'Raipur',
    title: 'Interactive plot layout maps for Raipur and Nava Raipur',
    description:
      'Digitise a Raipur or Nava Raipur plot layout. Match sector, pocket and plot references so your sales team can identify the exact plot behind an enquiry.',
    intro:
      'Make each plot in your Raipur project easy to identify on a phone. ClearSquare turns your plan into a clickable map, so the buyer and the salesperson can refer to the same plot number.',
    heading: 'Carry sector and pocket references into sales enquiries',
    example:
      'Nava Raipur Atal Nagar’s published Sector 30 plan shows multiple pockets within one sector. If your own layouts use similar numbering, carry the sector or pocket name with the plot reference in your files and follow-up messages. A plot number by itself can be ambiguous when two pockets start at 1.',
    checklist: [
      'Label each source PDF with its project, sector or pocket name before sharing it.',
      'Provide a plot schedule that matches the labels printed on each layout.',
      'Test an enquiry for a plot number reused in another pocket and check that the sales team can identify the right one.',
    ],
    question: 'How do we handle the same plot number in different pockets?',
    answer:
      'Keep the pocket or phase visible in the project name or layout reference. Ask your team to repeat that reference in its reply alongside the plot number.',
    reference: {
      label: 'Nava Raipur authority’s Sector 30 and pocket plans',
      url: 'https://www.navaraipuratalnagar.com/wps/wcm/connect/34cb2a63-c92b-4d1c-82bd-d64c4f1ac90c/Sector%2B30%2BOctober%2B2024.pdf?CACHEID=ROOTWORKSPACE-34cb2a63-c92b-4d1c-82bd-d64c4f1ac90c-p9gVZj8&MOD=AJPERES',
    },
  },
  {
    slug: 'jaipur',
    name: 'Jaipur',
    title: 'Interactive site plans for Jaipur plot developers',
    description:
      'Create a clickable site plan for a Jaipur plotted development. Help buyers see plot dimensions, corner positions and the approach road before a visit.',
    intro:
      'Give buyers a clear view of where each plot sits within your Jaipur layout. A clickable site plan lets them compare plot dimensions and see which internal road, junction or open space each plot faces.',
    heading: 'Show the plot’s position inside the project',
    example:
      'For a layout near Bagru on the Jaipur–Ajmer road, a buyer needs the project turnoff to find the site and the internal road to find the plot. Keep those two pieces of information distinct. Verify the source plan’s north arrow before referencing a plot’s facing in your sales material.',
    checklist: [
      'Use a source layout that shows the north arrow, internal roads and visible plot numbers.',
      'Check a corner plot and an interior plot against the source plan in the preview.',
      'Write down the approach from Ajmer Road separately from the directions inside the project.',
    ],
    question: 'Can buyers see which plots sit at a road corner?',
    answer:
      'They can inspect the plot boundary against the internal roads on the map. If you advertise a plot as a corner plot, confirm its location and dimensions against your source plan before sharing.',
    reference: {
      label: 'Jaipur Development Authority’s Bagru and Ajmer Road profile',
      url: 'https://jda.rajasthan.gov.in/content/dam/raj/udh/development-authority/jda-jaipur/pdf/MDP/Vol3.pdf',
    },
  },
  {
    slug: 'ahmedabad',
    name: 'Ahmedabad',
    title: 'Digital plot layout maps for Ahmedabad developers',
    description:
      'Digitise a plotted layout near Ahmedabad. Reconcile plot numbers, area units and the prices you choose to publish before sharing the buyer map.',
    intro:
      'Make your Ahmedabad plot schedule easier to compare. ClearSquare connects the plot outline to its area and availability, with prices shown when your team chooses to publish them.',
    heading: 'Match the map to your plot schedule and price sheet',
    example:
      'For a layout in the Ahmedabad market around Sanand or Bavla, review the buyer map against the area units in your source documents. If your sales quote is in square yards and the plan shows square feet, 200 sq yd equals 1,800 sq ft. Check the conversion before anyone calculates a price from the displayed area.',
    checklist: [
      'Send the plot area sheet with its units written in the column header.',
      'Keep the rate per unit and the total plot price in separate columns when preparing your pricing sheet.',
      'Spot-check a standard plot and an irregular plot against the source layout before publishing.',
    ],
    question: 'Can we review the plot map before showing prices?',
    answer:
      'Yes. Use the private preview to check areas and plot numbers, and keep prices hidden on the buyer map until your team is ready to make them public.',
    reference: {
      label: 'Arvind SmartSpaces’ Sanand plotted development announcement',
      url: 'https://www.arvindsmartspaces.com/wp-content/uploads/2025/02/ASL-Media-Release-New-Horizontal-Project-in-Sanand-17-02-2025.pdf',
    },
  },
  {
    slug: 'surat',
    name: 'Surat',
    title: 'Plot layout maps for Surat sales teams',
    description:
      'Turn a Surat plot layout into a mobile map. Keep plot numbers and village references consistent across Gujarati brochures, WhatsApp replies and enquiries.',
    intro:
      'Give buyers a Surat plot map that matches the brochure your team shares. Keep plot numbers consistent across the printed plan, the clickable map and sales replies so the buyer can refer to the same plot throughout.',
    heading: 'Keep plot labels consistent across brochures and messages',
    example:
      'Olpad and Kamrej are separate talukas in Surat district. If your brochures refer to a village or use Gujarati labels, send the village name exactly as your team uses it and a plot-number list matched to the PDF. Use the same plot number in Gujarati and English WhatsApp replies so the salesperson can find the correct record.',
    checklist: [
      'Send a legible PDF and a typed plot list if some labels are hard to read on a scan.',
      'Give your sales team the spelling it should use for the village and project name.',
      'Test the printed plot number against what buyers see when tapping it on a phone.',
    ],
    question: 'Can I send a Gujarati layout PDF?',
    answer:
      'Send the PDF with a typed list of plot numbers, sizes and any labels you want to verify. Review those labels in the private preview before sharing the map.',
    reference: {
      label: 'Surat district’s revenue village lists for Olpad and Kamrej',
      url: 'https://surat.nic.in/village-panchayat/',
    },
  },
];

const southernGuides: CityGuide[] = [
  {
    slug: 'hyderabad',
    name: 'Hyderabad',
    title: 'Live plot inventory maps for Hyderabad developers',
    description:
      'Give buyers a live inventory map for a Hyderabad plotted development. Let them filter by availability and area before enquiring about a specific plot.',
    intro:
      'Let buyers shortlist available plots by size in your Hyderabad development. Give your sales team one map to share and ask buyers to open the plot they want to discuss.',
    heading: 'Set up the filters buyers use to shortlist',
    example:
      'For a layout in Shankarpally or Maheshwaram, decide which area ranges your team gets asked about and review those filters before sharing the map. Test a range with both available and held plots to check that the shortlist reflects your current inventory.',
    checklist: [
      'Record the unit used for each plot size in your inventory sheet.',
      'Set the current status of each plot before distributing the link to sales staff.',
      'Try a buyer’s usual size range on a phone and confirm the results with the inventory owner.',
    ],
    question: 'Can I share the inventory while keeping prices private?',
    answer:
      'Yes. You can let buyers see plot size and availability while keeping price details unpublished. Ask buyers to enquire about the plot they want to discuss.',
    reference: {
      label: 'HMDA’s area maps for Shankarpally and Maheshwaram',
      url: 'https://www.hmda.gov.in/master-planning-2031/',
    },
  },
  {
    slug: 'bengaluru',
    name: 'Bengaluru',
    title: 'Interactive plot maps with dimensions for Bengaluru',
    description:
      'Build a clickable layout map in the Bengaluru market. Show plot dimensions and area so buyers can compare prospects around Devanahalli or Hoskote.',
    intro:
      'Give Bengaluru plot buyers the dimensions alongside the shape on the plan. Share a clickable map where someone can tap a plot and see the frontage, depth and area you provide.',
    heading: 'Check frontage, depth and area before sharing the layout',
    example:
      'For a project around Devanahalli or Hoskote, a 30 × 40 ft rectangle has an area of 1,200 sq ft. An irregular plot with similar frontage can have a different area. Use the area in your verified plot schedule and check which side fronts the road rather than assuming every plot in a row is identical.',
    checklist: [
      'Send dimensions and area matched by plot number with the units clearly labeled.',
      'Include the original outline for tapered or corner plots so buyers can see their shape.',
      'Compare a standard plot and an irregular one in the preview before making the link public.',
    ],
    question: 'What should I supply for an irregular plot?',
    answer:
      'Send its outline and verified area. Include labeled dimensions wherever the layout documents provide them so the preview can be checked against your source.',
    reference: {
      label: 'Bengaluru Rural district’s Devanahalli and Hoskote directory',
      url: 'https://bangalorerural.nic.in/en/taluk-panchyat-details/',
    },
  },
  {
    slug: 'chennai',
    name: 'Chennai',
    title: 'Interactive plot layouts for Chennai developers',
    description:
      'Publish an interactive site plan for your Chennai-area plotted development and give buyers one link for the current layout, brochure and site details.',
    intro:
      'Give Chennai-area buyers one place to open the site plan and find the documents your sales team publishes. They can inspect a plot, check availability and refer to the current brochure when they enquire.',
    heading: 'Keep the brochure and buyer map in sync',
    example:
      'For a project around Vandalur or Guduvancheri in Chengalpattu district, use the same project name and locality in the brochure and buyer map. When a brochure is revised, check that its page with the numbered plan and its project address still match the map your agents are sharing.',
    checklist: [
      'Provide the publishable brochure and identify the numbered source layout separately.',
      'Put a revision date on brochure files so your team can spot an old version.',
      'Open the current brochure from the public preview and compare one plot number, the project address and the team’s contact details.',
    ],
    question: 'Can buyers find our brochure from the plot map?',
    answer:
      'Yes. Add the brochure intended for buyers to your project’s public documents. Check the published buyer view to make sure the correct file is available.',
    reference: {
      label: 'Chengalpattu district’s Vandalur and Guduvancheri records',
      url: 'https://chengalpattu.nic.in/administrative-setup/revenue-administration/',
    },
  },
  {
    slug: 'coimbatore',
    name: 'Coimbatore',
    title: 'Interactive plotted layout maps for Coimbatore',
    description:
      'Give buyers an interactive Coimbatore layout map with plot shapes, internal roads, open spaces and the amenities shown in your project plan.',
    intro:
      'Show how available plots relate to the roads and open spaces in your Coimbatore layout. Buyers can explore the project from a phone and ask about a plot based on where it sits within the plan.',
    heading: 'Show how plots relate to roads and open spaces',
    example:
      'For a layout in Annur or Sulur, identify the internal roads and any common open spaces on the source plan. In the preview, open a plot near an open space and another deeper within the layout. Check that buyers can distinguish what is inside the project from nearby landmarks outside it.',
    checklist: [
      'Mark the site boundary and identify common spaces on the source layout.',
      'Send the labels for project amenities and identify any that are planned.',
      'Review that neighboring land and landmarks are visible only as site context.',
    ],
    question: 'How should I describe a planned common area?',
    answer:
      'Use the name and location from the layout you supply. Make the current status clear in the project details so a buyer can distinguish planned features from ones already in use.',
    reference: {
      label: 'Coimbatore district’s Annur and Sulur taluk directory',
      url: 'https://coimbatore.nic.in/revenue-administration/',
    },
  },
  {
    slug: 'mysuru',
    name: 'Mysuru',
    title: 'Interactive plot maps and buyer enquiries in Mysuru',
    description:
      'Create a map for your Mysuru plotted development. Give buyers a way to enquire about a selected plot and help your team follow up with the right project details.',
    intro:
      'Make your Mysuru plot enquiries easier to follow up. Buyers can open a plot on the interactive map, and your sales team can refer to that plot when replying and arranging a visit.',
    heading: 'Give every enquiry a clear handoff',
    example:
      'If your team handles separate projects around Hunsur and Nanjangud, use the project name and plot number in its first reply. Assign each project a person to check new enquiries. Before sharing the map, submit a test enquiry and have that person verify which project and plot it belongs to.',
    checklist: [
      'Confirm the sales contact and enquiry recipient for the project you are publishing.',
      'Use the same plot reference in the map, the inventory and your team’s follow-up.',
      'Run a test enquiry on a phone and confirm the team can find it before the link goes out.',
    ],
    question: 'What should the sales team mention in its first reply?',
    answer:
      'Repeat the project and plot number, confirm current availability and agree on the next step with the buyer. Check the map or inventory before offering an alternative plot.',
    reference: {
      label: 'Mysuru district’s Hunsur and Nanjangud taluk maps',
      url: 'https://mysore.nic.in/en/mapofdistrict/',
    },
  },
];

export const locationGroups = [
  { region: 'Maharashtra', guides: maharashtraGuides },
  { region: 'Central and Western India', guides: centralWesternGuides },
  { region: 'South India', guides: southernGuides },
];

export const cityGuides = locationGroups.flatMap(({ guides }) => guides);

export function cityGuidePath(slug: string) {
  return `${LOCATIONS_PATH}/${slug}`;
}

export const locationsImage = {
  src: '/landing/buyer-map.webp',
  width: 2100,
  height: 1300,
  alt: 'Interactive Crystal City Phase 3 map with numbered plots and availability by colour.',
  caption: 'ClearSquare’s live Crystal City demo in Pune.',
};
