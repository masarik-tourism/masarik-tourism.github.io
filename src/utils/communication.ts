import { TravelRepository } from '../data/travelData';
import { formatPhoneToDialHref, formatPhoneToWhatsAppDigits, getSiteConfig } from './siteConfigStore';
import {
  OFFICIAL_COMPANY_WHATSAPP_NUMBER,
  buildWhatsAppSendUrl,
} from './whatsappHelpers';
import { buildSmsSendUrl } from './adminOtpHelpers';

// Unified Official Masarik Tourism WhatsApp Number (Customer Service, Orders & OTP Activation)
export const CUSTOMER_SERVICE_WHATSAPP_NUMBER = OFFICIAL_COMPANY_WHATSAPP_NUMBER;
export const CUSTOMER_SERVICE_PHONE_DISPLAY = '01128440008';

export { buildSmsSendUrl, buildWhatsAppSendUrl };

export function getActiveCompanyWhatsAppNumber(): string {
  const cfg = getSiteConfig();
  return formatPhoneToWhatsAppDigits(cfg.whatsappNumber || cfg.phoneNumber || CUSTOMER_SERVICE_WHATSAPP_NUMBER);
}

export function openCustomerServiceWhatsApp(message?: string, targetNumber?: string): void {
  const num = targetNumber
    ? formatPhoneToWhatsAppDigits(targetNumber)
    : getActiveCompanyWhatsAppNumber();
  const url = buildWhatsAppSendUrl(num, message);
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openWhatsApp(urlOrMessage?: string): void {
  if (!urlOrMessage) {
    openCustomerServiceWhatsApp();
    return;
  }
  if (urlOrMessage.startsWith('http://') || urlOrMessage.startsWith('https://')) {
    window.open(urlOrMessage, '_blank', 'noopener,noreferrer');
  } else {
    openCustomerServiceWhatsApp(urlOrMessage);
  }
}

export function dialPhoneNumber(phoneNumber?: string): void {
  const target = phoneNumber || formatPhoneToDialHref(getSiteConfig().phoneNumber);
  window.location.href = `tel:${target}`;
}

export function launchEmail(
  email?: string,
  subject = '',
  body = ''
): void {
  const targetEmail = email || getSiteConfig().officialEmail || TravelRepository.OFFICIAL_EMAIL;
  const mailtoUrl = `mailto:${targetEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailtoUrl;
}
