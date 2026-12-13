import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Palette,
  Plus,
  Save,
  Settings,
  Shield,
  Sliders,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAdmin } from '../contexts/AdminContext';
import { TravelRepository, getLocalizedTravelContent } from '../data/travelData';
import {
  AdminPermission,
  FeatureVisibilitySettings,
  HomeServiceOverride,
  PersonalBackdropTheme,
  SubAdminAccount,
} from '../types/travel';
import {
  DEFAULT_FEATURE_VISIBILITY,
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  DEFAULT_PRIMARY_DRIVE_WEBAPP_URL,
  DEFAULT_SITE_CONFIG,
  RetentionDaysOption,
  SiteConfig,
  mergeFeatureVisibility,
  sanitizeHexColor,
  saveSiteConfigToCloudStrict,
  useSiteConfig,
} from '../utils/siteConfigStore';
import {
  addCmsCustomItem,
  deleteCmsCustomItem,
  useCmsState,
} from '../utils/cmsStore';
import {
  ALL_ADMIN_PERMISSIONS,
  ADMIN_AUTH_UPDATED_EVENT,
  PERMISSION_LABELS,
  createSubAdmin,
  deleteSubAdmin,
  getSubAdmins,
  syncSuperAdminEmailCloud,
  updateSubAdminAccountDetails,
} from '../utils/adminAuthStore';
import {
  exportAllDataBackupJson,
  updateAdminPin,
  verifyAdminPin,
} from '../utils/travelerStore';

interface SuperAdminControlCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ControlCardId =
  | 'texts_services'
  | 'permissions_visibility'
  | 'accounts_security'
  | 'cloud_integrations'
  | 'brand_identity_contact';

const INITIAL_COLLAPSED_CARDS: Record<ControlCardId, boolean> = {
  texts_services: false,
  permissions_visibility: false,
  accounts_security: false,
  cloud_integrations: false,
  brand_identity_contact: false,
};

const VISIBILITY_META: {
  key: keyof FeatureVisibilitySettings;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}[] = [
  {
    key: 'showAnnouncementsBanner',
    labelAr: 'شريط الإعلانات العلوي',
    labelEn: 'Top Announcement Banner',
    descAr: 'إظهار الشريط الإعلاني أعلى الهيدر عند تفعيله.',
    descEn: 'Display the live top alert bar above navigation when enabled.',
  },
  {
    key: 'showOffersSection',
    labelAr: 'قسم أحدث العروض والباقات السياحية',
    labelEn: 'Latest Tourism Offers Showcase',
    descAr: 'إظهار بطاقات العروض الترويجية التفاعلية في الصفحة الرئيسية.',
    descEn: 'Show interactive promotional tourism packages on the homepage.',
  },
  {
    key: 'showStepsSection',
    labelAr: 'قسم كيف ننجز معاملتك في 3 خطوات',
    labelEn: '3-Step Workflow Section',
    descAr: 'عرض خطوات العمل الواضحة للعملاء في الصفحة الرئيسية.',
    descEn: 'Display the clear 3-step execution timeline for clients.',
  },
  {
    key: 'showQuickLookup',
    labelAr: 'متابعة حالة الطلب بالكود',
    labelEn: 'Order Code Quick Lookup',
    descAr: 'إظهار مربع استعلام العميل عن حالة طلبه بكود الـ 4 أرقام.',
    descEn: 'Allow clients to track live visa status using their 4-digit order code.',
  },
  {
    key: 'showServicesSection',
    labelAr: 'شبكة الخدمات المعتمدة الرئيسية',
    labelEn: 'Certified Services Grid',
    descAr: 'إظهار بطاقات الخدمات الرئيسية وأسعارها بالصفحة الرئيسية.',
    descEn: 'Show the core certified services grid on the homepage.',
  },
  {
    key: 'showInteractiveGuide',
    labelAr: 'الدليل التفاعلي لرحلة العميل',
    labelEn: 'Interactive Travel Guide',
    descAr: 'إظهار دليل تجهيز الأوراق والمراحل التفاعلي.',
    descEn: 'Display the interactive document checklist & guide.',
  },
  {
    key: 'showTravelerTools',
    labelAr: 'أدوات المسافر الذكية وفحص الجواز بالذكاء الاصطناعي',
    labelEn: 'Traveler Smart Tools & AI Passport Scanner',
    descAr: 'إتاحة أدوات فحص صلاحية الجواز والباركود الذكي للزوار.',
    descEn: 'Enable AI passport clarity/expiry check and smart traveler tools.',
  },
  {
    key: 'showWhyChooseUs',
    labelAr: 'قسم لماذا مسارك للإنجاز السياحي',
    labelEn: 'Why Choose Masarik Section',
    descAr: 'إظهار مميزات الشركة واعتمادات الغرفة التجارية.',
    descEn: 'Show corporate credentials and trust highlights.',
  },
  {
    key: 'showFaqSection',
    labelAr: 'قسم الأسئلة الشائعة',
    labelEn: 'Frequently Asked Questions',
    descAr: 'إظهار قائمة الأسئلة والإجابات التفاعلية.',
    descEn: 'Display expandable FAQ items on the homepage.',
  },
  {
    key: 'showReviewsSection',
    labelAr: 'آراء وتقييمات العملاء',
    labelEn: 'Client Reviews & Testimonials',
    descAr: 'إظهار تقييمات المسافرين وتجاربهم.',
    descEn: 'Show verified traveler testimonials.',
  },
  {
    key: 'showB2cFeatures',
    labelAr: 'مميزات وباقات تأشيرات B2C',
    labelEn: 'B2C Visa Features & Alerts',
    descAr: 'إظهار باقات ومميزات العمرة والتأشيرات B2C في المنصة.',
    descEn: 'Enable B2C visa tracking & Umrah package features.',
  },
  {
    key: 'showLiveChatWidget',
    labelAr: 'أيقونة المحادثة الفورية والواتساب السريع',
    labelEn: 'Live Chat & Quick WhatsApp Widget',
    descAr: 'إظهار أدوات التواصل المباشر والدردشة الفورية.',
    descEn: 'Show instant messaging & WhatsApp floating actions.',
  },
];

export const SuperAdminControlCenterModal: React.FC<SuperAdminControlCenterModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { lang, isAr, dir, t } = useLanguage();
  const { isSuperAdmin } = useAdmin();
  const siteConfig = useSiteConfig();
  const cmsState = useCmsState();

  // Security Lock State — always resets to locked when modal opens
  const [isCenterUnlocked, setIsCenterUnlocked] = useState(false);
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [showUnlockPin, setShowUnlockPin] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // 5 Independent Collapsible Cards (non-nested, all collapsed by default)
  const [openCards, setOpenCards] = useState<Record<ControlCardId, boolean>>({
    ...INITIAL_COLLAPSED_CARDS,
  });

  // Draft Config mirrored from SiteConfig
  const [draft, setDraft] = useState<SiteConfig>(() => siteConfig);
  const [savingCard, setSavingCard] = useState<ControlCardId | null>(null);
  const [cardFeedback, setCardFeedback] = useState<
    Partial<Record<ControlCardId, { ok: boolean; text: string }>>
  >({});

  // Card 1: Custom Service add state
  const [newSvcTitleAr, setNewSvcTitleAr] = useState('');
  const [newSvcTitleEn, setNewSvcTitleEn] = useState('');
  const [newSvcBadgeAr, setNewSvcBadgeAr] = useState('');
  const [newSvcPriceAr, setNewSvcPriceAr] = useState('');
  const [newSvcFeaturesAr, setNewSvcFeaturesAr] = useState('');

  // Card 3: PIN & Sub-admins state with Eye toggles
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [confirmPinDraft, setConfirmPinDraft] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [subAdmins, setSubAdmins] = useState<SubAdminAccount[]>(() => getSubAdmins());
  const [newSubName, setNewSubName] = useState('');
  const [newSubPin, setNewSubPin] = useState('');
  const [showNewSubPin, setShowNewSubPin] = useState(false);
  const [newSubPerms, setNewSubPerms] = useState<AdminPermission[]>([
    'manage_clients',
    'activate_otp',
  ]);
  const [subAdminFeedback, setSubAdminFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [revealedSubPins, setRevealedSubPins] = useState<Record<string, boolean>>({});
  const [subPinEdits, setSubPinEdits] = useState<Record<string, string>>({});
  const [subNameEdits, setSubNameEdits] = useState<Record<string, string>>({});

  // Card 4: Cloud Eye toggles + Drive endpoints
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [newDriveLabel, setNewDriveLabel] = useState('');
  const [newDriveUrl, setNewDriveUrl] = useState('');

  useEffect(() => {
    const syncSubs = () => setSubAdmins(getSubAdmins());
    window.addEventListener(ADMIN_AUTH_UPDATED_EVENT, syncSubs);
    return () => window.removeEventListener(ADMIN_AUTH_UPDATED_EVENT, syncSubs);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setIsCenterUnlocked(false);
      setUnlockPinInput('');
      setShowUnlockPin(false);
      setUnlockError('');
      setOpenCards({ ...INITIAL_COLLAPSED_CARDS });
      setDraft({ ...siteConfig });
      setCardFeedback({});
      setPinFeedback(null);
      setSubAdminFeedback(null);
      setSubAdmins(getSubAdmins());
    }
  }, [isOpen, siteConfig]);

  if (!isOpen || !isSuperAdmin) return null;

  const arServices = getLocalizedTravelContent('ar').services;
  const enServices = getLocalizedTravelContent('en').services;
  const customHomeServices = cmsState.customItems.filter((it) => it.gridId === 'home-services');

  const toggleCard = (id: ControlCardId) => {
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleUnlockCenter = (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    if (verifyAdminPin(unlockPinInput.trim())) {
      setIsCenterUnlocked(true);
      setUnlockPinInput('');
    } else {
      setUnlockError(
        t('الرمز السري للمدير العام غير صحيح.', 'Incorrect General Manager PIN.')
      );
    }
  };

  const saveCardConfig = async (
    cardId: ControlCardId,
    partial: Partial<SiteConfig>,
    afterSave?: () => Promise<void> | void
  ) => {
    if (!isCenterUnlocked || savingCard) return;
    setSavingCard(cardId);
    setCardFeedback((prev) => ({ ...prev, [cardId]: undefined }));
    try {
      const res = await saveSiteConfigToCloudStrict(partial);
      if (afterSave) {
        await afterSave();
      }
      setCardFeedback((prev) => ({
        ...prev,
        [cardId]: res.ok
          ? {
              ok: true,
              text: t(
                'تم حفظ التعديلات في قاعدة البيانات السحابية وتطبيقها فوراً ✅',
                'Changes saved to Firestore cloud & applied live immediately ✅'
              ),
            }
          : {
              ok: false,
              text: t(
                'تم الحفظ محلياً؛ يرجى التحقق من اتصال السحابة للمزامنة الفورية.',
                'Saved locally; verify cloud connection to sync.'
              ),
            },
      }));
    } finally {
      setSavingCard(null);
    }
  };

  const updateServiceOverride = (
    serviceId: string,
    patch: Partial<HomeServiceOverride>
  ) => {
    setDraft((prev) => ({
      ...prev,
      homeServicesOverrides: {
        ...(prev.homeServicesOverrides || {}),
        [serviceId]: {
          ...(prev.homeServicesOverrides?.[serviceId] || {}),
          ...patch,
        },
      },
    }));
  };

  const handleAddCustomHomeService = () => {
    if (!isCenterUnlocked || !newSvcTitleAr.trim()) return;
    const featuresList = newSvcFeaturesAr
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    addCmsCustomItem({
      gridId: 'home-services',
      categoryId: 'visa-tasheel',
      titleAr: newSvcTitleAr.trim(),
      titleEn: newSvcTitleEn.trim() || newSvcTitleAr.trim(),
      badgeAr: newSvcBadgeAr.trim() || 'خدمة جديدة',
      badgeEn: newSvcBadgeAr.trim() || 'New Service',
      priceOfferAr: newSvcPriceAr.trim() || 'حسب الطلب',
      priceOfferEn: newSvcPriceAr.trim() || 'On Request',
      featuresAr:
        featuresList.length > 0
          ? featuresList
          : ['إنجاز رسمي وسريع عبر فريق مسارك للإنجاز السياحي'],
      featuresEn:
        featuresList.length > 0
          ? featuresList
          : ['Fast official processing via Masarik Tourism team'],
    });
    setNewSvcTitleAr('');
    setNewSvcTitleEn('');
    setNewSvcBadgeAr('');
    setNewSvcPriceAr('');
    setNewSvcFeaturesAr('');
  };

  const handleChangeMasterPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCenterUnlocked) return;
    setPinFeedback(null);
    if (newPinDraft.trim() !== confirmPinDraft.trim()) {
      setPinFeedback({
        ok: false,
        text: t('الرمز الجديد وتأكيده غير متطابقين.', 'New PIN and confirmation do not match.'),
      });
      return;
    }
    const res = updateAdminPin(currentPinDraft, newPinDraft, lang);
    if (!res.ok) {
      setPinFeedback({
        ok: false,
        text: res.error || t('تعذر تحديث الرمز السري.', 'Could not update PIN.'),
      });
      return;
    }
    setCurrentPinDraft('');
    setNewPinDraft('');
    setConfirmPinDraft('');
    setPinFeedback({
      ok: true,
      text: t('تم تحديث الرمز السري للمدير العام ومزامنته سحابياً ✅', 'GM PIN updated & synced ✅'),
    });
  };

  const handleCreateSubAdmin = () => {
    if (!isCenterUnlocked) return;
    const res = createSubAdmin(newSubName, newSubPin, newSubPerms, lang);
    if (!res.ok) {
      setSubAdminFeedback({ ok: false, text: res.error || 'Error' });
      return;
    }
    setNewSubName('');
    setNewSubPin('');
    setSubAdmins(getSubAdmins());
    setSubAdminFeedback({
      ok: true,
      text: t('تم إضافة حساب المشرف الفرعي بنجاح ✅', 'Sub-admin account added ✅'),
    });
  };

  const handleSaveSubAdminRow = (sa: SubAdminAccount, nextPerms?: AdminPermission[]) => {
    if (!isCenterUnlocked) return;
    const res = updateSubAdminAccountDetails(sa.id, {
      name: subNameEdits[sa.id] ?? sa.name,
      pin: subPinEdits[sa.id] ?? sa.pin,
      permissions: nextPerms ?? sa.permissions,
    });
    if (!res.ok) {
      setSubAdminFeedback({ ok: false, text: res.error || 'Error' });
      return;
    }
    setSubAdmins(res.list);
    setSubAdminFeedback({
      ok: true,
      text: t(`تم تحديث بيانات المشرف (${subNameEdits[sa.id] ?? sa.name}) ✅`, 'Sub-admin updated ✅'),
    });
  };

  const handleExportBackup = () => {
    const json = exportAllDataBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `masarik-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderCardSaveFooter = (
    cardId: ControlCardId,
    onSaveClick: () => void
  ) => {
    const fb = cardFeedback[cardId];
    const isThisSaving = savingCard === cardId;
    return (
      <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5 bg-slate-50/90 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3 rounded-b-2xl">
        {fb && (
          <div
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              fb.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {fb.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{fb.text}</span>
          </div>
        )}
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!isCenterUnlocked || isThisSaving}
            onClick={onSaveClick}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer transition whitespace-nowrap"
          >
            {isThisSaving ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Save className="w-4 h-4 shrink-0" />
            )}
            <span>{t('💾 حفظ التعديلات وتطبيقها فوراً', '💾 Save & Apply Changes Immediately')}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        dir={dir}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('مركز التحكم والإعدادات الشاملة', 'Super Admin Control Center')}
        className="bg-[#F8FAFC] rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col border-2 border-[#C6A052] shadow-2xl overflow-hidden text-start"
      >
        {/* Top Modal Header */}
        <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b-2 border-[#C6A052]/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/70 text-[#E5C887] flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black text-white truncate">
                {t(
                  '⚙️ مركز التحكم والإعدادات الشاملة للمدير العام',
                  '⚙️ Super Admin Control Center'
                )}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {t(
                  'إدارة كاملة للمحتوى، الصلاحيات، الحسابات، مفاتيح السحابة، والهوية البصرية دون الحاجة للأكواد',
                  'No-code complete administration of homepage content, permissions, accounts, cloud keys & brand identity'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
            aria-label={t('إغلاق', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4">
          {/* Top Security Lock Bar */}
          <div
            className={`rounded-2xl border-2 p-4 transition ${
              isCenterUnlocked
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-amber-50 border-[#C6A052]'
            }`}
          >
            {isCenterUnlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Unlock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-emerald-950">
                      {t('قفل الحماية الأمني مفتوح الآن ✅', 'Security Lock Unlocked ✅')}
                    </h3>
                    <p className="text-[11px] text-emerald-800">
                      {t(
                        'يمكنك فتح أي بطاقة إعدادات أدناه وتعديلها وحفظها مباشرة في السحابة.',
                        'Expand any independent card below to edit & publish changes live.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCenterUnlocked(false)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t('إعادة قفل الحماية', 'Lock Settings')}</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleUnlockCenter}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438]">
                      {t(
                        '🔒 قفل الحماية الأمني نشط — التعديلات محمية بكلمة سر المدير العام',
                        '🔒 Security Lock Active — Enter General Manager PIN to Unlock Edits'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      {t(
                        'لحماية إعدادات المنصة ومفاتيح الربط السحابي، أدخل الرمز السري للمدير العام لفتح التحرير.',
                        'All modifications & cloud keys are protected until you verify the General Manager PIN.'
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative">
                    <input
                      type={showUnlockPin ? 'text' : 'password'}
                      value={unlockPinInput}
                      onChange={(e) => setUnlockPinInput(e.target.value)}
                      placeholder={t('الرمز السري للمدير العام', 'General Manager PIN')}
                      dir="ltr"
                      className="ps-3 pe-9 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F2438] w-48"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUnlockPin((v) => !v)}
                      className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                      aria-label={t('إظهار أو إخفاء الرمز', 'Toggle PIN visibility')}
                    >
                      {showUnlockPin ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{t('فتح القفل الأمني', 'Unlock Center')}</span>
                  </button>
                </div>
              </form>
            )}

            {unlockError && (
              <p className="text-xs font-bold text-red-700 mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{unlockError}</span>
              </p>
            )}
          </div>

          {/* 5 Independent Non-Nested Collapsible Cards */}
          <fieldset
            disabled={!isCenterUnlocked}
            className="space-y-3.5 disabled:opacity-70"
          >
            {/* ================================================================= */}
            {/* CARD 1: HOMEPAGE TEXTS, SECTIONS & SERVICES                       */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleCard('texts_services')}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                    <FileText className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                      {t(
                        '1. إدارة نصوص الصفحة الرئيسية والأقسام والخدمات',
                        '1. Homepage Texts, Sections & Services Manager'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t(
                        'تعديل العنوان الترويجي، إخفاء أو تعديل أسعار الخدمات الأساسية، وإضافة خدمات جديدة',
                        'Edit hero copy, hide or customize service pricing, and add new homepage services'
                      )}
                    </p>
                  </div>
                </div>
                {openCards.texts_services ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {openCards.texts_services && (
                <div className="p-4 sm:p-5 border-t border-slate-200 space-y-4">
                  {/* Hero Subtitle */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('العنوان الترويجي بالصفحة الرئيسية (عربي)', 'Homepage Hero Subtitle (AR)')}
                      </label>
                      <input
                        type="text"
                        value={draft.heroHighlightAr}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, heroHighlightAr: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('العنوان الترويجي بالصفحة الرئيسية (إنجليزي)', 'Homepage Hero Subtitle (EN)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.heroHighlightEn}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, heroHighlightEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {/* Core Services Override Manager */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-black text-[#0F2438]">
                      {t(
                        'الخدمات الأساسية في الصفحة الرئيسية (تعديل الأسعار أو إخفاء قسم)',
                        'Core Homepage Services (Edit Prices, Badges, or Hide Card)'
                      )}
                    </h4>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
                      {arServices.map((svc, idx) => {
                        const enSvc = enServices[idx];
                        const ov = draft.homeServicesOverrides?.[svc.id] || {};
                        return (
                          <div
                            key={svc.id}
                            className={`rounded-xl border p-3 space-y-2 ${
                              ov.hidden
                                ? 'bg-slate-100 border-slate-300 opacity-75'
                                : 'bg-slate-50/70 border-slate-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-[#0F2438]">
                                {isAr ? svc.title : enSvc?.title || svc.title}
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(ov.hidden)}
                                  onChange={(e) =>
                                    updateServiceOverride(svc.id, { hidden: e.target.checked })
                                  }
                                  className="w-4 h-4 accent-[#0F2438]"
                                />
                                <span>{t('إخفاء هذه الخدمة', 'Hide Service')}</span>
                              </label>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                              <input
                                type="text"
                                value={ov.titleAr ?? ''}
                                onChange={(e) =>
                                  updateServiceOverride(svc.id, { titleAr: e.target.value })
                                }
                                placeholder={svc.title}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                              />
                              <input
                                type="text"
                                value={ov.badgeAr ?? ''}
                                onChange={(e) =>
                                  updateServiceOverride(svc.id, { badgeAr: e.target.value })
                                }
                                placeholder={svc.badge || t('الشارة', 'Badge')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                              />
                              <input
                                type="text"
                                value={ov.priceAr ?? ''}
                                onChange={(e) =>
                                  updateServiceOverride(svc.id, {
                                    priceAr: e.target.value,
                                    priceEn: e.target.value,
                                  })
                                }
                                placeholder={
                                  svc.speedBadge || t('السعر / سرعة الإنجاز', 'Price / Speed')
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Add Brand New Custom Service */}
                  <div className="rounded-2xl border border-dashed border-[#C6A052] bg-[#C6A052]/5 p-3.5 space-y-2.5">
                    <h4 className="text-xs font-black text-[#0F2438] flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-[#C6A052]" />
                      <span>{t('إضافة خدمة جديدة للصفحة الرئيسية', 'Add New Custom Homepage Service')}</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      <input
                        type="text"
                        value={newSvcTitleAr}
                        onChange={(e) => setNewSvcTitleAr(e.target.value)}
                        placeholder={t('اسم الخدمة (عربي) *', 'Service Name (AR) *')}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={newSvcTitleEn}
                        onChange={(e) => setNewSvcTitleEn(e.target.value)}
                        placeholder={t('اسم الخدمة (إنجليزي)', 'Service Name (EN)')}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        value={newSvcPriceAr}
                        onChange={(e) => setNewSvcPriceAr(e.target.value)}
                        placeholder={t('السعر أو المدة (مثال: 500 ج.م)', 'Price / Speed')}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomHomeService}
                        disabled={!newSvcTitleAr.trim()}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('إضافة الخدمة', 'Add Service')}</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={newSvcFeaturesAr}
                      onChange={(e) => setNewSvcFeaturesAr(e.target.value)}
                      placeholder={t('مميزات الخدمة (ميزة في كل سطر)...', 'Features (one per line)...')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2438]"
                    />

                    {customHomeServices.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <span className="text-[11px] font-bold text-slate-600 block">
                          {t(`الخدمات المضافة (${customHomeServices.length}):`, `Added Services (${customHomeServices.length}):`)}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {customHomeServices.map((item) => (
                            <div
                              key={item.id}
                              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#0F2438]"
                            >
                              <span>{isAr ? item.titleAr : item.titleEn}</span>
                              <button
                                type="button"
                                onClick={() => deleteCmsCustomItem(item.id)}
                                className="text-red-600 hover:text-red-800 cursor-pointer"
                                title={t('حذف الخدمة', 'Delete service')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {renderCardSaveFooter('texts_services', () =>
                    void saveCardConfig('texts_services', {
                      heroHighlightAr: draft.heroHighlightAr,
                      heroHighlightEn: draft.heroHighlightEn,
                      homeServicesOverrides: draft.homeServicesOverrides,
                    })
                  )}
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* CARD 2: PERMISSIONS & FEATURE VISIBILITY (PERSISTED IN FIRESTORE) */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleCard('permissions_visibility')}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <Sliders className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                      {t(
                        '2. إدارة الصلاحيات وإظهار / إخفاء الميزات والأقسام',
                        '2. Permissions & Feature Visibility Controls'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t(
                        'تحكم دائم في إظهار أو إخفاء أي قسم بالموقع والتطبيق — محفوظة في Firestore ولا تُعاد لضبط المصنع',
                        'Show or hide any site/app module permanently in Firestore without ever resetting'
                      )}
                    </p>
                  </div>
                </div>
                {openCards.permissions_visibility ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {openCards.permissions_visibility && (
                <div className="p-4 sm:p-5 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2 text-[11px] font-bold text-emerald-900">
                    <span>
                      {t(
                        '✅ تُحفظ هذه الصلاحيات بشكل دائم في قاعدة البيانات السحابية (site_config/general) حتى مع التحديث أو استعادة الإعدادات.',
                        '✅ Persisted permanently in Firestore (site_config/general) and preserved across updates & resets.'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          featureVisibility: { ...DEFAULT_FEATURE_VISIBILITY },
                        }))
                      }
                      className="text-[#0284C7] hover:underline cursor-pointer shrink-0"
                    >
                      {t('تفعيل جميع الأقسام', 'Enable All')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {VISIBILITY_META.map((item) => {
                      const enabled = mergeFeatureVisibility(draft.featureVisibility)[item.key];
                      return (
                        <label
                          key={item.key}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-2.5 cursor-pointer transition ${
                            enabled
                              ? 'bg-slate-50/70 border-emerald-200 hover:bg-emerald-50/40'
                              : 'bg-slate-100 border-slate-300 opacity-75'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-black text-[#0F2438] block">
                              {isAr ? item.labelAr : item.labelEn}
                            </span>
                            <span className="text-[10.5px] text-slate-500 block mt-0.5">
                              {isAr ? item.descAr : item.descEn}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                enabled
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {enabled ? t('ظاهر', 'Visible') : t('مخفي', 'Hidden')}
                            </span>
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  featureVisibility: {
                                    ...mergeFeatureVisibility(prev.featureVisibility),
                                    [item.key]: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 accent-[#0F2438] cursor-pointer"
                            />
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {renderCardSaveFooter('permissions_visibility', () =>
                    void saveCardConfig('permissions_visibility', {
                      featureVisibility: draft.featureVisibility,
                    })
                  )}
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* CARD 3: ACCOUNTS, SUB-ADMINS & PERSONAL EMAIL + EYE TOGGLES       */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleCard('accounts_security')}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#9E7B33] flex items-center justify-center shrink-0">
                    <Users className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                      {t(
                        '3. إدارة الحسابات والمشرفين الفرعيين وربط الإيميل الشخصي',
                        '3. Accounts, Sub-Admins & Personal Email Linking'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t(
                        'ربط الإيميل الشخصي للمدير العام، تغيير كلمة السر، وإدارة المشرفين مع زر العين لإظهار/إخفاء الكلمات السرية',
                        'Link personal GM email, rotate PINs, and manage sub-admins with password visibility Eye toggles'
                      )}
                    </p>
                  </div>
                </div>
                {openCards.accounts_security ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {openCards.accounts_security && (
                <div className="p-4 sm:p-5 border-t border-slate-200 space-y-5">
                  {/* Personal Email & Backdrop */}
                  <div className="rounded-xl border border-[#C6A052]/50 bg-[#C6A052]/5 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-black text-[#0F2438]">
                      <Mail className="w-4 h-4 text-[#C6A052]" />
                      <span>
                        {t(
                          'ربط الحساب الشخصي للمدير العام وخلفية الواجهة اليومية',
                          'Linked Personal Manager Email & Daily Backdrop'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {t('البريد الشخصي المرتبط', 'Personal Linked Email')}
                        </label>
                        <input
                          type="email"
                          dir="ltr"
                          value={draft.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, personalManagerEmail: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {t('اسم العرض بالحساب الشخصي', 'Personal Mode Title')}
                        </label>
                        <input
                          type="text"
                          value={draft.personalManagerName}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, personalManagerName: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {t('خلفية الواجهة الشخصية للمدير', 'Executive Backdrop Theme')}
                        </label>
                        <select
                          value={draft.personalBackdropTheme}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              personalBackdropTheme: e.target.value as PersonalBackdropTheme,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#0F2438]"
                        >
                          <option value="royal_navy">{t('أزرق ملكي فاخر', 'Royal Navy')}</option>
                          <option value="emerald_oasis">{t('زمردي هادئ', 'Emerald Oasis')}</option>
                          <option value="sunset_gold">{t('ذهبي دافئ', 'Sunset Gold')}</option>
                          <option value="slate_minimal">{t('رمادي تنفيذي داكن', 'Executive Slate')}</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Change GM PIN with Eye toggles */}
                  <form
                    onSubmit={handleChangeMasterPin}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                  >
                    <h4 className="text-xs font-black text-[#0F2438] flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-[#C6A052]" />
                      <span>{t('تغيير الرمز السري للمدير العام', 'Change General Manager PIN')}</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <div className="relative">
                        <input
                          type={showCurrentPin ? 'text' : 'password'}
                          dir="ltr"
                          value={currentPinDraft}
                          onChange={(e) => setCurrentPinDraft(e.target.value)}
                          placeholder={t('الرمز الحالي', 'Current PIN')}
                          className="w-full ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء الرمز الحالي', 'Toggle current PIN')}
                        >
                          {showCurrentPin ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type={showNewPin ? 'text' : 'password'}
                          dir="ltr"
                          value={newPinDraft}
                          onChange={(e) => setNewPinDraft(e.target.value)}
                          placeholder={t('الرمز الجديد', 'New PIN')}
                          className="w-full ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء الرمز الجديد', 'Toggle new PIN')}
                        >
                          {showNewPin ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type={showConfirmPin ? 'text' : 'password'}
                          dir="ltr"
                          value={confirmPinDraft}
                          onChange={(e) => setConfirmPinDraft(e.target.value)}
                          placeholder={t('تأكيد الرمز الجديد', 'Confirm PIN')}
                          className="w-full ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء التأكيد', 'Toggle confirm PIN')}
                        >
                          {showConfirmPin ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <button
                        type="submit"
                        className="px-3 py-2 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] font-black cursor-pointer"
                      >
                        {t('تحديث الرمز السري', 'Update PIN')}
                      </button>
                    </div>
                    {pinFeedback && (
                      <p
                        className={`text-[11px] font-bold ${
                          pinFeedback.ok ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {pinFeedback.text}
                      </p>
                    )}
                  </form>

                  {/* Sub-Admins Section with Eye Toggle on every row */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-[#0F2438] flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#0284C7]" />
                      <span>
                        {t(
                          `المشرفون الفرعيون (${subAdmins.length}) — مع زر العين لعرض/إخفاء كلمات المرور`,
                          `Sub-Admins (${subAdmins.length}) — With Password Eye Toggles`
                        )}
                      </span>
                    </h4>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <input
                          type="text"
                          value={newSubName}
                          onChange={(e) => setNewSubName(e.target.value)}
                          placeholder={t('اسم المشرف الجديد', 'New Sub-Admin Name')}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <div className="relative">
                          <input
                            type={showNewSubPin ? 'text' : 'password'}
                            dir="ltr"
                            value={newSubPin}
                            onChange={(e) => setNewSubPin(e.target.value)}
                            placeholder={t('الرمز السري (4+ أرقام)', 'PIN (4+ chars)')}
                            className="w-full ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewSubPin((v) => !v)}
                            className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                            aria-label={t('إظهار أو إخفاء الرمز', 'Toggle PIN visibility')}
                          >
                            {showNewSubPin ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleCreateSubAdmin}
                          className="px-3 py-2 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{t('إضافة مشرف فرعي', 'Add Sub-Admin')}</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {ALL_ADMIN_PERMISSIONS.map((perm) => (
                          <label
                            key={perm}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-[#0F2438] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={newSubPerms.includes(perm)}
                              onChange={(e) =>
                                setNewSubPerms((prev) =>
                                  e.target.checked
                                    ? [...prev, perm]
                                    : prev.filter((p) => p !== perm)
                                )
                              }
                              className="w-3.5 h-3.5 accent-[#0F2438]"
                            />
                            <span>{isAr ? PERMISSION_LABELS[perm].ar : PERMISSION_LABELS[perm].en}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {subAdminFeedback && (
                      <p
                        className={`text-xs font-bold ${
                          subAdminFeedback.ok ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {subAdminFeedback.text}
                      </p>
                    )}

                    <div className="space-y-2">
                      {subAdmins.map((sa) => {
                        const isRevealed = Boolean(revealedSubPins[sa.id]);
                        const nameVal = subNameEdits[sa.id] ?? sa.name;
                        const pinVal = subPinEdits[sa.id] ?? sa.pin;
                        return (
                          <div
                            key={sa.id}
                            className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                              <input
                                type="text"
                                value={nameVal}
                                onChange={(e) =>
                                  setSubNameEdits((prev) => ({
                                    ...prev,
                                    [sa.id]: e.target.value,
                                  }))
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-[#0F2438]"
                              />
                              <div className="relative">
                                <input
                                  type={isRevealed ? 'text' : 'password'}
                                  dir="ltr"
                                  value={pinVal}
                                  onChange={(e) =>
                                    setSubPinEdits((prev) => ({
                                      ...prev,
                                      [sa.id]: e.target.value,
                                    }))
                                  }
                                  className="w-full ps-2.5 pe-8 py-1.5 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedSubPins((prev) => ({
                                      ...prev,
                                      [sa.id]: !prev[sa.id],
                                    }))
                                  }
                                  className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                                  aria-label={t('إظهار أو إخفاء كلمة المرور', 'Show/hide password')}
                                >
                                  {isRevealed ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                              <div className="flex items-center gap-1.5 justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubAdminRow(sa)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black cursor-pointer"
                                >
                                  {t('حفظ المشرف', 'Save')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteSubAdmin(sa.id);
                                    setSubAdmins(getSubAdmins());
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 cursor-pointer"
                                  aria-label={t('حذف', 'Delete')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {ALL_ADMIN_PERMISSIONS.map((perm) => (
                                <label
                                  key={perm}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={sa.permissions.includes(perm)}
                                    onChange={(e) => {
                                      const nextPerms = e.target.checked
                                        ? [...sa.permissions, perm]
                                        : sa.permissions.filter((p) => p !== perm);
                                      handleSaveSubAdminRow(sa, nextPerms);
                                    }}
                                    className="w-3 h-3 accent-[#0F2438]"
                                  />
                                  <span>
                                    {isAr ? PERMISSION_LABELS[perm].ar : PERMISSION_LABELS[perm].en}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {renderCardSaveFooter('accounts_security', () =>
                    void saveCardConfig(
                      'accounts_security',
                      {
                        personalManagerEmail:
                          draft.personalManagerEmail?.trim() || DEFAULT_PERSONAL_MANAGER_EMAIL,
                        personalManagerName: draft.personalManagerName,
                        personalBackdropTheme: draft.personalBackdropTheme,
                      },
                      async () => {
                        await syncSuperAdminEmailCloud(
                          draft.personalManagerEmail?.trim() || DEFAULT_PERSONAL_MANAGER_EMAIL
                        );
                      }
                    )
                  )}
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* CARD 4: CLOUD INTEGRATIONS & GOOGLE KEYS (DRIVE, GEMINI, FCM)     */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleCard('cloud_integrations')}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                    <Cloud className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                      {t(
                        '4. إدارة مفاتيح الربط السحابي وأكواد جوجل والنسخ الاحتياطي',
                        '4. Cloud Connectors, Google Keys & Backups'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t(
                        'روابط Google Drive للمزامنة، مفتاح Google AI / Gemini، مفتاح الإشعارات VAPID، والنسخ الاحتياطي',
                        'Google Drive sync URLs, Gemini API key, Push VAPID key & backup archive'
                      )}
                    </p>
                  </div>
                </div>
                {openCards.cloud_integrations ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {openCards.cloud_integrations && (
                <div className="p-4 sm:p-5 border-t border-slate-200 space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1">
                      {t(
                        'رابط Google Drive Web App الرئيسي للمزامنة وحفظ المستندات',
                        'Primary Google Drive Web App URL'
                      )}
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={draft.primaryDriveWebAppUrl}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, primaryDriveWebAppUrl: e.target.value }))
                      }
                      placeholder={DEFAULT_PRIMARY_DRIVE_WEBAPP_URL}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                    />
                  </div>

                  {/* Additional Drive Endpoints */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <span className="font-black text-[#0F2438] block">
                      {t('روابط Google Drive إضافية (اختياري)', 'Additional Google Drive Endpoints')}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newDriveLabel}
                        onChange={(e) => setNewDriveLabel(e.target.value)}
                        placeholder={t('اسم التخزين (مثلاً: أرشيف الشنغن)', 'Storage Label')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="url"
                        dir="ltr"
                        value={newDriveUrl}
                        onChange={(e) => setNewDriveUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/..."
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newDriveUrl.trim().startsWith('https://')) return;
                          setDraft((prev) => ({
                            ...prev,
                            additionalDriveWebApps: [
                              ...(prev.additionalDriveWebApps || []),
                              {
                                id: `drv-${Date.now()}`,
                                label: newDriveLabel.trim() || 'Drive Extra',
                                url: newDriveUrl.trim(),
                                scope: 'all',
                                enabled: true,
                              },
                            ],
                          }));
                          setNewDriveLabel('');
                          setNewDriveUrl('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0F2438] text-[#E5C887] font-black cursor-pointer"
                      >
                        {t('إضافة رابط Drive', 'Add Drive Endpoint')}
                      </button>
                    </div>
                    {(draft.additionalDriveWebApps || []).map((ep) => (
                      <div
                        key={ep.id}
                        className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#0F2438] block truncate">{ep.label}</span>
                          <span className="text-[10.5px] font-mono text-slate-500 block truncate" dir="ltr">
                            {ep.url}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              additionalDriveWebApps: (prev.additionalDriveWebApps || []).filter(
                                (item) => item.id !== ep.id
                              ),
                            }))
                          }
                          className="text-red-600 hover:text-red-800 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Gemini + VAPID Keys */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('مفتاح Google AI Studio / Gemini API', 'Google AI Studio / Gemini API Key')}
                      </label>
                      <div className="relative">
                        <input
                          type={showGeminiKey ? 'text' : 'password'}
                          dir="ltr"
                          value={draft.geminiApiKey || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, geminiApiKey: e.target.value }))
                          }
                          placeholder="AIzaSy..."
                          className="w-full ps-3 pe-9 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowGeminiKey((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء المفتاح', 'Toggle Gemini Key')}
                        >
                          {showGeminiKey ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('مفتاح إشعارات FCM VAPID Key', 'Push Notifications FCM VAPID Key')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.fcmVapidKey || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, fcmVapidKey: e.target.value }))
                        }
                        placeholder="B..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {/* Retention + Backup JSON */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-700">
                        {t('الاحتفاظ بالمرفقات المكتملة:', 'Retention Window:')}
                      </span>
                      {([30, 60, 90] as RetentionDaysOption[]).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, retentionDays: days }))}
                          className={`px-3 py-1 rounded-lg font-black border cursor-pointer tabular-nums ${
                            draft.retentionDays === days
                              ? 'bg-[#0F2438] text-[#E5C887] border-[#0F2438]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {days} {t('يوم', 'd')}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('تصدير نسخة احتياطية كاملة (JSON)', 'Export Full JSON Backup')}</span>
                    </button>
                  </div>

                  {renderCardSaveFooter('cloud_integrations', () =>
                    void saveCardConfig('cloud_integrations', {
                      primaryDriveWebAppUrl: draft.primaryDriveWebAppUrl,
                      additionalDriveWebApps: draft.additionalDriveWebApps,
                      geminiApiKey: draft.geminiApiKey,
                      fcmVapidKey: draft.fcmVapidKey,
                      retentionDays: draft.retentionDays,
                    })
                  )}
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* CARD 5: BRAND IDENTITY, COLORS, LOGO & CONTACT / WHATSAPP         */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => toggleCard('brand_identity_contact')}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition cursor-pointer text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-[#C6A052]/50 text-[#0F2438] flex items-center justify-center shrink-0">
                    <Palette className="w-4.5 h-4.5 text-[#C6A052]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                      {t(
                        '5. إدارة الهوية البصرية والألوان والشعار وبيانات التواصل وأرقام الواتساب',
                        '5. Visual Brand Identity, Colors, Logo & WhatsApp Contacts'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t(
                        'الألوان الرئيسية والذهبية، رابط الشعار المخصص، أرقام الواتساب والاتصال، البريد الرسمي وساعات العمل',
                        'Brand colors, custom logo URL, WhatsApp & phone numbers, official email & working hours'
                      )}
                    </p>
                  </div>
                </div>
                {openCards.brand_identity_contact ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {openCards.brand_identity_contact && (
                <div className="p-4 sm:p-5 border-t border-slate-200 space-y-4 text-xs">
                  {/* Brand Colors & Logo */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('اللون الأساسي للمنصة', 'Brand Primary Color')}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={sanitizeHexColor(
                            draft.brandPrimaryColor,
                            DEFAULT_SITE_CONFIG.brandPrimaryColor
                          )}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, brandPrimaryColor: e.target.value }))
                          }
                          className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.brandPrimaryColor}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, brandPrimaryColor: e.target.value }))
                          }
                          className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('لون التمييز الثانوي (الذهبي)', 'Brand Accent Color')}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={sanitizeHexColor(
                            draft.brandAccentColor,
                            DEFAULT_SITE_CONFIG.brandAccentColor
                          )}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, brandAccentColor: e.target.value }))
                          }
                          className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.brandAccentColor}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, brandAccentColor: e.target.value }))
                          }
                          className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رابط الشعار المخصص (HTTPS اختياري)', 'Custom Logo URL (HTTPS optional)')}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={draft.brandLogoUrl || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, brandLogoUrl: e.target.value }))
                        }
                        placeholder={t('فارغ = الشعار الافتراضي المعتمد', 'Blank = default official logo')}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {/* Contact & WhatsApp Numbers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم الهاتف الرسمي للاتصال', 'Official Contact Phone')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.phoneNumber}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, phoneNumber: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم واتساب خدمة العملاء الرئيسي', 'Primary Support WhatsApp')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.whatsappNumber}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                        }
                        placeholder="201128440008"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم واتساب احتياطي / إضافي', 'Secondary WhatsApp (Optional)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.secondaryWhatsappNumber || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            secondaryWhatsappNumber: e.target.value,
                          }))
                        }
                        placeholder="201..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('البريد الإلكتروني الرسمي', 'Official Email')}
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        value={draft.officialEmail}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, officialEmail: e.target.value }))
                        }
                        placeholder={TravelRepository.OFFICIAL_EMAIL}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('ساعات العمل (عربي)', 'Working Hours (Arabic)')}
                      </label>
                      <input
                        type="text"
                        value={draft.workingHoursAr}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, workingHoursAr: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('ساعات العمل (إنجليزي)', 'Working Hours (English)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={draft.workingHoursEn}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, workingHoursEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {renderCardSaveFooter('brand_identity_contact', () =>
                    void saveCardConfig('brand_identity_contact', {
                      brandPrimaryColor: draft.brandPrimaryColor,
                      brandAccentColor: draft.brandAccentColor,
                      brandLogoUrl: draft.brandLogoUrl,
                      phoneNumber: draft.phoneNumber,
                      whatsappNumber: draft.whatsappNumber,
                      secondaryWhatsappNumber: draft.secondaryWhatsappNumber,
                      officialEmail: draft.officialEmail,
                      workingHoursAr: draft.workingHoursAr,
                      workingHoursEn: draft.workingHoursEn,
                    })
                  )}
                </div>
              )}
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  );
};
