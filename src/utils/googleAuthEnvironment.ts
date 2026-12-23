export type EmbeddedWebViewSource =
  | 'android_apk'
  | 'android_webview'
  | 'ios_webview'
  | 'facebook'
  | 'instagram'
  | 'whatsapp'
  | 'messenger'
  | 'tiktok'
  | 'snapchat'
  | 'line'
  | 'linkedin'
  | 'twitter'
  | 'telegram';

export interface WebViewDetectionResult {
  isEmbedded: boolean;
  source?: EmbeddedWebViewSource;
  isAndroid: boolean;
  isIOS: boolean;
}

export function detectEmbeddedWebView(
  userAgent?: string,
  hasAndroidBridge?: boolean
): WebViewDetectionResult {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined'
      ? navigator.userAgent || ''
      : '';

  const bridgeDetected =
    typeof hasAndroidBridge === 'boolean'
      ? hasAndroidBridge
      : typeof window !== 'undefined' &&
        Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge);

  const isAndroid = /\bAndroid\b/i.test(ua);
  const isIOS = /(iPhone|iPod|iPad)/i.test(ua);

  if (bridgeDetected) {
    return { isEmbedded: true, source: 'android_apk', isAndroid: true, isIOS: false };
  }

  if (!ua) {
    return { isEmbedded: false, isAndroid: false, isIOS: false };
  }

  // Known social/messaging in-app browsers (Google OAuth blocks these)
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) {
    return { isEmbedded: true, source: 'facebook', isAndroid, isIOS };
  }
  if (/Instagram/i.test(ua)) {
    return { isEmbedded: true, source: 'instagram', isAndroid, isIOS };
  }
  if (/WhatsApp/i.test(ua)) {
    return { isEmbedded: true, source: 'whatsapp', isAndroid, isIOS };
  }
  if (/Messenger|Orca-Android/i.test(ua)) {
    return { isEmbedded: true, source: 'messenger', isAndroid, isIOS };
  }
  if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) {
    return { isEmbedded: true, source: 'tiktok', isAndroid, isIOS };
  }
  if (/Snapchat/i.test(ua)) {
    return { isEmbedded: true, source: 'snapchat', isAndroid, isIOS };
  }
  if (/Line\//i.test(ua)) {
    return { isEmbedded: true, source: 'line', isAndroid, isIOS };
  }
  if (/LinkedInApp/i.test(ua)) {
    return { isEmbedded: true, source: 'linkedin', isAndroid, isIOS };
  }
  if (/Twitter/i.test(ua)) {
    return { isEmbedded: true, source: 'twitter', isAndroid, isIOS };
  }
  if (/Telegram/i.test(ua)) {
    return { isEmbedded: true, source: 'telegram', isAndroid, isIOS };
  }

  // Android WebView signatures: "; wv)" or "Version/x.y ... Chrome" (excluding Samsung Browser)
  const isAndroidWv =
    isAndroid &&
    (/\bwv\b/i.test(ua) ||
      (/Version\/\d+\.\d+.*Chrome/i.test(ua) && !/SamsungBrowser/i.test(ua)));

  if (isAndroidWv) {
    return { isEmbedded: true, source: 'android_webview', isAndroid: true, isIOS: false };
  }

  // iOS WKWebView / UIWebView: AppleWebKit present without Safari token or CriOS/FxiOS/EdgiOS/OPiOS
  const isIosStandardBrowser = /Safari|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isIosWebView = isIOS && /AppleWebKit/i.test(ua) && !isIosStandardBrowser;

  if (isIosWebView) {
    return { isEmbedded: true, source: 'ios_webview', isAndroid: false, isIOS: true };
  }

  return { isEmbedded: false, isAndroid, isIOS };
}

function extractErrorCodeAndMessage(err: unknown): { code: string; message: string } {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const message = (
    err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  ).toLowerCase();
  return { code, message };
}

export function isPopupCancelledError(err: unknown): boolean {
  const { code } = extractErrorCodeAndMessage(err);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

export function isDisallowedUserAgentError(err: unknown): boolean {
  const { code, message } = extractErrorCodeAndMessage(err);
  const combined = `${code} ${message}`;
  return (
    combined.includes('disallowed-useragent') ||
    combined.includes('disallowed_useragent') ||
    combined.includes('secure browser') ||
    combined.includes('use a supported browser') ||
    combined.includes('webview')
  );
}

export function isPopupBlockedOrUnsupportedError(err: unknown): boolean {
  const { code } = extractErrorCodeAndMessage(err);
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  );
}

export function buildOpenInChromeUrl(currentUrl: string, userAgent?: string): string {
  const trimmed = String(currentUrl || '').trim();
  if (!trimmed) return '';

  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined'
      ? navigator.userAgent || ''
      : '';

  const isAndroid = /\bAndroid\b/i.test(ua);
  if (!isAndroid) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return trimmed;
    }
    const scheme = parsed.protocol.replace(':', '');
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    const fallbackUrl = encodeURIComponent(trimmed);
    return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallbackUrl};end`;
  } catch {
    return trimmed;
  }
}

export function getWebViewGuidanceMessage(lang: 'ar' | 'en' = 'ar'): string {
  if (lang === 'en') {
    return 'Google blocks signing in inside embedded apps or in-app browsers. You can sign in immediately using your Phone Number + Numeric PIN below (works 100% natively here), or open this page in Chrome.';
  }
  return 'لا يسمح Google بتسجيل الدخول مباشرة داخل التطبيق أو المتصفحات المدمجة. يمكنك تسجيل الدخول فوراً وبأمان عبر رقم الهاتف والرقم السري (يعمل بشكل كامل داخل التطبيق)، أو فتح الرابط في متصفح Chrome.';
}

export function getFriendlyGoogleAuthError(err: unknown, lang: 'ar' | 'en' = 'ar'): string {
  if (isDisallowedUserAgentError(err)) {
    return getWebViewGuidanceMessage(lang);
  }

  const { code } = extractErrorCodeAndMessage(err);

  if (code === 'auth/unauthorized-domain') {
    return lang === 'en'
      ? 'Google Sign-In is temporarily unavailable on this address. Please sign in immediately using your Phone Number + Numeric PIN below.'
      : 'تسجيل الدخول عبر Google غير متاح مؤقتاً على هذا الرابط. يمكنك تسجيل الدخول فوراً باستخدام رقم الهاتف والرقم السري بالأسفل.';
  }

  if (code === 'auth/operation-not-allowed') {
    return lang === 'en'
      ? 'Google Sign-In is currently disabled. Please sign in using your Phone Number + Numeric PIN below.'
      : 'تسجيل الدخول عبر Google غير مفعّل حالياً. يرجى استخدام رقم الهاتف والرقم السري للدخول فوراً.';
  }

  if (code === 'auth/network-request-failed') {
    return lang === 'en'
      ? 'Unable to reach Google right now. Please check your internet connection and try again.'
      : 'تعذر الاتصال بخدمة Google حالياً. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
  }

  if (code === 'auth/popup-blocked') {
    return lang === 'en'
      ? 'Your browser blocked the sign-in window. Please try again or use your Phone Number + Numeric PIN.'
      : 'قام المتصفح بحظر نافذة تسجيل الدخول. يرجى المحاولة مرة أخرى أو الدخول برقم الهاتف والرقم السري.';
  }

  if (code === 'auth/too-many-requests') {
    return lang === 'en'
      ? 'Too many attempts. Please wait a moment or sign in using your Phone Number + Numeric PIN.'
      : 'تمت محاولات متعددة خلال وقت قصير. يرجى الانتظار قليلاً أو الدخول برقم الهاتف والرقم السري.';
  }

  return lang === 'en'
    ? 'Could not complete Google Sign-In right now. Please try again or sign in immediately with your Phone Number + Numeric PIN.'
    : 'تعذر إتمام تسجيل الدخول بحساب Google حالياً. يرجى المحاولة مرة أخرى أو الدخول فوراً برقم الهاتف والرقم السري.';
}
