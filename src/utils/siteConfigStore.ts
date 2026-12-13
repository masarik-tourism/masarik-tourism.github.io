import { useEffect, useState } from 'react';
import { doc, getDoc, getDocFromServer, onSnapshot, setDoc } from 'firebase/firestore';
import { TravelRepository } from '../data/travelData';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  DriveEndpointScope,
  DriveStorageEndpoint,
  FeatureVisibilitySettings,
  HomeServiceOverride,
  PersonalBackdropTheme,
  PromoOfferItem,
} from '../types/travel';

import {
  AnnouncementStyle,
  DEFAULT_FEATURE_VISIBILITY,
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  DEFAULT_PROMO_OFFERS,
  RetentionDaysOption,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  formatPhoneToDialHref,
  formatPhoneToWhatsAppDigits,
  mergeFeatureVisibility,
  sanitizeHexColor,
  sanitizePromoOffers,
  sanitizeRetentionDays,
} from './siteConfigHelpers';

export {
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
};
export type { AnnouncementStyle, RetentionDaysOption };

export const DEFAULT_PRIMARY_DRIVE_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbxk3bwCMH7e6NzZKKZhbMCLBbVZT8BKrR_y5IoE_LyTqL0Gqw4-kc80mzH0J_EbqnSENw/exec';

export interface SiteConfig {
  announcementEnabled: boolean;
  announcementTextAr: string;
  announcementTextEn: string;
  announcementStyle: AnnouncementStyle;
  phoneNumber: string;
  whatsappNumber: string;
  secondaryWhatsappNumber?: string;
  officialEmail: string;
  workingHoursAr: string;
  workingHoursEn: string;
  heroHighlightAr: string;
  heroHighlightEn: string;
  primaryDriveWebAppUrl: string;
  additionalDriveWebApps: DriveStorageEndpoint[];
  fcmVapidKey?: string;
  retentionDays: RetentionDaysOption;
  geminiApiKey?: string;
  promoOffers: PromoOfferItem[];
  featureVisibility: FeatureVisibilitySettings;
  homeServicesOverrides: Record<string, HomeServiceOverride>;
  personalManagerEmail: string;
  personalManagerName: string;
  personalManagerPhone: string;
  personalBackdropTheme: PersonalBackdropTheme;
  brandPrimaryColor: string;
  brandAccentColor: string;
  brandLogoUrl?: string;
}

const SITE_CONFIG_STORAGE_KEY = 'masarik_site_config_v1';
export const SITE_CONFIG_UPDATED_EVENT = 'masarik-site-config-updated';
const SITE_GENERAL_DOC_PATH = 'site_config/general';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  announcementEnabled: false,
  announcementTextAr: 'متاح الآن حجز مواعيد تساهيل VIP وعادي',
  announcementTextEn: 'VFS Tasheer Standard & VIP Appointments Available Now',
  announcementStyle: 'gold',
  phoneNumber: TravelRepository.PHONE_NUMBER,
  whatsappNumber: '201128440008',
  secondaryWhatsappNumber: '',
  officialEmail: TravelRepository.OFFICIAL_EMAIL,
  workingHoursAr: TravelRepository.WORKING_HOURS,
  workingHoursEn: '24/7 Customer Support All Week Long',
  heroHighlightAr: 'منصتك لجميع إجراءات التأشيرات والسفر للسعودية',
  heroHighlightEn: 'Your Trusted Portal for Saudi Visas, Tasheer & Global Travel',
  primaryDriveWebAppUrl: DEFAULT_PRIMARY_DRIVE_WEBAPP_URL,
  additionalDriveWebApps: [],
  fcmVapidKey: '',
  retentionDays: 60,
  geminiApiKey: '',
  promoOffers: DEFAULT_PROMO_OFFERS,
  featureVisibility: { ...DEFAULT_FEATURE_VISIBILITY },
  homeServicesOverrides: {},
  personalManagerEmail: DEFAULT_PERSONAL_MANAGER_EMAIL,
  personalManagerName: SUPER_ADMIN_DISPLAY_NAME,
  personalManagerPhone: SUPER_ADMIN_PRIMARY_PHONE,
  personalBackdropTheme: 'royal_navy',
  brandPrimaryColor: '#0F2438',
  brandAccentColor: '#C6A052',
  brandLogoUrl: '',
};

function sanitizeHttpsUrl(rawUrl: unknown, fallback = ''): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return fallback;
  if (!trimmed.startsWith('https://')) return fallback;
  return trimmed.slice(0, 500);
}

function sanitizeBackdropTheme(raw: unknown): PersonalBackdropTheme {
  if (
    raw === 'royal_navy' ||
    raw === 'emerald_oasis' ||
    raw === 'sunset_gold' ||
    raw === 'slate_minimal'
  ) {
    return raw;
  }
  return 'royal_navy';
}

function sanitizeHomeServicesOverrides(
  raw: unknown
): Record<string, HomeServiceOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, HomeServiceOverride> = {};
  Object.entries(raw as Record<string, unknown>)
    .slice(0, 40)
    .forEach(([key, val]) => {
      if (!val || typeof val !== 'object') return;
      const obj = val as Partial<HomeServiceOverride>;
      result[String(key).slice(0, 80)] = {
        ...(obj.titleAr ? { titleAr: String(obj.titleAr).slice(0, 200) } : {}),
        ...(obj.titleEn ? { titleEn: String(obj.titleEn).slice(0, 200) } : {}),
        ...(obj.badgeAr ? { badgeAr: String(obj.badgeAr).slice(0, 100) } : {}),
        ...(obj.badgeEn ? { badgeEn: String(obj.badgeEn).slice(0, 100) } : {}),
        ...(obj.priceAr ? { priceAr: String(obj.priceAr).slice(0, 100) } : {}),
        ...(obj.priceEn ? { priceEn: String(obj.priceEn).slice(0, 100) } : {}),
        ...(typeof obj.hidden === 'boolean' ? { hidden: obj.hidden } : {}),
      };
    });
  return result;
}

function sanitizeAdditionalDriveEndpoints(rawList: unknown): DriveStorageEndpoint[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item) => item && typeof item === 'object')
    .slice(0, 10)
    .map((item, idx) => {
      const obj = item as Partial<DriveStorageEndpoint>;
      const cleanUrl = sanitizeHttpsUrl(obj.url, '');
      const scope: DriveEndpointScope =
        obj.scope === 'client_docs' || obj.scope === 'admin_deliverables' ? obj.scope : 'all';
      return {
        id:
          String(obj.id || `drv-${Date.now()}-${idx}`)
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .slice(0, 64) || `drv-${idx}`,
        label: String(obj.label || `حساب تخزين ${idx + 2}`).trim().slice(0, 120) || `Drive ${idx + 2}`,
        url: cleanUrl,
        scope,
        enabled: obj.enabled !== false,
      };
    })
    .filter((entry) => Boolean(entry.url));
}

function emitSiteConfigUpdate(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SITE_CONFIG_UPDATED_EVENT));
  }
}

function sanitizeSiteConfigPayload(cfg: SiteConfig) {
  const style: AnnouncementStyle =
    cfg.announcementStyle === 'red' || cfg.announcementStyle === 'green'
      ? cfg.announcementStyle
      : 'gold';

  return {
    announcementEnabled: Boolean(cfg.announcementEnabled),
    announcementTextAr: String(cfg.announcementTextAr || '').slice(0, 500),
    announcementTextEn: String(cfg.announcementTextEn || '').slice(0, 500),
    announcementStyle: style,
    phoneNumber: String(cfg.phoneNumber || TravelRepository.PHONE_NUMBER).slice(0, 40),
    whatsappNumber: String(cfg.whatsappNumber || '201128440008').slice(0, 40),
    secondaryWhatsappNumber: String(cfg.secondaryWhatsappNumber || '').slice(0, 40),
    officialEmail: String(cfg.officialEmail || TravelRepository.OFFICIAL_EMAIL).slice(0, 160),
    workingHoursAr: String(cfg.workingHoursAr || TravelRepository.WORKING_HOURS).slice(0, 200),
    workingHoursEn: String(cfg.workingHoursEn || '').slice(0, 200),
    heroHighlightAr: String(cfg.heroHighlightAr || '').slice(0, 500),
    heroHighlightEn: String(cfg.heroHighlightEn || '').slice(0, 500),
    primaryDriveWebAppUrl: sanitizeHttpsUrl(
      cfg.primaryDriveWebAppUrl,
      DEFAULT_PRIMARY_DRIVE_WEBAPP_URL
    ),
    additionalDriveWebApps: sanitizeAdditionalDriveEndpoints(cfg.additionalDriveWebApps),
    ...(cfg.fcmVapidKey ? { fcmVapidKey: String(cfg.fcmVapidKey).trim().slice(0, 256) } : {}),
    retentionDays: sanitizeRetentionDays(cfg.retentionDays),
    geminiApiKey: String(cfg.geminiApiKey || '').trim().slice(0, 256),
    promoOffers: sanitizePromoOffers(cfg.promoOffers, []),
    featureVisibility: mergeFeatureVisibility(cfg.featureVisibility),
    homeServicesOverrides: sanitizeHomeServicesOverrides(cfg.homeServicesOverrides),
    personalManagerEmail:
      String(cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL).trim().slice(0, 160) ||
      DEFAULT_PERSONAL_MANAGER_EMAIL,
    personalManagerName: String(
      cfg.personalManagerName && cfg.personalManagerName.trim() && cfg.personalManagerName !== 'الحساب الشخصي للمدير العام'
        ? cfg.personalManagerName
        : SUPER_ADMIN_DISPLAY_NAME
    ).slice(0, 120),
    personalManagerPhone:
      String(cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE).trim().slice(0, 40) ||
      SUPER_ADMIN_PRIMARY_PHONE,
    personalBackdropTheme: sanitizeBackdropTheme(cfg.personalBackdropTheme),
    brandPrimaryColor: sanitizeHexColor(cfg.brandPrimaryColor, DEFAULT_SITE_CONFIG.brandPrimaryColor),
    brandAccentColor: sanitizeHexColor(cfg.brandAccentColor, DEFAULT_SITE_CONFIG.brandAccentColor),
    brandLogoUrl: sanitizeHttpsUrl(cfg.brandLogoUrl, ''),
    updatedAt: new Date().toISOString(),
  };
}

function mergeCloudDataIntoConfig(
  data: Partial<SiteConfig>,
  baseline: SiteConfig
): SiteConfig {
  return {
    ...baseline,
    announcementEnabled:
      typeof data.announcementEnabled === 'boolean'
        ? data.announcementEnabled
        : baseline.announcementEnabled,
    announcementTextAr: data.announcementTextAr ?? baseline.announcementTextAr,
    announcementTextEn: data.announcementTextEn ?? baseline.announcementTextEn,
    announcementStyle:
      data.announcementStyle === 'red' || data.announcementStyle === 'green'
        ? data.announcementStyle
        : data.announcementStyle === 'gold'
        ? 'gold'
        : baseline.announcementStyle,
    phoneNumber: data.phoneNumber ?? baseline.phoneNumber,
    whatsappNumber: data.whatsappNumber ?? baseline.whatsappNumber,
    secondaryWhatsappNumber: data.secondaryWhatsappNumber ?? baseline.secondaryWhatsappNumber,
    officialEmail: data.officialEmail ?? baseline.officialEmail,
    workingHoursAr: data.workingHoursAr ?? baseline.workingHoursAr,
    workingHoursEn: data.workingHoursEn ?? baseline.workingHoursEn,
    heroHighlightAr: data.heroHighlightAr ?? baseline.heroHighlightAr,
    heroHighlightEn: data.heroHighlightEn ?? baseline.heroHighlightEn,
    primaryDriveWebAppUrl: sanitizeHttpsUrl(
      data.primaryDriveWebAppUrl,
      baseline.primaryDriveWebAppUrl || DEFAULT_PRIMARY_DRIVE_WEBAPP_URL
    ),
    additionalDriveWebApps:
      data.additionalDriveWebApps !== undefined
        ? sanitizeAdditionalDriveEndpoints(data.additionalDriveWebApps)
        : baseline.additionalDriveWebApps,
    fcmVapidKey: data.fcmVapidKey
      ? String(data.fcmVapidKey).trim().slice(0, 256)
      : baseline.fcmVapidKey || '',
    retentionDays:
      data.retentionDays !== undefined
        ? sanitizeRetentionDays(data.retentionDays)
        : baseline.retentionDays,
    geminiApiKey:
      data.geminiApiKey !== undefined
        ? String(data.geminiApiKey || '').trim().slice(0, 256)
        : baseline.geminiApiKey || '',
    promoOffers:
      data.promoOffers !== undefined
        ? sanitizePromoOffers(data.promoOffers, [])
        : baseline.promoOffers,
    featureVisibility:
      data.featureVisibility !== undefined
        ? mergeFeatureVisibility(data.featureVisibility)
        : baseline.featureVisibility,
    homeServicesOverrides:
      data.homeServicesOverrides !== undefined
        ? sanitizeHomeServicesOverrides(data.homeServicesOverrides)
        : baseline.homeServicesOverrides,
    personalManagerEmail:
      data.personalManagerEmail && String(data.personalManagerEmail).trim()
        ? String(data.personalManagerEmail).trim().slice(0, 160)
        : baseline.personalManagerEmail,
    personalManagerName:
      data.personalManagerName &&
      String(data.personalManagerName).trim() &&
      String(data.personalManagerName).trim() !== 'الحساب الشخصي للمدير العام'
        ? String(data.personalManagerName).slice(0, 120)
        : SUPER_ADMIN_DISPLAY_NAME,
    personalManagerPhone:
      data.personalManagerPhone && String(data.personalManagerPhone).trim()
        ? String(data.personalManagerPhone).trim().slice(0, 40)
        : baseline.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE,
    personalBackdropTheme:
      data.personalBackdropTheme !== undefined
        ? sanitizeBackdropTheme(data.personalBackdropTheme)
        : baseline.personalBackdropTheme,
    brandPrimaryColor:
      data.brandPrimaryColor !== undefined
        ? sanitizeHexColor(data.brandPrimaryColor, DEFAULT_SITE_CONFIG.brandPrimaryColor)
        : baseline.brandPrimaryColor,
    brandAccentColor:
      data.brandAccentColor !== undefined
        ? sanitizeHexColor(data.brandAccentColor, DEFAULT_SITE_CONFIG.brandAccentColor)
        : baseline.brandAccentColor,
    brandLogoUrl:
      data.brandLogoUrl !== undefined
        ? sanitizeHttpsUrl(data.brandLogoUrl, '')
        : baseline.brandLogoUrl || '',
  };
}

function writeSiteConfigLocalOnly(next: SiteConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(next));
    emitSiteConfigUpdate();
  } catch {
    // Ignore quota errors
  }
}

async function syncSiteConfigToCloud(cfg: SiteConfig): Promise<void> {
  const payload = sanitizeSiteConfigPayload(cfg);
  try {
    await setDoc(doc(db, 'site_config', 'general'), payload, { merge: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, SITE_GENERAL_DOC_PATH);
    }
    console.warn('Site config cloud sync deferred (offline/cache active):', msg);
  }
}

export function subscribeSiteConfigCloud(): () => void {
  const ref = doc(db, 'site_config', 'general');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Partial<SiteConfig>;
      const merged = mergeCloudDataIntoConfig(data, DEFAULT_SITE_CONFIG);
      writeSiteConfigLocalOnly(merged);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.GET, SITE_GENERAL_DOC_PATH);
      }
      console.warn('Site config cloud listener warning:', msg);
    }
  );
}

export async function fetchSiteConfigFromCloud(): Promise<SiteConfig> {
  const ref = doc(db, 'site_config', 'general');
  try {
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return getSiteConfig();
    const data = snap.data() as Partial<SiteConfig>;
    const current = getSiteConfig();
    const merged = mergeCloudDataIntoConfig(data, current);
    writeSiteConfigLocalOnly(merged);
    return merged;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, SITE_GENERAL_DOC_PATH);
    }
    return getSiteConfig();
  }
}

export function getSiteConfig(): SiteConfig {
  if (typeof window === 'undefined') return DEFAULT_SITE_CONFIG;
  try {
    const raw = window.localStorage.getItem(SITE_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SiteConfig>;
    return mergeCloudDataIntoConfig(parsed, DEFAULT_SITE_CONFIG);
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export function saveSiteConfig(partial: Partial<SiteConfig>): SiteConfig {
  const next: SiteConfig = {
    ...getSiteConfig(),
    ...partial,
    ...(partial.retentionDays !== undefined
      ? { retentionDays: sanitizeRetentionDays(partial.retentionDays) }
      : {}),
    ...(partial.featureVisibility !== undefined
      ? { featureVisibility: mergeFeatureVisibility(partial.featureVisibility) }
      : {}),
    ...(partial.promoOffers !== undefined
      ? { promoOffers: sanitizePromoOffers(partial.promoOffers, []) }
      : {}),
  };
  writeSiteConfigLocalOnly(next);
  void syncSiteConfigToCloud(next);
  return next;
}

export async function saveSiteConfigToCloudStrict(
  partial: Partial<SiteConfig>
): Promise<{ ok: boolean; config: SiteConfig; error?: string }> {
  const next: SiteConfig = {
    ...getSiteConfig(),
    ...partial,
    ...(partial.retentionDays !== undefined
      ? { retentionDays: sanitizeRetentionDays(partial.retentionDays) }
      : {}),
    ...(partial.featureVisibility !== undefined
      ? { featureVisibility: mergeFeatureVisibility(partial.featureVisibility) }
      : {}),
    ...(partial.promoOffers !== undefined
      ? { promoOffers: sanitizePromoOffers(partial.promoOffers, []) }
      : {}),
  };
  writeSiteConfigLocalOnly(next);
  const payload = sanitizeSiteConfigPayload(next);
  try {
    await setDoc(doc(db, 'site_config', 'general'), payload, { merge: true });
    return { ok: true, config: next };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, SITE_GENERAL_DOC_PATH);
    }
    return { ok: false, config: next, error: msg };
  }
}

export function resetSiteConfig(): SiteConfig {
  const current = getSiteConfig();
  const preservedPermissions = current.featureVisibility;
  const resetCfg: SiteConfig = {
    ...DEFAULT_SITE_CONFIG,
    // Keep saved feature permissions & personal email intact so factory reset never wipes GM controls unintentionally
    featureVisibility: preservedPermissions,
    personalManagerEmail: current.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL,
  };
  writeSiteConfigLocalOnly(resetCfg);
  void syncSiteConfigToCloud(resetCfg);
  return resetCfg;
}

export function useSiteConfig(): SiteConfig {
  const [config, setConfig] = useState<SiteConfig>(() => getSiteConfig());

  useEffect(() => {
    const handleUpdate = () => setConfig(getSiteConfig());
    window.addEventListener(SITE_CONFIG_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(SITE_CONFIG_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return config;
}
