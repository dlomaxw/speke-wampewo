import {
  amenities, departments, distances, faqs, galleryImages, guides,
  offers, roomTypes, testimonials,
} from '@/db/schema';
import type { Permission } from './rbac';

/**
 * What staff can manage, and how each thing is edited.
 *
 * Declared once here rather than written as a screen per table, so adding a
 * field means adding a line, and every collection gets the same list, form,
 * validation, permission check and audit entry for free.
 *
 * The brief's requirement is that the property team can run the site without
 * editing code. This is the file that has to stay true to that.
 */

export type FieldType =
  | 'text' | 'textarea' | 'richtext' | 'number' | 'money'
  | 'boolean' | 'date' | 'image' | 'select' | 'slug';

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  /** Shown in the list view as a column. */
  column?: boolean;
}

export interface Collection {
  key: string;
  label: string;
  singular: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any;
  /** Prefix for ids this collection generates. */
  idPrefix: string;
  view: Permission;
  edit: Permission;
  /** Deleting content is rarer and more dangerous than editing it. */
  canDelete: boolean;
  orderBy: string;
  fields: Field[];
}

const VERIFICATION: Field = {
  name: 'verification',
  label: 'Verification',
  type: 'select',
  help: 'Only “verified” content appears on the live site.',
  options: [
    { value: 'verified', label: 'Verified — safe to publish' },
    { value: 'unverified', label: 'Unverified — awaiting confirmation' },
    { value: 'missing', label: 'Missing — information not supplied' },
  ],
};

const PUBLISHED: Field = {
  name: 'published', label: 'Published', type: 'boolean', column: true,
};

export const COLLECTIONS: Collection[] = [
  {
    key: 'offers',
    label: 'Offers & promotions',
    singular: 'offer',
    description:
      'Seasonal promotions. These are dated: take one down when it expires rather than leaving it up.',
    table: offers,
    idPrefix: 'promo',
    view: 'offers.view',
    edit: 'offers.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, column: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true, help: 'Used in the web address. Letters, numbers and hyphens.' },
      {
        name: 'category', label: 'Category', type: 'select', column: true,
        options: [
          { value: 'accommodation', label: 'Accommodation' },
          { value: 'dining', label: 'La Cabana' },
          { value: 'spa', label: 'Spa & Salon' },
          { value: 'health-club', label: 'Health Club' },
          { value: 'events', label: 'Celebrations' },
        ],
      },
      { name: 'image', label: 'Artwork', type: 'image', help: 'The offer artwork. It carries the dates and prices, so replace it whenever the offer changes.' },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'validFrom', label: 'Valid from', type: 'date', column: true },
      { name: 'validTo', label: 'Valid to', type: 'date', column: true, help: 'An offer with no end date becomes a complaint the day it is withdrawn.' },
      { name: 'terms', label: 'Terms', type: 'textarea' },
      {
        name: 'departmentKey', label: 'Booked through', type: 'select',
        options: [
          { value: 'reservations', label: 'Reservations' },
          { value: 'dining', label: 'La Cabana' },
          { value: 'spa', label: 'Calabash Spa' },
          { value: 'gym', label: 'Health Club' },
        ],
      },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
  {
    key: 'apartments',
    label: 'Apartments',
    singular: 'apartment',
    description: 'The accommodation categories, their descriptions and their indicative rates.',
    table: roomTypes,
    idPrefix: 'rt',
    view: 'rooms.view',
    edit: 'rooms.edit',
    canDelete: false,
    orderBy: 'sortOrder',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, column: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true },
      { name: 'shortDescription', label: 'Short description', type: 'textarea' },
      { name: 'description', label: 'Description', type: 'richtext' },
      { name: 'heroImage', label: 'Main photograph', type: 'image' },
      { name: 'bedrooms', label: 'Bedrooms', type: 'number', column: true },
      { name: 'maxOccupancy', label: 'Sleeps', type: 'number', column: true },
      { name: 'maxAdults', label: 'Maximum adults', type: 'number' },
      { name: 'maxChildren', label: 'Maximum children', type: 'number' },
      { name: 'sizeSqm', label: 'Size (m²)', type: 'number', help: 'Leave blank until measured. A guessed figure is worse than none.' },
      { name: 'bedConfiguration', label: 'Bed configuration', type: 'text' },
      { name: 'kitchenDetails', label: 'Kitchen', type: 'textarea' },
      { name: 'rackPriceMinor', label: 'Standard rate', type: 'money', column: true, help: 'In cents. 25000 means USD 250.' },
      { name: 'fromPriceMinor', label: 'From rate', type: 'money', column: true, help: 'In cents. The engine remains the authority at booking.' },
      { name: 'totalUnits', label: 'Units', type: 'number' },
      { name: 'virtualTourUrl', label: 'Virtual tour URL', type: 'text' },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
  {
    key: 'departments',
    label: 'Departments & contacts',
    singular: 'department',
    description:
      'Who answers which line. A reservations button must never reach the spa, so these decide every phone, email and WhatsApp action on the site.',
    table: departments,
    idPrefix: 'dept',
    view: 'content.view',
    edit: 'settings.manage',
    canDelete: false,
    orderBy: 'sortOrder',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, column: true },
      { name: 'key', label: 'Key', type: 'slug', required: true, help: 'Used in code. Do not change on an existing department.' },
      { name: 'description', label: 'What they handle', type: 'textarea' },
      { name: 'phone', label: 'Phone (display)', type: 'text', column: true },
      { name: 'phoneE164', label: 'Phone (digits only)', type: 'text', help: 'For tel: and WhatsApp links. Example: +256702711009' },
      { name: 'email', label: 'Email', type: 'text', column: true },
      { name: 'whatsappE164', label: 'WhatsApp number', type: 'text' },
      { name: 'whatsappEnabled', label: 'WhatsApp enabled', type: 'boolean' },
      { name: 'hours', label: 'Hours', type: 'text' },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      VERIFICATION,
    ],
  },
  {
    key: 'faqs',
    label: 'FAQs',
    singular: 'FAQ',
    description: 'Questions guests ask. Leave an answer blank rather than guessing it.',
    table: faqs,
    idPrefix: 'faq',
    view: 'content.view',
    edit: 'content.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'question', label: 'Question', type: 'text', required: true, column: true },
      { name: 'answer', label: 'Answer', type: 'textarea' },
      {
        name: 'category', label: 'Category', type: 'select', column: true,
        options: [
          { value: 'general', label: 'General' },
          { value: 'location', label: 'Location' },
          { value: 'apartments', label: 'Apartments' },
          { value: 'facilities', label: 'Facilities' },
          { value: 'booking', label: 'Booking' },
          { value: 'payment', label: 'Payment' },
          { value: 'policies', label: 'Policies' },
          { value: 'accessibility', label: 'Accessibility' },
          { value: 'services', label: 'Services' },
        ],
      },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
  {
    key: 'amenities',
    label: 'Amenities',
    singular: 'amenity',
    description: 'What every apartment and the building provide.',
    table: amenities,
    idPrefix: 'amen',
    view: 'content.view',
    edit: 'content.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, column: true },
      { name: 'key', label: 'Key', type: 'slug', required: true },
      {
        name: 'category', label: 'Category', type: 'select', column: true,
        options: [
          { value: 'in-apartment', label: 'In the apartment' },
          { value: 'building', label: 'Building' },
          { value: 'service', label: 'Service' },
          { value: 'location', label: 'Location' },
        ],
      },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      VERIFICATION,
    ],
  },
  {
    key: 'distances',
    label: 'Getting here',
    singular: 'distance',
    description: 'Distances to landmarks, as shown in the Nearby section.',
    table: distances,
    idPrefix: 'dist',
    view: 'content.view',
    edit: 'content.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'label', label: 'Place', type: 'text', required: true, column: true },
      { name: 'detail', label: 'Detail', type: 'textarea', required: true },
      { name: 'minutes', label: 'Minutes', type: 'number', column: true },
      { name: 'kilometres', label: 'Kilometres', type: 'number', column: true },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      VERIFICATION,
    ],
  },
  {
    key: 'guides',
    label: 'Kampala guides',
    singular: 'guide',
    description: 'Local editorial for guests.',
    table: guides,
    idPrefix: 'guide',
    view: 'content.view',
    edit: 'content.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, column: true },
      { name: 'slug', label: 'Slug', type: 'slug', required: true },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'body', label: 'Body', type: 'richtext' },
      { name: 'image', label: 'Image', type: 'image' },
      { name: 'category', label: 'Category', type: 'text', column: true },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
  {
    key: 'gallery',
    label: 'Gallery',
    singular: 'image',
    description: 'Photographs shown in the gallery.',
    table: galleryImages,
    idPrefix: 'gal',
    view: 'media.view',
    edit: 'media.upload',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'url', label: 'Image', type: 'image', required: true },
      { name: 'alt', label: 'Alt text', type: 'text', required: true, column: true, help: 'Describe what is in the photograph for someone who cannot see it.' },
      { name: 'caption', label: 'Caption', type: 'text' },
      { name: 'category', label: 'Category', type: 'text', column: true },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
  {
    key: 'testimonials',
    label: 'Testimonials',
    singular: 'testimonial',
    description:
      'Attributable reviews only. Every one needs a named guest and a link to where it was published — there is no way to add an unsourced quote here, by design.',
    table: testimonials,
    idPrefix: 'test',
    view: 'content.view',
    edit: 'content.edit',
    canDelete: true,
    orderBy: 'sortOrder',
    fields: [
      { name: 'guestName', label: 'Guest name', type: 'text', required: true, column: true },
      { name: 'quote', label: 'Quote', type: 'textarea', required: true },
      { name: 'sourcePlatform', label: 'Published on', type: 'text', required: true, column: true, help: 'Tripadvisor, Google, Booking.com…' },
      { name: 'sourceUrl', label: 'Link to the review', type: 'text', required: true, help: 'Required. A testimonial nobody can check is not a testimonial.' },
      { name: 'rating', label: 'Rating', type: 'number' },
      { name: 'stayDate', label: 'Stay date', type: 'date' },
      { name: 'sortOrder', label: 'Order', type: 'number' },
      PUBLISHED,
      VERIFICATION,
    ],
  },
];

export const getCollection = (key: string) => COLLECTIONS.find((c) => c.key === key) ?? null;
