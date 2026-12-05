import { getSettings } from '@/lib/settings';

/**
 * The two banners the property team controls from Settings.
 *
 * These exist because the settings screen offers both switches, and a switch
 * that renders nothing is worse than no switch at all — someone puts up a
 * maintenance notice, sees it saved, and believes guests were told.
 *
 * `getSettings()` falls back to defaults rather than throwing, so a database
 * that is briefly unreachable costs the banners, not the page.
 *
 * This deliberately does NOT force dynamic rendering. /contact and the
 * /facilities pages stay prerendered; saving settings calls
 * revalidatePath('/', 'layout'), which marks them stale so they regenerate on
 * the next request. Making five marketing pages dynamic for a banner that
 * changes twice a year would be the wrong trade.
 */
export default async function SiteNotices() {
  const { maintenanceBanner, environmentLabel } = await getSettings();
  if (!maintenanceBanner && !environmentLabel) return null;

  return (
    <div className="relative z-50">
      {environmentLabel && (
        <p className="bg-brand-espresso px-4 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-on-scrim">
          {environmentLabel} — not the live site. Nothing booked here is a real reservation.
        </p>
      )}
      {maintenanceBanner && (
        <p
          role="status"
          className="bg-brand-gold-tint px-4 py-2.5 text-center text-[13px] leading-relaxed text-ink-primary"
        >
          {maintenanceBanner}
        </p>
      )}
    </div>
  );
}
