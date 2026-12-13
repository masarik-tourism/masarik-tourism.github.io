import { TravelRepository } from '../data/travelData';
import {
  FeatureVisibilitySettings,
  PromoOfferItem,
  PromoOfferTheme,
} from '../types/travel';

export type AnnouncementStyle = 'gold' | 'red' | 'green';
export type RetentionDaysOption = 30 | 60 | 90;

export const DEFAULT_PERSONAL_MANAGER_EMAIL = 'angel.science0@gmail.com';
export const SUPER_ADMIN_DISPLAY_NAME = 'المدير العام محمد يوسف';
export const SUPER_ADMIN_PRIMARY_PHONE = '01125002428';

export const DEFAULT_FEATURE_VISIBILITY: FeatureVisibilitySettings = {
  showAnnouncementsBanner: true,
  showOffersSection: true,
  showStepsSection: true,
  showQuickLookup: true,
  showServicesSection: true,
  showInteractiveGuide: true,
  showTravelerTools: true,
  showWhyChooseUs: true,
  showFaqSection: true,
  showReviewsSection: true,
  showB2cFeatures: true,
  showLiveChatWidget: true,
};

export const DEFAULT_PROMO_OFFERS: PromoOfferItem[] = [
  {
    id: 'offer-tasheer-vip',
    titleAr: 'باقة إنجاز + حجز موعد تساهيل VIP',
    titleEn: 'Enjaz + VIP VFS Tasheer Appointment',
    subtitleAr:
      'حجز فوري للبصمة مع سداد منصة إنجاز والتأمين الطبي ومراجعة الملف بالكامل خلال 30 دقيقة.',
    subtitleEn:
      'Instant biometric booking with Enjaz payment, medical insurance, and complete file check.',
    badgeAr: 'الأكثر طلباً',
    badgeEn: 'Most Popular',
    priceTextAr: 'عرض خاص أونلاين',
    priceTextEn: 'Special Online Rate',
    accentTheme: 'gold',
    active: true,
    sortOrder: 1,
    ctaServiceTitleAr: 'حجز مواعيد تساهيل و VFS Tasheer',
    ctaServiceTitleEn: 'VFS Tasheer Biometric Appointments',
  },
  {
    id: 'offer-b2c-umrah',
    titleAr: 'باقة العمرة المتكاملة B2C والتأمين الطبي',
    titleEn: 'Complete B2C Umrah & Medical Insurance Package',
    subtitleAr:
      'إصدار باركود العمرة النظامي وحجز الطيران والفنادق المعتمدة بمكة والمدينة مع متابعة حتى العودة.',
    subtitleEn:
      'Official Umrah barcode, confirmed flights & Makkah/Madinah hotels with exit tracking.',
    badgeAr: 'موسم العمرة',
    badgeEn: 'Umrah Season',
    priceTextAr: 'إنجاز فوري',
    priceTextEn: 'Instant Issuance',
    accentTheme: 'emerald',
    active: true,
    sortOrder: 2,
    ctaServiceTitleAr: 'خدمات التأشيرات (Visas) وتجهيز الملفات',
    ctaServiceTitleEn: 'Visa Services & Application File Preparation',
  },
  {
    id: 'offer-schengen-pack',
    titleAr: 'تجهيز ملف الشنغن وبريطانيا المتكامل',
    titleEn: 'Complete Schengen & UK Visa File Pack',
    subtitleAr:
      'تعبئة الأبلكيشن، حجز المواعيد، وتوفير حجوزات الطيران والفنادق المبدئية والمؤكدة للسفارات.',
    subtitleEn:
      'Full embassy file preparation, appointment booking, and compliant flight & hotel vouchers.',
    badgeAr: 'تجهيز شامل',
    badgeEn: 'Full Package',
    priceTextAr: 'ضمان دقة الملف',
    priceTextEn: 'Embassy Ready',
    accentTheme: 'sky',
    active: true,
    sortOrder: 3,
    ctaServiceTitleAr: 'خدمات التأشيرات (Visas) وتجهيز الملفات',
    ctaServiceTitleEn: 'Visa Services & Application File Preparation',
  },
];

export function sanitizeRetentionDays(rawVal: unknown): RetentionDaysOption {
  const num = Number(rawVal);
  if (num === 30) return 30;
  if (num === 90) return 90;
  return 60;
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  const trimmed = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function mergeFeatureVisibility(raw: unknown): FeatureVisibilitySettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_FEATURE_VISIBILITY };
  }
  const obj = raw as Partial<Record<keyof FeatureVisibilitySettings, unknown>>;
  const result: FeatureVisibilitySettings = { ...DEFAULT_FEATURE_VISIBILITY };
  (Object.keys(DEFAULT_FEATURE_VISIBILITY) as (keyof FeatureVisibilitySettings)[]).forEach(
    (key) => {
      if (typeof obj[key] === 'boolean') {
        result[key] = obj[key] as boolean;
      }
    }
  );
  return result;
}

export function sanitizePromoOffers(
  rawList: unknown,
  fallback: PromoOfferItem[] = DEFAULT_PROMO_OFFERS
): PromoOfferItem[] {
  if (!Array.isArray(rawList)) {
    return fallback.map((it) => ({ ...it }));
  }
  return rawList
    .filter((item) => item && typeof item === 'object')
    .slice(0, 40)
    .map((item, idx) => {
      const obj = item as Partial<PromoOfferItem>;
      const theme: PromoOfferTheme =
        obj.accentTheme === 'navy' ||
        obj.accentTheme === 'emerald' ||
        obj.accentTheme === 'sky'
          ? obj.accentTheme
          : 'gold';
      return {
        id:
          String(obj.id || `offer-${Date.now()}-${idx}`)
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .slice(0, 64) || `offer-${idx}`,
        titleAr: String(obj.titleAr || '').trim().slice(0, 200),
        titleEn: String(obj.titleEn || obj.titleAr || '').trim().slice(0, 200),
        subtitleAr: String(obj.subtitleAr || '').trim().slice(0, 500),
        subtitleEn: String(obj.subtitleEn || obj.subtitleAr || '').trim().slice(0, 500),
        ...(obj.badgeAr ? { badgeAr: String(obj.badgeAr).trim().slice(0, 80) } : {}),
        ...(obj.badgeEn ? { badgeEn: String(obj.badgeEn).trim().slice(0, 80) } : {}),
        ...(obj.priceTextAr ? { priceTextAr: String(obj.priceTextAr).trim().slice(0, 80) } : {}),
        ...(obj.priceTextEn ? { priceTextEn: String(obj.priceTextEn).trim().slice(0, 80) } : {}),
        accentTheme: theme,
        active: obj.active !== false,
        sortOrder: Number.isFinite(Number(obj.sortOrder)) ? Number(obj.sortOrder) : idx + 1,
        ...(obj.ctaServiceTitleAr
          ? { ctaServiceTitleAr: String(obj.ctaServiceTitleAr).trim().slice(0, 160) }
          : {}),
        ...(obj.ctaServiceTitleEn
          ? { ctaServiceTitleEn: String(obj.ctaServiceTitleEn).trim().slice(0, 160) }
          : {}),
        updatedAt: String(obj.updatedAt || new Date().toISOString()).slice(0, 64),
      };
    })
    .filter((offer) => Boolean(offer.titleAr || offer.titleEn))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function formatPhoneToWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '201128440008';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  return digits;
}

export function formatPhoneToDialHref(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return TravelRepository.PHONE_DIAL;
  if (trimmed.startsWith('+')) return trimmed;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) return `+2${digits}`;
  if (digits.startsWith('20') && digits.length === 12) return `+${digits}`;
  return trimmed;
}
