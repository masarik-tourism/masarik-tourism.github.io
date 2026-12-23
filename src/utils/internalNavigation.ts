const INTERNAL_APP_HOSTS = new Set([
  'masarik-tourism.github.io',
  'masarik-tourism.web.app',
  'masarik-tourism.firebaseapp.com',
]);

const EXTERNAL_ACTION_SCHEMES = new Set([
  'tel:',
  'sms:',
  'smsto:',
  'mms:',
  'mailto:',
  'whatsapp:',
  'intent:',
]);

const DIRECT_DOWNLOAD_EXTENSIONS =
  /\.(apk|pdf|zip|rar|7z|doc|docx|xls|xlsx|csv)(\?|#|$)/i;

export function isExplicitExternalHandoffUrl(
  rawUrl: string,
  hasDownloadAttr = false
): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (hasDownloadAttr) return true;

  const lower = trimmed.toLowerCase();

  // Check explicit system action schemes (tel, sms, mailto, whatsapp, intent)
  for (const scheme of EXTERNAL_ACTION_SCHEMES) {
    if (lower.startsWith(scheme)) return true;
  }

  // WhatsApp web URLs must hand off to WhatsApp app/system
  if (
    lower.startsWith('https://wa.me/') ||
    lower.startsWith('http://wa.me/') ||
    lower.includes('://api.whatsapp.com/') ||
    lower.includes('://chat.whatsapp.com/')
  ) {
    return true;
  }

  // Direct file / APK downloads should hand off to download manager / system
  if (
    DIRECT_DOWNLOAD_EXTENSIONS.test(lower) ||
    lower.includes('/releases/download/') ||
    lower.includes('/releases/latest/download/')
  ) {
    return true;
  }

  return false;
}

export function isInternalAppUrl(rawUrl: string, currentOrigin?: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.startsWith('#')) return true;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('about:')) {
    return true;
  }

  // Relative paths stay strictly inside the app container
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  if (trimmed.startsWith('./') || trimmed.startsWith('../') || trimmed.startsWith('?')) {
    return true;
  }

  try {
    const base =
      currentOrigin || (typeof window !== 'undefined' ? window.location.origin : 'https://masarik-tourism.web.app');
    const parsed = new URL(trimmed, base);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (currentOrigin) {
      try {
        if (host === new URL(currentOrigin).hostname.toLowerCase()) return true;
      } catch {
        // ignore invalid currentOrigin
      }
    }
    return INTERNAL_APP_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function isRunningAsStandaloneOrWebView(): boolean {
  if (typeof window === 'undefined') return false;

  if (Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge)) {
    return true;
  }

  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  if (standaloneMedia || iosStandalone) return true;

  const ua = window.navigator.userAgent || '';
  return /\bAndroid\b/i.test(ua) && /\bwv\b/i.test(ua);
}

/**
 * Keeps internal anchor navigation strictly inside the standalone app / WebView container,
 * preventing external browser hijacking while leaving WhatsApp, tel:, mailto:, intent:,
 * and direct file downloads untouched.
 */
export function installInternalNavigationGuard(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const handleClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#')) return;

    const hasDownload = anchor.hasAttribute('download');
    if (isExplicitExternalHandoffUrl(rawHref, hasDownload)) {
      return;
    }

    const linkTarget = (anchor.getAttribute('target') || '').toLowerCase();
    if (linkTarget !== '_blank') {
      return;
    }

    // Only hijack _blank links inside standalone PWA / Android WebView OR for internal app URLs
    const shouldKeepInApp =
      isInternalAppUrl(rawHref, window.location.origin) ||
      isRunningAsStandaloneOrWebView();

    if (!shouldKeepInApp) return;

    // Preserve explicit third-party external links if opened in regular desktop browser tab
    if (
      !isRunningAsStandaloneOrWebView() &&
      !isInternalAppUrl(rawHref, window.location.origin)
    ) {
      return;
    }

    event.preventDefault();
    try {
      const resolved = new URL(rawHref, window.location.href).toString();
      window.location.assign(resolved);
    } catch {
      window.location.assign(rawHref);
    }
  };

  document.addEventListener('click', handleClick, true);
  return () => {
    document.removeEventListener('click', handleClick, true);
  };
}
