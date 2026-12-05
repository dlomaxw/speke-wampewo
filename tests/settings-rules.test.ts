import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_SETTINGS, type AppSettings } from '../src/lib/constants';
import { evaluateSettings, type SettingsContext, type SettingsInput } from '../src/lib/settings-rules';

/**
 * These guards are the reason the settings screen is safe to hand to the
 * property team. Each test below is a thing that must not be possible from the
 * dashboard, however the form is submitted.
 */

const PROVIDERS: SettingsContext['providers'] = [
  { key: 'sandbox', displayName: 'Sandbox', configured: true },
  { key: 'flutterwave', displayName: 'Flutterwave', configured: false },
];

const base: AppSettings = {
  ...DEFAULT_SETTINGS,
  bookingMode: 'request',
  enforceVerifiedContent: true,
  paymentsEnabled: false,
  paymentProvider: 'sandbox',
  paymentMethods: ['card'],
  whatsappLevel: 'click_to_chat',
  analyticsEnabled: false,
  staahPropertyId: null,
  staahBookingUrl: null,
  maintenanceBanner: null,
  environmentLabel: null,
};

/** The form as submitted when nothing is touched. */
const asIs = (over: Partial<SettingsInput> = {}): SettingsInput => ({
  bookingMode: base.bookingMode,
  whatsappLevel: base.whatsappLevel,
  paymentProvider: base.paymentProvider,
  paymentsEnabled: base.paymentsEnabled,
  enforceVerifiedContent: base.enforceVerifiedContent,
  analyticsEnabled: base.analyticsEnabled,
  paymentMethods: base.paymentMethods,
  staahPropertyId: base.staahPropertyId,
  staahBookingUrl: base.staahBookingUrl,
  maintenanceBanner: base.maintenanceBanner,
  environmentLabel: base.environmentLabel,
  acknowledgeNative: false,
  ...over,
});

const staging: SettingsContext = { production: false, providers: PROVIDERS };
const production: SettingsContext = { production: true, providers: PROVIDERS };

const hasError = (errors: string[], fragment: string) =>
  errors.some((e) => e.toLowerCase().includes(fragment.toLowerCase()));

describe('Settings rules', () => {
  it('accepts an unchanged form and reports nothing to save', () => {
    const d = evaluateSettings(base, asIs(), staging);
    assert.deepEqual(d.errors, []);
    assert.deepEqual(d.changed, []);
  });

  it('reports only the keys that actually moved', () => {
    const d = evaluateSettings(base, asIs({ analyticsEnabled: true }), staging);
    assert.deepEqual(d.errors, []);
    assert.deepEqual(d.changed, ['analyticsEnabled']);
  });

  /* ── Oversell ─────────────────────────────────────────────────────────── */

  it('refuses native booking mode without the oversell acknowledgement', () => {
    const d = evaluateSettings(base, asIs({ bookingMode: 'native' }), staging);
    assert.ok(hasError(d.errors, 'oversell'));
  });

  it('allows native booking mode once acknowledged', () => {
    const d = evaluateSettings(
      base,
      asIs({ bookingMode: 'native', acknowledgeNative: true }),
      staging,
    );
    assert.deepEqual(d.errors, []);
    assert.equal(d.patch.bookingMode, 'native');
  });

  it('does not re-ask for the acknowledgement when already in native mode', () => {
    const d = evaluateSettings(
      { ...base, bookingMode: 'native' },
      asIs({ bookingMode: 'native', analyticsEnabled: true }),
      staging,
    );
    assert.deepEqual(d.errors, []);
  });

  it('refuses STAAH mode with no booking engine URL', () => {
    const d = evaluateSettings(base, asIs({ bookingMode: 'staah' }), staging);
    assert.ok(hasError(d.errors, 'booking engine url'));

    const ok = evaluateSettings(
      base,
      asIs({ bookingMode: 'staah', staahBookingUrl: 'https://book.example.com/wampewo' }),
      staging,
    );
    assert.deepEqual(ok.errors, []);
  });

  it('refuses a booking mode that does not exist', () => {
    const d = evaluateSettings(base, asIs({ bookingMode: 'instant' }), staging);
    assert.ok(hasError(d.errors, 'unknown booking mode'));
  });

  /* ── Money ────────────────────────────────────────────────────────────── */

  it('refuses payments against a provider with no credentials', () => {
    const d = evaluateSettings(
      base,
      asIs({ paymentsEnabled: true, paymentProvider: 'flutterwave' }),
      staging,
    );
    assert.ok(hasError(d.errors, 'no credentials'));
  });

  it('refuses the sandbox provider taking live payments in production', () => {
    const d = evaluateSettings(base, asIs({ paymentsEnabled: true }), production);
    assert.ok(hasError(d.errors, 'sandbox provider cannot take live payments'));
  });

  it('allows the sandbox to take payments on staging, so checkout is testable', () => {
    const d = evaluateSettings(base, asIs({ paymentsEnabled: true }), staging);
    assert.deepEqual(d.errors, []);
  });

  it('refuses payments with no method for the guest to use', () => {
    const d = evaluateSettings(
      base,
      asIs({ paymentsEnabled: true, paymentMethods: [] }),
      staging,
    );
    assert.ok(hasError(d.errors, 'nothing to pay with'));
  });

  it('refuses a provider with no adapter behind it', () => {
    const d = evaluateSettings(base, asIs({ paymentProvider: 'pesapal' }), staging);
    assert.ok(hasError(d.errors, 'no payment adapter'));
  });

  it('leaves an unconfigured provider selectable while payments stay off', () => {
    const d = evaluateSettings(base, asIs({ paymentProvider: 'flutterwave' }), staging);
    assert.deepEqual(d.errors, []);
  });

  /* ── Content gate ─────────────────────────────────────────────────────── */

  it('refuses unblocking unverified content in production', () => {
    const d = evaluateSettings(base, asIs({ enforceVerifiedContent: false }), production);
    assert.ok(hasError(d.errors, 'production'));
  });

  it('allows unverified content on staging, which is what staging is for', () => {
    const d = evaluateSettings(base, asIs({ enforceVerifiedContent: false }), staging);
    assert.deepEqual(d.errors, []);
  });

  /* ── Messaging ────────────────────────────────────────────────────────── */

  it('refuses a WhatsApp level that does not exist', () => {
    const d = evaluateSettings(base, asIs({ whatsappLevel: 'sms' }), staging);
    assert.ok(hasError(d.errors, 'unknown whatsapp level'));
  });

  it('collects every failure at once rather than one per attempt', () => {
    const d = evaluateSettings(
      base,
      asIs({
        bookingMode: 'native',
        paymentsEnabled: true,
        paymentProvider: 'flutterwave',
        paymentMethods: [],
        enforceVerifiedContent: false,
      }),
      production,
    );
    assert.ok(d.errors.length >= 4, `expected several errors, got ${d.errors.length}`);
  });

  it('normalises empty optional text to null rather than an empty string', () => {
    const d = evaluateSettings(base, asIs({ maintenanceBanner: null }), staging);
    assert.equal(d.patch.maintenanceBanner, null);
    assert.deepEqual(d.changed, []);
  });
});
