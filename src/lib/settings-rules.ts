import type { AppSettings } from './constants';

/**
 * The rules that decide whether a settings change is allowed.
 *
 * Kept pure and free of `server-only`, the database and FormData, for two
 * reasons: it is the most consequential logic in the portal — one of these
 * switches decides whether this site commits rooms STAAH is also selling, and
 * another decides whether a guest's card meets a sandbox — and logic that
 * important should be testable without standing up a request.
 *
 * The server action gathers the form and calls this. It is the only place the
 * refusals live, so the screen and the action cannot drift apart.
 */

export const BOOKING_MODES: AppSettings['bookingMode'][] = ['request', 'native', 'staah'];
export const WHATSAPP_LEVELS: AppSettings['whatsappLevel'][] = ['off', 'click_to_chat', 'business_platform'];

export interface SettingsInput {
  bookingMode: string;
  whatsappLevel: string;
  paymentProvider: string;
  paymentsEnabled: boolean;
  enforceVerifiedContent: boolean;
  analyticsEnabled: boolean;
  paymentMethods: string[];
  staahPropertyId: string | null;
  staahBookingUrl: string | null;
  maintenanceBanner: string | null;
  environmentLabel: string | null;
  /** Ticked to confirm channel inventory is synchronised. */
  acknowledgeNative: boolean;
}

export interface SettingsContext {
  production: boolean;
  providers: { key: string; displayName: string; configured: boolean }[];
}

export interface SettingsDecision {
  errors: string[];
  /** Only meaningful when errors is empty. */
  patch: Partial<AppSettings>;
  /** Keys that actually moved. Empty means there is nothing to save. */
  changed: (keyof AppSettings)[];
}

export function evaluateSettings(
  before: AppSettings,
  input: SettingsInput,
  ctx: SettingsContext,
): SettingsDecision {
  const errors: string[] = [];

  const bookingMode = input.bookingMode as AppSettings['bookingMode'];
  if (!BOOKING_MODES.includes(bookingMode)) {
    errors.push(`Unknown booking mode "${input.bookingMode}".`);
  }

  const whatsappLevel = input.whatsappLevel as AppSettings['whatsappLevel'];
  if (!WHATSAPP_LEVELS.includes(whatsappLevel)) {
    errors.push(`Unknown WhatsApp level "${input.whatsappLevel}".`);
  }

  const paymentProvider = input.paymentProvider as AppSettings['paymentProvider'];
  const chosen = ctx.providers.find((p) => p.key === paymentProvider);
  if (!chosen) {
    errors.push(`There is no payment adapter for "${input.paymentProvider}".`);
  }

  // Native mode means this application starts committing rooms that STAAH is
  // still selling — the oversell the brief forbids outright. So it takes a
  // deliberate acknowledgement, not a dropdown change.
  if (bookingMode === 'native' && before.bookingMode !== 'native' && !input.acknowledgeNative) {
    errors.push(
      'Native booking mode commits inventory that STAAH is also selling. Tick the oversell acknowledgement to confirm channel inventory is synchronised.',
    );
  }

  // Handing the guest to STAAH with no URL sends them nowhere.
  if (bookingMode === 'staah' && !input.staahBookingUrl) {
    errors.push('STAAH mode needs the booking engine URL.');
  }

  if (input.paymentsEnabled) {
    // An unconfigured provider does not fail at checkout — it falls back to the
    // sandbox, which would take pretend money for a real stay.
    if (chosen && !chosen.configured) {
      errors.push(
        `${chosen.displayName} has no credentials, so checkout would silently fall back to the sandbox. Add its keys before switching payments on.`,
      );
    }
    if (paymentProvider === 'sandbox' && ctx.production) {
      errors.push('The sandbox provider cannot take live payments. Select a real provider first.');
    }
    if (input.paymentMethods.length === 0) {
      errors.push('Switching payments on with no payment method leaves the guest nothing to pay with.');
    }
  }

  // The verification gate is what keeps placeholders off the live site. It may
  // be relaxed on staging to preview drafts, never in production.
  if (!input.enforceVerifiedContent && ctx.production) {
    errors.push('Unverified content cannot be unblocked in production.');
  }

  const patch: Partial<AppSettings> = {
    bookingMode,
    enforceVerifiedContent: input.enforceVerifiedContent,
    paymentsEnabled: input.paymentsEnabled,
    paymentProvider,
    paymentMethods: input.paymentMethods,
    whatsappLevel,
    analyticsEnabled: input.analyticsEnabled,
    staahPropertyId: input.staahPropertyId,
    staahBookingUrl: input.staahBookingUrl,
    maintenanceBanner: input.maintenanceBanner,
    environmentLabel: input.environmentLabel,
  };

  const changed = (Object.keys(patch) as (keyof AppSettings)[]).filter(
    (k) => JSON.stringify(patch[k]) !== JSON.stringify(before[k]),
  );

  return { errors, patch, changed };
}
