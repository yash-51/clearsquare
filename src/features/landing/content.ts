import { FileText, Inbox, ListFilter, MapPin } from 'lucide-react';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';

export const buyerMap = `${PUBLIC_SITE_ORIGIN}/p/82d4e9cc-b7f7-4c82-813b-02876a139d5b`;

export const liveProjects = [
  {
    name: 'Sahyadri Green Valley',
    location: 'Patharwadi, Pune',
    href: '/p/3223359e-d19b-4133-8e20-82a5b642d7b6',
    thumbnail: '/landing/sahyadri-green-valley-plan.webp',
  },
  {
    name: 'Vrundavan Park',
    location: 'Kesnand, Pune',
    href: '/p/da03568c-3f27-43c9-8ed8-918b4f83c247',
    thumbnail: '/landing/vrundavan-park-plan.webp',
  },
] as const;

const commercialWhatsApp = 'https://wa.me/919172406654';
export function whatsAppUrl(message: string) {
  return `${commercialWhatsApp}?text=${encodeURIComponent(message)}`;
}

export const launchOffer = {
  price: '₹19,999',
  regularPrice: '₹29,999',
};

export const projectPlans = [
  {
    title: 'Single project',
    price: launchOffer.price,
    description: 'We prepare your plot map, publish it and show your sales team how to use it.',
    action: 'Enquire on WhatsApp',
    featured: true,
  },
];

export const enquiryUrl = whatsAppUrl(
  `Hi, I’m interested in ClearSquare’s ${launchOffer.price} plan for one project with up to 100 plots. I’d like to discuss setup and see a demo.`,
);

export const freePreviewUrl = whatsAppUrl(
  'Hi, I’d like a free interactive map preview for my project. I’ll attach my plot layout here.',
);

export const planIncludes = [
  'Layout preparation and project setup',
  'Buyer map and site directions',
  'Stable project link and printable QR code',
  'Brochures, site photos and documents',
  'Inventory and pricing controls',
  'Enquiry CRM and WhatsApp handoff',
];

export const navigation = [
  ['Live projects', '#live-projects'],
  ['Features', '#features'],
  ['How it works', '#how-it-works'],
  ['For sales teams', '#sales'],
  ['FAQ', '#faq'],
];
export const steps = [
  ['Send your layout', 'Send your plot layout and site pin on WhatsApp for a free preview.'],
  ['Review your map', 'Check the plots and site placement in a private preview.'],
  [
    'Approve and share',
    'Once you approve the map, we publish it and give you the link and QR code.',
  ],
];
export const projectFeatures = [
  {
    title: 'Show the site',
    icon: MapPin,
    items: ['Google Maps satellite view', 'Amenities and nearby places', 'Site directions'],
  },
  {
    title: 'Live plot availability',
    icon: ListFilter,
    items: ['Live availability by colour', 'Plot search and filters', 'Plot sizes and prices'],
  },
  {
    title: 'Share your plot map on WhatsApp',
    icon: FileText,
    items: [
      'Brochures, photos and documents',
      'Printable project QR',
      'Plot enquiries from the buyer map',
    ],
  },
  {
    title: 'Enquiry CRM',
    icon: Inbox,
    items: [
      'Manage plot enquiries',
      'Update follow-up status',
      'Track visits and closed enquiries',
    ],
  },
];

export const salesFeatures = [
  ['Update plot availability in bulk', 'Mark plots available, on hold or sold.'],
  ['Control the prices buyers see', 'Developers manage the prices shown on the buyer map.'],
  [
    'Manage enquiries in the CRM',
    'See which plot each buyer asked about and track their follow-up.',
  ],
];
export const questions = [
  ['What do I need to get started?', 'Send your plot layout, site location and project details.'],
  [
    'How soon will I get my buyer map?',
    'You’ll get a private preview in under 72 hours after we accept your layout and site pin. We publish once you approve it.',
  ],
  ['Do buyers need an account?', 'Anyone can open the public map from the link or QR code.'],
  [
    'Can our team update availability and prices?',
    'Yes. Sales staff update availability and developers manage published prices.',
  ],
  [
    'Will the QR code change when we update the map?',
    'The QR code and project link stay the same when you update the map.',
  ],
];
