/**
 * Icon set for Speke Apartments Wampewo.
 *
 * Drawn for this property rather than pulled from a library. The legacy site's
 * amenity icons cannot be reused: every one is named `Speke-Apartments-Kitante-*`
 * and belongs to the other property.
 *
 * House rules, so the set reads as one family:
 *  - 24×24 grid, 1.5 stroke, round caps and joins, no fill
 *  - optical weight kept even: nothing heavier than the shield, nothing
 *    lighter than the wifi arcs
 *  - every shape sits inside a 20×20 safe area so icons line up on a baseline
 *  - `currentColor` throughout, so each design themes them with its own tokens
 *
 * A few marks are solid rather than stroked (`fill: true`) because they read as
 * logos, not diagrams.
 */

export const ICONS = [
  /* ── The sixteen published guest amenities ──────────────────────────── */
  {
    key: 'security', label: '24/7 Security',
    body: `<path d="M12 3.2 19 6v5.1c0 4.2-2.8 7.6-7 8.9-4.2-1.3-7-4.7-7-8.9V6l7-2.8Z"/>
           <path d="m9.2 12 2 2 3.6-3.8"/>`,
  },
  {
    key: 'kitchen', label: 'Equipped Kitchen',
    body: `<rect x="3.75" y="4.75" width="16.5" height="14.5" rx="2"/>
           <path d="M3.75 9.25h16.5"/>
           <circle cx="8.5" cy="13.5" r="1.9"/>
           <circle cx="15.5" cy="13.5" r="1.9"/>
           <path d="M7 7h2M14 7h3"/>`,
  },
  {
    key: 'fridge', label: 'Refrigerator',
    body: `<rect x="6" y="2.75" width="12" height="18.5" rx="2"/>
           <path d="M6 10h12"/>
           <path d="M9.25 6.25v2"/>
           <path d="M9.25 12.75v2.5"/>`,
  },
  {
    key: 'shower', label: 'Shower',
    body: `<path d="M12 3v2.5"/>
           <path d="M7.25 9.25h9.5L15.5 5.5h-7L7.25 9.25Z"/>
           <path d="M9.5 12.5v1.75M12 12.5v2.75M14.5 12.5v1.75"/>
           <path d="M10.75 17.5v1.75M13.25 17.5v1.75"/>`,
  },
  {
    key: 'wifi', label: 'High Speed WiFi',
    body: `<path d="M4.5 10.2a11 11 0 0 1 15 0"/>
           <path d="M7.5 13.4a6.8 6.8 0 0 1 9 0"/>
           <path d="M10.3 16.6a2.7 2.7 0 0 1 3.4 0"/>
           <circle cx="12" cy="19.4" r=".9" fill="currentColor" stroke="none"/>`,
  },
  {
    key: 'tv', label: 'Satellite TV',
    body: `<rect x="3" y="6.5" width="18" height="11.5" rx="2"/>
           <path d="M8.5 21.5h7"/>
           <path d="M12 18v3.5"/>
           <path d="M15.5 4.2a4.5 4.5 0 0 1 3.2 1.3"/>
           <path d="M15.5 2a6.8 6.8 0 0 1 5 2.1"/>`,
  },
  {
    key: 'malls', label: 'Nearby Shopping Malls',
    body: `<path d="M5.5 8h13l-1.1 12.2a1 1 0 0 1-1 .9H7.6a1 1 0 0 1-1-.9L5.5 8Z"/>
           <path d="M9 8V6a3 3 0 0 1 6 0v2"/>
           <path d="M9 11.5v1M15 11.5v1"/>`,
  },
  {
    key: 'pool', label: 'Heated Swimming Pool',
    body: `<path d="M7.5 15.5V6.8a2.1 2.1 0 0 1 4.2 0"/>
           <path d="M13.8 15.5V6.8a2.1 2.1 0 0 1 4.2 0"/>
           <path d="M7.5 10.5h4.2M13.8 10.5h4.2"/>
           <path d="M2.75 19c1.5 0 1.5 1.3 3.1 1.3S8.9 19 10.4 19s1.5 1.3 3.1 1.3S15.1 19 16.6 19s1.6 1.3 3.1 1.3"/>`,
  },
  {
    key: 'elevator', label: 'Elevator',
    body: `<rect x="4.75" y="2.75" width="14.5" height="18.5" rx="2"/>
           <path d="M12 2.75v18.5"/>
           <path d="m7.4 10.6 1.6-2 1.6 2"/>
           <path d="m13.4 13.4 1.6 2 1.6-2"/>`,
  },
  {
    key: 'parking', label: 'Ample Parking',
    body: `<rect x="3.25" y="3.25" width="17.5" height="17.5" rx="3.5"/>
           <path d="M9.9 17.2V7.8h3.3a2.75 2.75 0 0 1 0 5.5H9.9"/>`,
  },
  {
    key: 'aircon', label: 'Air Conditioning',
    body: `<rect x="3" y="4.5" width="18" height="7.5" rx="2"/>
           <path d="M6.25 8.5h11.5"/>
           <path d="M7.5 15.5c0 1.5 1.2 1.5 1.2 3"/>
           <path d="M12 15.5c0 1.5 1.2 1.5 1.2 3"/>
           <path d="M16.5 15.5c0 1.5 1.2 1.5 1.2 3"/>`,
  },
  {
    key: 'room-service', label: 'Room Service',
    body: `<path d="M3.5 17.5a8.5 8.5 0 0 1 17 0Z"/>
           <path d="M2 17.5h20"/>
           <path d="M12 9V7.4"/>
           <circle cx="12" cy="6.2" r="1.1"/>`,
  },
  {
    key: 'cctv', label: 'CCTV Camera',
    body: `<path d="m3.6 7.4 12.4-3.3 1.4 5.2L5 12.6 3.6 7.4Z"/>
           <path d="m17.4 9.3 3.1-.8"/>
           <path d="M7.6 12v2.6a3 3 0 0 0 3 3h1.6"/>
           <path d="M12.2 15.4v4.2"/>
           <path d="M9.8 19.9h4.8"/>`,
  },
  {
    key: 'power', label: 'Power Backup',
    body: `<rect x="2.75" y="7" width="15.5" height="10" rx="2"/>
           <path d="M18.25 10.5h2.5v3h-2.5"/>
           <path d="M10.9 9.2 8.6 13h2.8l-1 2.8 3.5-4.4h-2.6l.6-2.2Z"/>`,
  },
  {
    key: 'dining', label: 'Dining Area',
    body: `<path d="M7 3v6.2a2.1 2.1 0 0 0 4.2 0V3"/>
           <path d="M9.1 11.3V21"/>
           <path d="M16.6 3c1.9 2 1.9 6 0 8.1V21"/>`,
  },
  {
    key: 'balcony', label: 'Outdoor Balcony',
    body: `<path d="M9 7.2a3.1 3.1 0 0 1 6 0"/>
           <path d="M3.5 11.2h17"/>
           <path d="M4.6 11.2V20M19.4 11.2V20"/>
           <path d="M3.5 20h17"/>
           <path d="M9.3 11.2V20M14.7 11.2V20"/>`,
  },

  /* ── Facilities ─────────────────────────────────────────────────────── */
  {
    key: 'gym', label: 'Gym Club',
    body: `<path d="M3 9.5v5M21 9.5v5"/>
           <path d="M6.5 6.8v10.4M17.5 6.8v10.4"/>
           <path d="M6.5 12h11"/>`,
  },
  {
    key: 'spa', label: 'Spa and Salon',
    body: `<path d="M12 20.5c0-5.2 3.1-8.4 7.3-9.3-.9 5.2-3.1 8.4-7.3 9.3Z"/>
           <path d="M12 20.5c0-5.2-3.1-8.4-7.3-9.3.9 5.2 3.1 8.4 7.3 9.3Z"/>
           <path d="M12 20.5c-1.8-3.6-1.8-8.3 0-12.5 1.8 4.2 1.8 8.9 0 12.5Z"/>`,
  },
  {
    key: 'hammam', label: 'Turkish Hammam',
    body: `<path d="M9.2 2.5c0 2-1.5 2-1.5 3.9s1.5 1.9 1.5 3.8"/>
           <path d="M14.8 2.5c0 2-1.5 2-1.5 3.9s1.5 1.9 1.5 3.8"/>
           <path d="M3.5 13.5h17a8.5 8.5 0 0 1-8.5 8 8.5 8.5 0 0 1-8.5-8Z"/>`,
  },
  {
    key: 'restaurant', label: 'La Cabana',
    body: `<path d="M12 3.5c-4.1 0-7.5 2.4-7.5 5.4h15c0-3-3.4-5.4-7.5-5.4Z"/>
           <path d="M4.5 8.9v2.3a7.5 7.5 0 0 0 15 0V8.9"/>
           <path d="M12 18.7v2.8"/>
           <path d="M8.8 21.5h6.4"/>`,
  },


  /* ── Social ─────────────────────────────────────────────────────────── */
  {
    key: 'facebook', label: 'Facebook', fill: true,
    body: `<path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.45 2.9h-2.33V22c4.78-.76 8.45-4.92 8.45-9.94Z"/>`,
  },
  {
    key: 'instagram', label: 'Instagram',
    body: `<rect x="3" y="3" width="18" height="18" rx="5"/>
           <circle cx="12" cy="12" r="4"/>
           <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/>`,
  },
  {
    key: 'x', label: 'X', fill: true,
    body: `<path d="M17.53 3h3.2l-6.99 7.99L22 21h-6.44l-5.04-6.59L4.74 21H1.53l7.48-8.55L2 3h6.6l4.56 6.03L17.53 3Zm-1.12 16.08h1.77L7.68 4.83H5.78l10.63 14.25Z"/>`,
  },
  {
    key: 'tripadvisor', label: 'Tripadvisor',
    body: `<circle cx="7.4" cy="13" r="4.3"/>
           <circle cx="16.6" cy="13" r="4.3"/>
           <circle cx="7.4" cy="13" r="1.4" fill="currentColor" stroke="none"/>
           <circle cx="16.6" cy="13" r="1.4" fill="currentColor" stroke="none"/>
           <path d="M8.6 7.2A11.4 11.4 0 0 1 12 6.7c1.2 0 2.3.17 3.4.5"/>
           <path d="M3.1 8.7h3.4M17.5 8.7h3.4"/>`,
  },

  /* ── Journey and contact ────────────────────────────────────────────── */
  {
    key: 'bed', label: 'Bedrooms',
    body: `<path d="M3 19v-6.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2V19"/>
           <path d="M3 15.5h18"/>
           <path d="M7.5 10.5V8.2a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v2.3"/>
           <path d="M3 19v1.8M21 19v1.8"/>`,
  },
  {
    key: 'guests', label: 'Sleeps',
    body: `<circle cx="9" cy="8" r="3.1"/>
           <path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/>
           <path d="M16.2 5.2a3.1 3.1 0 0 1 0 5.9"/>
           <path d="M17.4 14.6a5.5 5.5 0 0 1 3.1 4.9"/>`,
  },
  {
    key: 'pin', label: 'Location',
    body: `<path d="M12 21.5s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/>
           <circle cx="12" cy="10.2" r="2.6"/>`,
  },
  {
    key: 'clock', label: 'Hours',
    body: `<circle cx="12" cy="12" r="8.75"/>
           <path d="M12 6.8V12l3.4 2"/>`,
  },
  {
    key: 'phone', label: 'Telephone',
    body: `<path d="M7.6 3.5h-2a2 2 0 0 0-2 2.2 16.6 16.6 0 0 0 14.7 14.7 2 2 0 0 0 2.2-2v-2a2 2 0 0 0-1.7-2l-2.2-.3a2 2 0 0 0-1.9.9l-.6.9a12.4 12.4 0 0 1-5-5l.9-.6a2 2 0 0 0 .9-1.9l-.3-2.2a2 2 0 0 0-2-1.7Z"/>`,
  },
  {
    key: 'mail', label: 'Email',
    body: `<rect x="2.75" y="5" width="18.5" height="14" rx="2"/>
           <path d="m3.5 6.75 8.5 6.25 8.5-6.25"/>`,
  },
  {
    key: 'arrow-right', label: 'Continue',
    body: `<path d="M4.5 12h15"/>
           <path d="m13.2 5.7 6.3 6.3-6.3 6.3"/>`,
  },
  {
    key: 'play', label: 'Play',
    fill: true,
    body: `<path d="M8.4 5.9a.9.9 0 0 1 1.37-.77l8.1 5.3a.9.9 0 0 1 0 1.5l-8.1 5.3a.9.9 0 0 1-1.37-.76V5.9Z"/>`,
  },
  {
    key: 'whatsapp', label: 'WhatsApp',
    fill: true,
    body: `<path d="M12.04 2.2a9.76 9.76 0 0 0-8.3 14.86L2.2 22l5.07-1.5a9.76 9.76 0 1 0 4.77-18.3Zm0 1.78a7.98 7.98 0 1 1-4.06 14.84l-.3-.18-3 .89.9-2.93-.2-.31A7.98 7.98 0 0 1 12.04 3.98Z"/>
           <path d="M9.05 7.3c-.18-.42-.37-.43-.55-.44h-.47c-.16 0-.43.06-.65.3-.23.24-.86.84-.86 2.06 0 1.21.88 2.38 1 2.55.13.16 1.7 2.73 4.2 3.72 2.08.82 2.5.66 2.95.62.45-.04 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.18-.06-.1-.22-.16-.46-.28-.24-.12-1.46-.72-1.68-.8-.23-.09-.39-.13-.55.11-.17.25-.64.8-.78.97-.14.16-.29.18-.53.06a6.72 6.72 0 0 1-1.98-1.22 7.4 7.4 0 0 1-1.36-1.7c-.15-.24-.02-.38.1-.5.11-.11.24-.28.36-.43.12-.14.16-.25.24-.41.08-.16.04-.3-.02-.42-.06-.12-.54-1.33-.76-1.83Z"/>`,
  },
];

/** Builds the inline `<symbol>` sprite the pages reference with `<use>`. */
export function spriteMarkup() {
  const symbols = ICONS.map((i) => {
    const attrs = i.fill
      ? 'fill="currentColor" stroke="none"'
      : 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
    const body = i.body.split('\n').map((l) => l.trim()).filter(Boolean).join(' ');
    return `  <symbol id="i-${i.key}" viewBox="0 0 24 24" ${attrs}>${body}</symbol>`;
  }).join('\n');

  return `<svg class="icon-sprite" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">\n${symbols}\n</svg>`;
}
