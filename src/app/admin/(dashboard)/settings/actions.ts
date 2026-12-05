'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { audit, requirePermission } from '@/lib/auth';
import { getSettings, isProduction, saveSettings } from '@/lib/settings';
import { providerStatus } from '@/lib/payments';
import { PAYMENT_METHOD_LABELS } from '@/lib/constants';
import { evaluateSettings } from '@/lib/settings-rules';

/**
 * Operational switches.
 *
 * This is only the adapter: read the form, ask src/lib/settings-rules.ts
 * whether the change is allowed, save and record it. The rules live apart so
 * they can be tested without a request, because they are the most
 * consequential logic in the portal.
 *
 * Every change is written to the audit log with its before and after, so "who
 * turned payments on" always has an answer.
 */

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  const s = typeof v === 'string' ? v.trim() : '';
  return s === '' ? null : s;
};
const bool = (form: FormData, name: string) => form.get(name) === 'on';

export async function saveAppSettings(form: FormData) {
  const user = await requirePermission('settings.manage');
  const before = await getSettings();

  const { errors, patch, changed } = evaluateSettings(
    before,
    {
      bookingMode: String(form.get('bookingMode') ?? before.bookingMode),
      whatsappLevel: String(form.get('whatsappLevel') ?? before.whatsappLevel),
      paymentProvider: String(form.get('paymentProvider') ?? before.paymentProvider),
      paymentsEnabled: bool(form, 'paymentsEnabled'),
      enforceVerifiedContent: bool(form, 'enforceVerifiedContent'),
      analyticsEnabled: bool(form, 'analyticsEnabled'),
      paymentMethods: Object.keys(PAYMENT_METHOD_LABELS).filter(
        (m) => form.get(`method.${m}`) === 'on',
      ),
      staahPropertyId: text(form, 'staahPropertyId'),
      staahBookingUrl: text(form, 'staahBookingUrl'),
      maintenanceBanner: text(form, 'maintenanceBanner'),
      environmentLabel: text(form, 'environmentLabel'),
      acknowledgeNative: bool(form, 'acknowledgeNative'),
    },
    { production: isProduction(), providers: providerStatus() },
  );

  if (errors.length > 0) {
    redirect(`/admin/settings?error=${encodeURIComponent(errors.join(' '))}`);
  }
  if (changed.length === 0) redirect('/admin/settings?saved=none');

  const after = await saveSettings(patch, user.email);

  await audit({
    actor: user,
    action: 'settings.update',
    entity: 'settings',
    entityId: 'app',
    before: Object.fromEntries(changed.map((k) => [k, before[k]])),
    after: Object.fromEntries(changed.map((k) => [k, after[k]])),
    reason: text(form, 'reason'),
  });

  // Settings change what the public site renders, so the whole site is stale.
  revalidatePath('/', 'layout');
  redirect(`/admin/settings?saved=${changed.length}`);
}
