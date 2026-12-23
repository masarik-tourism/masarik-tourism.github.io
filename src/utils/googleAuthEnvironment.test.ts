import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOpenInChromeUrl,
  detectEmbeddedWebView,
  getFriendlyGoogleAuthError,
  isDisallowedUserAgentError,
  isPopupBlockedOrUnsupportedError,
  isPopupCancelledError,
} from './googleAuthEnvironment';

test('detectEmbeddedWebView detects Android APK bridge', () => {
  const res = detectEmbeddedWebView(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
    true
  );
  assert.equal(res.isEmbedded, true);
  assert.equal(res.source, 'android_apk');
  assert.equal(res.isAndroid, true);
});

test('detectEmbeddedWebView detects Android wv WebView', () => {
  const res = detectEmbeddedWebView(
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TD1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.0.0 Mobile Safari/537.36',
    false
  );
  assert.equal(res.isEmbedded, true);
  assert.equal(res.source, 'android_webview');
});

test('detectEmbeddedWebView detects in-app social browsers', () => {
  assert.equal(
    detectEmbeddedWebView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FBAN/FBIOS;FBAV/440.0', false)
      .source,
    'facebook'
  );
  assert.equal(
    detectEmbeddedWebView('Mozilla/5.0 (Linux; Android 13) Instagram 310.0.0.0', false).source,
    'instagram'
  );
  assert.equal(
    detectEmbeddedWebView('Mozilla/5.0 (Android 13; Mobile) WhatsApp/2.24.1', false).source,
    'whatsapp'
  );
  assert.equal(
    detectEmbeddedWebView('Mozilla/5.0 (Linux; Android 13) BytedanceWebview/d8a21c6', false).source,
    'tiktok'
  );
});

test('detectEmbeddedWebView detects iOS WebView without Safari token', () => {
  const res = detectEmbeddedWebView(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    false
  );
  assert.equal(res.isEmbedded, true);
  assert.equal(res.source, 'ios_webview');
  assert.equal(res.isIOS, true);
});

test('detectEmbeddedWebView allows standard desktop and mobile browsers', () => {
  assert.equal(
    detectEmbeddedWebView(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      false
    ).isEmbedded,
    false
  );
  assert.equal(
    detectEmbeddedWebView(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      false
    ).isEmbedded,
    false
  );
  assert.equal(
    detectEmbeddedWebView(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      false
    ).isEmbedded,
    false
  );
});

test('error classification helpers identify disallowed_useragent and popup errors', () => {
  assert.equal(isDisallowedUserAgentError({ code: 'auth/disallowed-useragent' }), true);
  assert.equal(
    isDisallowedUserAgentError(new Error('403 Error: disallowed_useragent')),
    true
  );
  assert.equal(
    isDisallowedUserAgentError(new Error('This browser or app may not be secure browser')),
    true
  );
  assert.equal(isDisallowedUserAgentError({ code: 'auth/popup-blocked' }), false);

  assert.equal(isPopupBlockedOrUnsupportedError({ code: 'auth/popup-blocked' }), true);
  assert.equal(
    isPopupBlockedOrUnsupportedError({
      code: 'auth/operation-not-supported-in-this-environment',
    }),
    true
  );
  assert.equal(isPopupBlockedOrUnsupportedError({ code: 'auth/network-request-failed' }), false);

  assert.equal(isPopupCancelledError({ code: 'auth/popup-closed-by-user' }), true);
  assert.equal(isPopupCancelledError({ code: 'auth/cancelled-popup-request' }), true);
});

test('buildOpenInChromeUrl returns intent URL on Android and unchanged URL otherwise', () => {
  const androidUa =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
  const iosUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

  const androidIntent = buildOpenInChromeUrl('https://masarik-tourism.web.app/?view=auth', androidUa);
  assert.match(androidIntent, /^intent:\/\/masarik-tourism\.web\.app\/\?view=auth#Intent;/);
  assert.match(androidIntent, /package=com\.android\.chrome;/);

  assert.equal(
    buildOpenInChromeUrl('https://masarik-tourism.web.app/', iosUa),
    'https://masarik-tourism.web.app/'
  );
});

test('getFriendlyGoogleAuthError never leaks raw technical codes or messages', () => {
  const arErr = getFriendlyGoogleAuthError(
    { code: 'auth/disallowed-useragent', message: 'Firebase: Error (auth/disallowed-useragent).' },
    'ar'
  );
  assert.doesNotMatch(arErr, /disallowed|firebase|auth\//i);
  assert.match(arErr, /رقم الهاتف والرقم السري/);

  const genericErr = getFriendlyGoogleAuthError(
    new Error('INTERNAL_RAW_EXCEPTION_XYZ_123'),
    'ar'
  );
  assert.doesNotMatch(genericErr, /INTERNAL_RAW_EXCEPTION_XYZ_123/);
  assert.match(genericErr, /Google/);
});
