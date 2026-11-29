import { AccountType, TravelerProfile, VisaOrderStatus } from '../types/travel';
import { resolveQuickReplyTextPlaceholders } from './chatStore';

export interface SimulatedClientScenario {
  id: string;
  labelAr: string;
  labelEn: string;
  clientName: string;
  orderCode: string;
  phone: string;
  accountType: AccountType;
  serviceTitle: string;
  stageLabel: VisaOrderStatus | string;
  openingClientMessageAr: string;
  openingClientMessageEn: string;
}

export interface SimulatedChatMessage {
  id: string;
  senderRole: 'client' | 'admin' | 'system';
  senderName: string;
  text: string;
  templateTitle?: string;
  createdAt: string;
}

export const DEFAULT_SIMULATION_SCENARIOS: SimulatedClientScenario[] = [
  {
    id: 'sim-tasheer',
    labelAr: 'استفسار موعد تساهيل والأوراق',
    labelEn: 'Tasheer Appointment Inquiry',
    clientName: 'أحمد محمود عبدالله',
    orderCode: 'MSK-401920',
    phone: '201122334455',
    accountType: 'individual',
    serviceTitle: 'تأشيرة زيارة عائلية + حجز تساهيل المنصورة',
    stageLabel: 'قيد المراجعة والتنفيذ',
    openingClientMessageAr:
      'السلام عليكم، أرجو التأكد من موعد تساهيل الخاص بي وهل توجد أوراق إضافية مطلوبة قبل التوجه للمركز؟',
    openingClientMessageEn:
      'Hello, could you confirm my Tasheer appointment time and whether any extra documents are required before visiting?',
  },
  {
    id: 'sim-passport',
    labelAr: 'مراجعة وضوح وصلاحية الجواز',
    labelEn: 'Passport Clarity & Validity Check',
    clientName: 'سارة حسن محمد',
    orderCode: 'MSK-558102',
    phone: '201099887766',
    accountType: 'individual',
    serviceTitle: 'تأشيرة سياحية / عمرة',
    stageLabel: 'تم استلام الطلب',
    openingClientMessageAr:
      'مساء الخير، قمت برفع صورة جواز السفر الآن في المنصة. هل الصورة واضحة وهل الصلاحية كافية؟',
    openingClientMessageEn:
      'Good evening, I just uploaded my passport photo. Is it clear enough and is the remaining validity sufficient?',
  },
  {
    id: 'sim-visa-issued',
    labelAr: 'استعلام عن صدور التأشيرة',
    labelEn: 'Visa Issuance Status Inquiry',
    clientName: 'خالد إبراهيم سالم',
    orderCode: 'MSK-773411',
    phone: '201234567890',
    accountType: 'individual',
    serviceTitle: 'تأشيرة عمل / استقدام',
    stageLabel: 'تم الحجز / الإصدار',
    openingClientMessageAr:
      'لو سمحت يا فندم، متى تصدر التأشيرة النهائية وكيف يمكنني تحميل ملف PDF بمجرد إصدارها؟',
    openingClientMessageEn:
      'Excuse me, when will the final visa be issued and how can I download the PDF once ready?',
  },
  {
    id: 'sim-b2b',
    labelAr: 'شريك شركات B2B — دفعة وسداد',
    labelEn: 'B2B Partner — Batch & Payment',
    clientName: 'شركة الأفق للسياحة والسفر',
    orderCode: 'MSK-B2B-904',
    phone: '201555667788',
    accountType: 'b2b_partner',
    serviceTitle: 'مجموعة تأشيرات عمرة B2B',
    stageLabel: 'قيد المراجعة والتنفيذ',
    openingClientMessageAr:
      'تحياتي، تم تجهيز بيانات 12 مسافر ونرجو تزويدنا بتفاصيل اعتماد الملفات وسداد الرسوم.',
    openingClientMessageEn:
      'Greetings, we prepared 12 travelers. Please share file approval confirmation and fee settlement details.',
  },
];

export function buildScenarioFromTraveler(
  profile: TravelerProfile
): SimulatedClientScenario {
  const displayName =
    profile.accountType === 'b2b_partner' && profile.companyName
      ? profile.companyName
      : profile.name || profile.phone || 'عميل مسارك';
  const orderCode = profile.orderCode || `MSK-${profile.phone.slice(-6)}`;
  const serviceTitle =
    profile.appointmentDetails?.serviceType ||
    profile.preferredVisaType ||
    'خدمات التأشيرات والسفر';
  const stageLabel =
    profile.orderStatus && profile.orderStatus !== 'none'
      ? profile.orderStatus
      : 'قيد المراجعة والتنفيذ';

  return {
    id: `traveler-${profile.phone}`,
    labelAr: `بيانات اختبارية: ${displayName}`,
    labelEn: `Test Persona: ${displayName}`,
    clientName: displayName,
    orderCode,
    phone: profile.phone,
    accountType: profile.accountType || 'individual',
    serviceTitle,
    stageLabel,
    openingClientMessageAr: `مرحباً مسارك، أستفسر عن حالة طلبي رقم ${orderCode} (${serviceTitle}) وما هي الخطوة القادمة؟`,
    openingClientMessageEn: `Hello Masarik, I am checking on order ${orderCode} (${serviceTitle}) and the next required step.`,
  };
}

export function detectUnresolvedPlaceholders(text: string): string[] {
  const matches = String(text || '').match(/\{[^{}\n]{1,40}\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

export interface SimulatedDraftQualityReport {
  charCount: number;
  wordCount: number;
  resolvedVarsCount: number;
  unresolvedTokens: string[];
  isClean: boolean;
}

export function evaluateSimulatedDraftQuality(
  rawTemplateText: string,
  scenario: SimulatedClientScenario
): { resolvedText: string; report: SimulatedDraftQualityReport } {
  const rawTokens = detectUnresolvedPlaceholders(rawTemplateText);
  const resolvedText = resolveQuickReplyTextPlaceholders(rawTemplateText, {
    clientName: scenario.clientName,
    orderCode: scenario.orderCode,
    serviceTitle: scenario.serviceTitle,
    stageLabel: scenario.stageLabel,
    phone: scenario.phone,
  });
  const unresolvedTokens = detectUnresolvedPlaceholders(resolvedText);
  const resolvedVarsCount = Math.max(0, rawTokens.length - unresolvedTokens.length);
  const trimmed = resolvedText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  return {
    resolvedText,
    report: {
      charCount: trimmed.length,
      wordCount,
      resolvedVarsCount,
      unresolvedTokens,
      isClean: trimmed.length > 0 && unresolvedTokens.length === 0,
    },
  };
}

export function buildSimulatedAutoReply(
  adminMessage: string,
  scenario: SimulatedClientScenario,
  lang: 'ar' | 'en' = 'ar'
): string {
  const lower = String(adminMessage || '').toLowerCase();

  if (/(جواز|أوضح|مستند|صورة|passport|photo|document|upload)/i.test(lower)) {
    return lang === 'en'
      ? `Thank you! I will upload a clearer photo for order ${scenario.orderCode} right away inside my portal.`
      : `شكراً جزيلاً! سأقوم برفع الصورة الواضحة فوراً عبر حسابي لطلب ${scenario.orderCode}، هل أحتاج لرفع مرفق آخر؟`;
  }

  if (/(موعد|تساهيل|جامكا|بصمة|tasheer|gamca|appointment)/i.test(lower)) {
    return lang === 'en'
      ? 'Got it, thank you for confirming the appointment. Do I need to bring the original passport and printed slip?'
      : 'ممتاز، تم استلام تفاصيل الموعد. هل المطلوب إحضار أصل الجواز وإيصال الحجز مطبوعاً فقط؟';
  }

  if (/(تأشيرة|صدرت|جاهز|إصدار|pdf|visa|issued|ready|completed|مكتمل)/i.test(lower)) {
    return lang === 'en'
      ? `Wonderful news! I received the update for ${scenario.orderCode} and I can see the PDF file clearly.`
      : `بشرى رائعة، جزاكم الله خيراً! وصلني التحديث الخاص بطلب ${scenario.orderCode} وسأقوم بتحميل ملف التأشيرة الآن.`;
  }

  if (/(سداد|دفع|رسوم|انستاباي|تحويل|payment|fee|instapay)/i.test(lower)) {
    return lang === 'en'
      ? 'Thanks for the payment details. Once I transfer the fee, should I upload the receipt here?'
      : 'شكراً لتوضيح بيانات السداد، بمجرد التحويل سأرفق صورة إيصال الدفع في المحادثة للتأكيد.';
  }

  return lang === 'en'
    ? `Thank you for the quick reply regarding ${scenario.orderCode}. Everything is clear!`
    : `شكراً جزيلاً على سرعة الاستجابة بخصوص طلب ${scenario.orderCode}، كل التفاصيل واضحة الآن.`;
}
