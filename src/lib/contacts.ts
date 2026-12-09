/**
 * Department contacts — the one place these numbers are written.
 *
 * The brief is explicit that a reservations button must never reach the spa.
 * Before this file existed the same numbers were typed into eleven files, and
 * they were wrong: the site routed dining enquiries to the reservations line
 * and showed a spa number the spa does not use.
 *
 * Server components should prefer the `departments` table through
 * `getDepartments()` in site-data.ts, which staff can edit. Client components
 * cannot read the database, so they import these. Keep the two in step: the
 * seed writes exactly these values.
 *
 * PROVENANCE — corrected 5 December 2026 from the property's own current
 * marketing artwork, which is more recent than its website:
 *
 *   Reservations  "For Inquiries & Bookings +256 702 711 009 |
 *                  +256 752 711 704"        — festive accommodation sheet
 *   La Cabana     "For Reservations. Call +256 702 711 152"
 *                                            — Christmas Eve sheet
 *   Calabash      +256 702 711 056          — supplied by the property,
 *                                            9 December 2026, replacing the
 *                                            0702 711 087 on its festive
 *                                            artwork. The 0702 711 286 second
 *                                            line from that artwork is kept
 *                                            as the alternate.
 *   Health Club   +256 702 711 056          — supplied by the property,
 *                                            9 December 2026. Calabash and the
 *                                            health club share this desk.
 *
 * The property's website still publishes +256 200 555 000 without saying which
 * desk answers it. That one is not used here.
 */

export interface Contact {
  /** Display form, as the property writes it. */
  phone: string;
  /** Digits only, for tel: and wa.me. */
  e164: string;
  /** Second line where the property publishes one. */
  alternate?: string;
  email?: string;
  label: string;
}

export const CONTACTS = {
  reservations: {
    label: 'Reservations',
    phone: '+256 702 711 009',
    e164: '256702711009',
    alternate: '+256 752 711 704',
    email: 'reservations@spekeapartments.com',
  },
  frontOffice: {
    label: 'Front office',
    phone: '+256 752 711 704',
    e164: '256752711704',
  },
  dining: {
    label: 'La Cabana',
    phone: '+256 702 711 152',
    e164: '256702711152',
  },
  healthClub: {
    label: 'Health Club and Gym',
    phone: '+256 702 711 056',
    e164: '256702711056',
  },
  spa: {
    label: 'Calabash Spa and Salon',
    phone: '+256 702 711 056',
    e164: '256702711056',
    alternate: '+256 702 711 286',
    email: 'calabash@spekeapartments.com',
  },
} as const satisfies Record<string, Contact>;

export type ContactKey = keyof typeof CONTACTS;

/** tel: link for a department. */
export const telHref = (key: ContactKey) => `tel:+${CONTACTS[key].e164}`;

/**
 * Click-to-chat link. This opens the guest's own WhatsApp; nothing reaches
 * our server, so nothing is recorded in the CRM and the UI must not say it is.
 */
export function whatsappHref(key: ContactKey, message: string) {
  return `https://wa.me/${CONTACTS[key].e164}?text=${encodeURIComponent(message)}`;
}

/** Prefilled messages, each naming the desk it reaches. */
export const CHAT = {
  general: 'Hello Speke Apartments Wampewo, I would like some help please.',
  availability: 'Hello Speke Apartments Wampewo, I would like to check availability.',
  dining: 'Hello La Cabana at Speke Apartments Wampewo, I would like to make a restaurant enquiry.',
  spa: 'Hello Calabash Spa and Salon, I would like to enquire about an appointment.',
  healthClub: 'Hello Health Club at Speke Apartments Wampewo, I would like to enquire about a pass or membership.',
  room: (name: string) =>
    `Hello Speke Apartments Wampewo, I am interested in the ${name}. Could you help me with availability and rates?`,
} as const;
