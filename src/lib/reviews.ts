/**
 * Published review scores, as Tripadvisor showed them on 9 December 2026.
 *
 * Kept as data rather than typed into the page so the property can correct
 * them. They go stale: a score is a snapshot, which is why the section says
 * when it was read and links to the live listing.
 */
export const REVIEW_SOURCES = [
  {
    key: 'apartments',
    name: 'Speke Apartments Wampewo',
    rating: 4.7,
    reviewCount: 141,
    url: 'https://www.tripadvisor.com/Hotel_Review-g293841-d12204340-Reviews-Speke_Apartments_Wampewo-Kampala_Central_Region.html',
  },
  {
    key: 'la-cabana',
    name: 'La Cabana Restaurant',
    rating: 4.8,
    reviewCount: 408,
    url: 'https://www.tripadvisor.com/Restaurant_Review-g293841-d12861832-Reviews-La_Cabana_Restaurant-Kampala_Central_Region.html',
  },
] as const;

