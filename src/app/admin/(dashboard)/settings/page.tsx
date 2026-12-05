import { notFound } from 'next/navigation';

import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { getSettings, isProduction } from '@/lib/settings';
import { providerStatus } from '@/lib/payments';
import { PAYMENT_METHOD_LABELS } from '@/lib/constants';
import { saveAppSettings } from './actions';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ saved?: string; error?: string }>;
}

const BOOKING_MODES = [
  {
    value: 'request',
    label: 'Request availability',
    hint: 'No inventory is committed and nothing auto-confirms. Guests send a dated request and reservations replies. Safe while STAAH and the OTAs sell the same rooms.',
  },
  {
    value: 'native',
    label: 'Book and confirm here',
    hint: 'This site owns inventory, rates and confirmation. Only safe once channel inventory is synchronised — otherwise the same room sells twice.',
  },
  {
    value: 'staah',
    label: 'Hand over to STAAH',
    hint: 'The guest is passed to the STAAH booking engine, which stays the single source of availability.',
  },
] as const;

const WHATSAPP_LEVELS = [
  { value: 'off', label: 'Off', hint: 'No WhatsApp buttons anywhere on the site.' },
  { value: 'click_to_chat', label: 'Click to chat', hint: 'Buttons open WhatsApp with a prefilled message. No API account needed.' },
  { value: 'business_platform', label: 'Business Platform', hint: 'Template messages sent from the portal. Needs an approved WhatsApp Business account.' },
] as const;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-semibold text-ink-primary">{label}</span>
      {hint && <span className="mt-0.5 block text-[11px] text-ink-muted leading-relaxed">{hint}</span>}
      <div className="mt-2">{children}</div>
    </label>
  );
}

const INPUT =
  'w-full rounded-md border border-control bg-surface-page px-3 py-2 text-sm text-ink-primary focus:border-brand-antique focus:outline-none';

function Group({ title, blurb, children }: { title: string; blurb: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-hairline bg-surface-raised p-5">
      <h2 className="font-serif text-lg text-ink-primary">{title}</h2>
      <p className="mt-1 text-xs text-ink-secondary leading-relaxed max-w-2xl">{blurb}</p>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

/**
 * Operational switches.
 *
 * Everything here changes what the public site does, so it is deliberately not
 * part of Content: a marketing editor can rewrite a page, but only a system
 * administrator can decide whether this site takes money. The refusals live in
 * actions.ts; this screen explains them before anyone trips one.
 */
export default async function SettingsPage({ searchParams }: Props) {
  const user = await requireUser();
  if (!can(user.role, 'settings.manage')) notFound();

  const { saved, error } = await searchParams;
  const s = await getSettings();
  const providers = providerStatus();
  const production = isProduction();

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-2xl text-ink-primary">Settings</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        How this site behaves for guests. Changes take effect immediately and are recorded in the{' '}
        <a href="/admin/audit" className="text-brand-bronze-ink underline">audit trail</a>.
      </p>

      <p className="mt-4 inline-flex items-center gap-2 rounded-pill border border-hairline px-3 py-1.5 text-[11px] font-semibold text-ink-secondary">
        <span className={`inline-block w-1.5 h-1.5 rounded-pill ${production ? 'bg-red-600' : 'bg-amber-500'}`} />
        {production ? 'Production — real guests' : 'Staging'}
      </p>

      {error && (
        <p className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-900 leading-relaxed">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
          {saved === 'none' ? 'Nothing had changed, so nothing was saved.' : `Saved. ${saved} setting${saved === '1' ? '' : 's'} changed.`}
        </p>
      )}

      <form action={saveAppSettings} className="mt-6 space-y-5">
        <Group
          title="Booking"
          blurb="How a guest reserves. This is the setting that decides whether the site can oversell."
        >
          <fieldset>
            <legend className="text-[13px] font-semibold text-ink-primary">Booking mode</legend>
            <div className="mt-3 space-y-3">
              {BOOKING_MODES.map((m) => (
                <label key={m.value} className="flex gap-3 items-start">
                  <input
                    type="radio"
                    name="bookingMode"
                    value={m.value}
                    defaultChecked={s.bookingMode === m.value}
                    className="mt-1 accent-brand-bronze-ink"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-ink-primary">{m.label}</span>
                    <span className="block text-[11px] text-ink-muted leading-relaxed">{m.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex gap-3 items-start rounded-md border border-amber-200 bg-amber-50 p-3">
            <input type="checkbox" name="acknowledgeNative" className="mt-0.5 accent-brand-bronze-ink" />
            <span className="text-[11px] text-amber-900 leading-relaxed">
              <strong className="font-semibold">Oversell acknowledgement.</strong> Required only when
              switching to &ldquo;Book and confirm here&rdquo;. Tick it to confirm that channel
              inventory is synchronised, so this site and STAAH cannot sell the same room twice.
            </span>
          </label>

          <Field label="STAAH property ID" hint="Used to build the booking engine link.">
            <input name="staahPropertyId" defaultValue={s.staahPropertyId ?? ''} className={INPUT} />
          </Field>

          <Field label="STAAH booking URL" hint="Required for STAAH mode.">
            <input
              name="staahBookingUrl"
              type="url"
              inputMode="url"
              placeholder="https://..."
              defaultValue={s.staahBookingUrl ?? ''}
              className={INPUT}
            />
          </Field>
        </Group>

        <Group
          title="Payments"
          blurb="Nothing is charged while this is off. A provider with no credentials cannot be switched on — checkout would quietly fall back to the sandbox and take fake money for real stays."
        >
          <label className="flex gap-3 items-center">
            <input
              type="checkbox"
              name="paymentsEnabled"
              defaultChecked={s.paymentsEnabled}
              className="accent-brand-bronze-ink"
            />
            <span className="text-[13px] font-semibold text-ink-primary">Take payments on the site</span>
          </label>

          <fieldset>
            <legend className="text-[13px] font-semibold text-ink-primary">Provider</legend>
            <div className="mt-3 space-y-2">
              {providers.map((p) => (
                <label key={p.key} className="flex gap-3 items-center">
                  <input
                    type="radio"
                    name="paymentProvider"
                    value={p.key}
                    defaultChecked={s.paymentProvider === p.key}
                    className="accent-brand-bronze-ink"
                  />
                  <span className="text-[13px] text-ink-primary">{p.displayName}</span>
                  <span
                    className={`rounded-pill border px-2 py-0.5 text-[10px] font-semibold ${
                      p.configured
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {p.configured ? 'Credentials present' : 'No credentials'}
                  </span>
                </label>
              ))}
            </div>
            {s.paymentProvider === 'pesapal' && (
              <p className="mt-3 text-[11px] text-amber-900">
                Settings currently name <code>pesapal</code>, but there is no adapter for it. Saving
                will move this to a provider that exists.
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-[13px] font-semibold text-ink-primary">Methods offered</legend>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => (
                <label key={key} className="flex gap-2.5 items-center">
                  <input
                    type="checkbox"
                    name={`method.${key}`}
                    defaultChecked={s.paymentMethods.includes(key)}
                    className="accent-brand-bronze-ink"
                  />
                  <span className="text-[13px] text-ink-secondary">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </Group>

        <Group title="WhatsApp" blurb="Each button still routes to the department that owns it — reservations, La Cabana or Calabash. This only sets how the buttons work.">
          <fieldset>
            <legend className="sr-only">WhatsApp level</legend>
            <div className="space-y-3">
              {WHATSAPP_LEVELS.map((w) => (
                <label key={w.value} className="flex gap-3 items-start">
                  <input
                    type="radio"
                    name="whatsappLevel"
                    value={w.value}
                    defaultChecked={s.whatsappLevel === w.value}
                    className="mt-1 accent-brand-bronze-ink"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-ink-primary">{w.label}</span>
                    <span className="block text-[11px] text-ink-muted leading-relaxed">{w.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </Group>

        <Group title="Site" blurb="Content gating, analytics and the banners guests see.">
          <label className="flex gap-3 items-start">
            <input
              type="checkbox"
              name="enforceVerifiedContent"
              defaultChecked={s.enforceVerifiedContent}
              className="mt-1 accent-brand-bronze-ink"
            />
            <span>
              <span className="block text-[13px] font-semibold text-ink-primary">
                Block unverified content
              </span>
              <span className="block text-[11px] text-ink-muted leading-relaxed">
                Hides anything the property has not confirmed, so no placeholder reaches a guest.
                {production && ' Cannot be switched off in production.'}
              </span>
            </span>
          </label>

          <label className="flex gap-3 items-center">
            <input
              type="checkbox"
              name="analyticsEnabled"
              defaultChecked={s.analyticsEnabled}
              className="accent-brand-bronze-ink"
            />
            <span className="text-[13px] font-semibold text-ink-primary">
              Analytics (after consent)
            </span>
          </label>

          <Field
            label="Maintenance banner"
            hint="Shown across the top of every public page. Leave empty for none."
          >
            <input name="maintenanceBanner" defaultValue={s.maintenanceBanner ?? ''} className={INPUT} />
          </Field>

          <Field
            label="Environment label"
            hint="Marks a non-live copy so nobody mistakes it for the real site. Leave empty on production."
          >
            <input name="environmentLabel" defaultValue={s.environmentLabel ?? ''} className={INPUT} />
          </Field>
        </Group>

        <Group title="Why" blurb="Recorded against this change in the audit trail.">
          <Field label="Reason (optional)">
            <input name="reason" placeholder="e.g. Flutterwave live keys added" className={INPUT} />
          </Field>
        </Group>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md bg-brand-bronze-ink px-5 py-2.5 text-sm font-semibold text-ink-on-scrim hover:bg-brand-bronze-deep transition-colors"
          >
            Save settings
          </button>
          <span className="text-[11px] text-ink-muted">Takes effect for the next guest who loads the site.</span>
        </div>
      </form>
    </div>
  );
}
