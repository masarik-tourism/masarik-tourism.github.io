import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FEATURE_VISIBILITY,
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  DEFAULT_PROMO_OFFERS,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  formatPhoneToDialHref,
  formatPhoneToWhatsAppDigits,
  mergeFeatureVisibility,
  sanitizeHexColor,
  sanitizePromoOffers,
  sanitizeRetentionDays,
} from './siteConfigHelpers';

test('Super Admin profile constants match bound credentials', () => {
  assert.equal(SUPER_ADMIN_DISPLAY_NAME, 'المدير العام محمد يوسف');
  assert.equal(SUPER_ADMIN_PRIMARY_PHONE, '01125002428');
  assert.equal(DEFAULT_PERSONAL_MANAGER_EMAIL, 'angel.science0@gmail.com');
});

test('mergeFeatureVisibility preserves explicitly disabled flags across merges', () => {
  const merged = mergeFeatureVisibility({
    showOffersSection: false,
    showFaqSection: false,
    showLiveChatWidget: false,
  });
  assert.equal(merged.showOffersSection, false);
  assert.equal(merged.showFaqSection, false);
  assert.equal(merged.showLiveChatWidget, false);
  assert.equal(merged.showStepsSection, DEFAULT_FEATURE_VISIBILITY.showStepsSection);
});

test('mergeFeatureVisibility falls back cleanly on invalid input', () => {
  const merged = mergeFeatureVisibility(null);
  assert.deepEqual(merged, DEFAULT_FEATURE_VISIBILITY);
});

test('sanitizePromoOffers keeps explicit empty array and sorts valid entries by sortOrder', () => {
  assert.deepEqual(sanitizePromoOffers([], DEFAULT_PROMO_OFFERS), []);

  const normalized = sanitizePromoOffers([
    { id: 'b', titleAr: 'عرض ثاني', sortOrder: 2, accentTheme: 'emerald', active: false },
    { id: 'a', titleAr: 'عرض أول', sortOrder: 1, accentTheme: 'invalid_theme' },
    { id: 'empty', titleAr: '' },
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'a');
  assert.equal(normalized[0].accentTheme, 'gold');
  assert.equal(normalized[0].active, true);
  assert.equal(normalized[1].id, 'b');
  assert.equal(normalized[1].active, false);
});

test('sanitizeHexColor validates 6-digit hex codes and falls back otherwise', () => {
  assert.equal(sanitizeHexColor('#1A2B3C', '#0F2438'), '#1A2B3C');
  assert.equal(sanitizeHexColor('invalid', '#0F2438'), '#0F2438');
  assert.equal(sanitizeHexColor('#FFF', '#C6A052'), '#C6A052');
});

test('sanitizeRetentionDays allows 30, 60, 90 and defaults to 60', () => {
  assert.equal(sanitizeRetentionDays(30), 30);
  assert.equal(sanitizeRetentionDays(90), 90);
  assert.equal(sanitizeRetentionDays(45), 60);
});

test('phone formatters convert Egyptian mobile format accurately', () => {
  assert.equal(formatPhoneToWhatsAppDigits('01128440008'), '201128440008');
  assert.equal(formatPhoneToDialHref('01128440008'), '+201128440008');
});
