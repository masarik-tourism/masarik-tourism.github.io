import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isExplicitExternalHandoffUrl,
  isInternalAppUrl,
} from './internalNavigation';

test('isExplicitExternalHandoffUrl allows WhatsApp, tel, sms, mailto, intent, and direct downloads', () => {
  assert.equal(isExplicitExternalHandoffUrl('https://wa.me/201128440008'), true);
  assert.equal(isExplicitExternalHandoffUrl('https://api.whatsapp.com/send?phone=201128440008'), true);
  assert.equal(isExplicitExternalHandoffUrl('whatsapp://send?phone=201128440008'), true);
  assert.equal(isExplicitExternalHandoffUrl('tel:+201128440008'), true);
  assert.equal(isExplicitExternalHandoffUrl('sms:+201128440008?body=test'), true);
  assert.equal(isExplicitExternalHandoffUrl('mailto:masarik.tourism@gmail.com'), true);
  assert.equal(isExplicitExternalHandoffUrl('intent://masarik-tourism.web.app/#Intent;scheme=https;package=com.android.chrome;end'), true);
  assert.equal(isExplicitExternalHandoffUrl('https://example.com/files/Masarik-Tourism.apk'), true);
  assert.equal(isExplicitExternalHandoffUrl('https://github.com/masarik-tourism/masarik-tourism.github.io/releases/latest/download/Masarik-Tourism.apk'), true);
  assert.equal(isExplicitExternalHandoffUrl('https://example.com/receipt.pdf'), true);
  assert.equal(isExplicitExternalHandoffUrl('/privacy.html', true), true);
});

test('isExplicitExternalHandoffUrl keeps normal internal and web URLs in-app', () => {
  assert.equal(isExplicitExternalHandoffUrl('/privacy.html'), false);
  assert.equal(isExplicitExternalHandoffUrl('https://masarik-tourism.web.app/'), false);
  assert.equal(isExplicitExternalHandoffUrl('https://masarik-tourism.github.io/?tab=1'), false);
  assert.equal(isExplicitExternalHandoffUrl('https://masarik-tourism.firebaseapp.com/'), false);
});

test('isInternalAppUrl identifies internal app origins and relative paths', () => {
  assert.equal(isInternalAppUrl('/privacy.html', 'https://masarik-tourism.web.app'), true);
  assert.equal(isInternalAppUrl('./services', 'https://masarik-tourism.web.app'), true);
  assert.equal(isInternalAppUrl('https://masarik-tourism.github.io/', 'https://masarik-tourism.web.app'), true);
  assert.equal(isInternalAppUrl('https://masarik-tourism.web.app/contact', 'https://masarik-tourism.github.io'), true);
  assert.equal(isInternalAppUrl('https://masarik-tourism.firebaseapp.com/__/auth/handler', 'https://masarik-tourism.web.app'), true);
  assert.equal(isInternalAppUrl('https://facebook.com/masarik.tourism', 'https://masarik-tourism.web.app'), false);
});
