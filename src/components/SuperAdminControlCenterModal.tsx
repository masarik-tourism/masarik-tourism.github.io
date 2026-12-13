import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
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
  Phone,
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
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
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

interface CategoryCardMeta {
  id: ControlCardId;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  iconBgCls: string;
  iconTextCls: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_CARDS: CategoryCardMeta[] = [
  {
    id: 'texts_services',
    titleAr: '1. نصوص الصفحة الرئيسية والأقسام والخدمات',
    titleEn: '1. Page Texts, Sections & Services',
    descAr:
      'تعديل العنوان الترويجي، إخفاء أو تعديل أسعار الخدمات الأساسية، وإضافة خدمات مخصصة جديدة بالصفحة الرئيسية.',
    descEn:
      'Edit hero text, customize or hide core services & pricing, and add brand-new homepage services.',
    iconBgCls: 'bg-sky-50 border-sky-200',
    iconTextCls: 'text-[#0284C7]',
    Icon: FileText,
  },
  {
    id: 'permissions_visibility',
    titleAr: '2. الصلاحيات وإظهار / إخفاء الميزات والأقسام',
    titleEn: '2. Permissions & Feature Visibility',
    descAr:
      'تحكم دائم في إظهار أو إخفاء أي قسم بالموقع والتطبيق — محفوظة في Firestore ولا تتأثر بالتحديثات.',
    descEn:
      'Show or hide any platform module permanently in Firestore without losing state across resets.',
    iconBgCls: 'bg-emerald-50 border-emerald-200',
    iconTextCls: 'text-emerald-700',
    Icon: Sliders,
  },
  {
    id: 'accounts_security',
    titleAr: '3. الحسابات والمشرفين والملف الشخصي للمدير العام',
    titleEn: '3. Accounts, Sub-Admins & GM Profile',
    descAr:
      'بيانات المدير العام المرتبطة (محمد يوسف - 01125002428)، تغيير الرمز السري، وإدارة المشرفين الفرعيين مع أزرار العين.',
    descEn:
      'Bound Super Admin profile, GM PIN rotation, and sub-admin permissions with password Eye toggles.',
    iconBgCls: 'bg-amber-50 border-amber-200',
    iconTextCls: 'text-[#9E7B33]',
    Icon: Users,
  },
  {
    id: 'cloud_integrations',
    titleAr: '4. مفاتيح الربط السحابي وتكاملات جوجل',
    titleEn: '4. Cloud Keys & Google Integrations',
    descAr:
      'روابط Google Drive للمزامنة، مفتاح Google AI / Gemini، مفتاح الإشعارات VAPID، وتصدير النسخ الاحتياطي.',
    descEn:
      'Google Drive Web App sync URLs, Gemini API key, FCM Push VAPID key, retention & JSON backup.',
    iconBgCls: 'bg-indigo-50 border-indigo-200',
    iconTextCls: 'text-indigo-700',
    Icon: Cloud,
  },
  {
    id: 'brand_identity_contact',
    titleAr: '5. الهوية البصرية والألوان وبيانات التواصل',
    titleEn: '5. Branding, Colors & Contact Info',
    descAr:
      'الألوان الرئيسية والذهبية، رابط الشعار المخصص، أرقام الواتساب والاتصال، البريد الرسمي وساعات العمل.',
    descEn:
      'Brand palette colors, custom logo URL, WhatsApp & phone contacts, official email & hours.',
    iconBgCls: 'bg-amber-50 border-[#C6A052]/50',
    iconTextCls: 'text-[#C6A052]',
    Icon: Palette,
  },
];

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

  // One-Click Edit Lock State (No PIN required when authenticated as Super Admin)
  const [isCenterUnlocked, setIsCenterUnlocked] = useState(false);

  // Active standalone floating modal (null = Main Control Center Hub)
  const [activeCategoryModal, setActiveCategoryModal] = useState<ControlCardId | null>(null);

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
      setActiveCategoryModal(null);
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

  const activeCategoryMeta = activeCategoryModal
    ? CATEGORY_CARDS.find((c) => c.id === activeCategoryModal) || null
    : null;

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

  const renderOneClickLockBar = (contextLabel?: string) => (
    <div
      className={`rounded-2xl border-2 px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 transition max-w-full overflow-x-hidden ${
        isCenterUnlocked
          ? 'bg-emerald-50 border-emerald-300'
          : 'bg-amber-50 border-[#C6A052]'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isCenterUnlocked ? 'bg-emerald-600 text-white' : 'bg-[#0F2438] text-[#E5C887]'
          }`}
        >
          {isCenterUnlocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-xs sm:text-sm font-black text-[#0F2438] break-words whitespace-normal">
            {isCenterUnlocked
              ? t('🔓 وضع التحرير مفتوح الآن — جميع التعديلات متاحة', '🔓 Edit Mode Unlocked — Ready to Modify')
              : t('🔒 وضع التحرير مقفول لتجنب التعديل بالخطأ', '🔒 Edit Lock Active — Safe Read-Only Mode')}
          </h3>
          <p className="text-[11px] text-slate-600 break-words whitespace-normal">
            {contextLabel ||
              (isCenterUnlocked
                ? t(
                    'يمكنك تعديل أي إعداد وحفظه مباشرة في قاعدة البيانات السحابية.',
                    'Modify any setting and save directly to Firestore cloud.'
                  )
                : t(
                    'اضغط على زر التبديل لفتح التحرير فوراً بضغطة واحدة دون الحاجة لإدخال أي رمز.',
                    'Tap the toggle once to unlock editing immediately with zero PIN required.'
                  ))}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsCenterUnlocked((v) => !v)}
        data-testid="control-center-lock-toggle-btn"
        className={`min-h-[38px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition shadow-xs ${
          isCenterUnlocked
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700'
            : 'bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] border border-[#0F2438]'
        }`}
      >
        {isCenterUnlocked ? <Unlock className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
        <span>
          {isCenterUnlocked
            ? t('🔓 مفتوح (اضغط للقفل)', '🔓 Unlocked')
            : t('🔒 مقفول (اضغط للفتح)', '🔒 Locked')}
        </span>
      </button>
    </div>
  );

  const handleSaveActiveModal = () => {
    if (!activeCategoryModal) return;
    if (activeCategoryModal === 'texts_services') {
      void saveCardConfig('texts_services', {
        heroHighlightAr: draft.heroHighlightAr,
        heroHighlightEn: draft.heroHighlightEn,
        homeServicesOverrides: draft.homeServicesOverrides,
      });
    } else if (activeCategoryModal === 'permissions_visibility') {
      void saveCardConfig('permissions_visibility', {
        featureVisibility: draft.featureVisibility,
      });
    } else if (activeCategoryModal === 'accounts_security') {
      const nextEmail = draft.personalManagerEmail?.trim() || DEFAULT_PERSONAL_MANAGER_EMAIL;
      const nextPhone = draft.personalManagerPhone?.trim() || SUPER_ADMIN_PRIMARY_PHONE;
      const nextName = draft.personalManagerName?.trim() || SUPER_ADMIN_DISPLAY_NAME;
      void saveCardConfig(
        'accounts_security',
        {
          personalManagerEmail: nextEmail,
          personalManagerName: nextName,
          personalManagerPhone: nextPhone,
          personalBackdropTheme: draft.personalBackdropTheme,
        },
        async () => {
          await syncSuperAdminEmailCloud(nextEmail, nextPhone);
        }
      );
    } else if (activeCategoryModal === 'cloud_integrations') {
      void saveCardConfig('cloud_integrations', {
        primaryDriveWebAppUrl: draft.primaryDriveWebAppUrl,
        additionalDriveWebApps: draft.additionalDriveWebApps,
        geminiApiKey: draft.geminiApiKey,
        fcmVapidKey: draft.fcmVapidKey,
        retentionDays: draft.retentionDays,
      });
    } else if (activeCategoryModal === 'brand_identity_contact') {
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
      });
    }
  };

  const DirectionArrow = isAr ? ArrowLeft : ArrowRight;
  const BackArrowIcon = isAr ? ArrowRight : ArrowLeft;

  // =========================================================================
  // VIEW 1: DEDICATED STANDALONE FLOATING MODAL FOR CHOSEN CATEGORY
  // =========================================================================
  if (activeCategoryModal && activeCategoryMeta) {
    const IconComp = activeCategoryMeta.Icon;
    const fb = cardFeedback[activeCategoryModal];
    const isThisSaving = savingCard === activeCategoryModal;

    return (
      <div
        className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150 overflow-x-hidden"
        onClick={onClose}
      >
        <div
          dir={dir}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? activeCategoryMeta.titleAr : activeCategoryMeta.titleEn}
          data-testid={`standalone-category-modal-${activeCategoryModal}`}
          className="bg-[#F8FAFC] rounded-3xl w-full max-w-4xl max-w-[calc(100vw-1rem)] max-h-[92vh] flex flex-col border-2 border-[#C6A052] shadow-2xl overflow-hidden overflow-x-hidden text-start"
        >
          {/* Standalone Modal Header with Back Button + Title + Close */}
          <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white px-3.5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#C6A052]/60 shrink-0 max-w-full">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setActiveCategoryModal(null)}
                data-testid="back-to-control-center-btn"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[#E5C887] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <BackArrowIcon className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                  {t('رجوع لمركز التحكم', 'Back to Control Center')}
                </span>
              </button>

              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/70 text-[#E5C887] flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4" />
                </div>
                <h2 className="text-xs sm:text-base font-black text-white break-words whitespace-normal min-w-0">
                  {isAr ? activeCategoryMeta.titleAr : activeCategoryMeta.titleEn}
                </h2>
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

          {/* Top One-Click Security Lock Toggle Inside Standalone Modal */}
          <div className="px-3.5 sm:px-6 pt-3 pb-2 bg-white border-b border-slate-200 shrink-0 max-w-full overflow-x-hidden">
            {renderOneClickLockBar()}
          </div>

          {/* Scrollable Settings Body */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 min-w-0">
            <fieldset
              disabled={!isCenterUnlocked}
              className="space-y-4 disabled:opacity-75 min-w-0 max-w-full"
            >
              {/* 1. TEXTS, SECTIONS & SERVICES */}
              {activeCategoryModal === 'texts_services' && (
                <div className="space-y-4 text-xs min-w-0">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438] break-words whitespace-normal">
                      {t('نصوص الواجهة الرئيسية', 'Homepage Hero Copy')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('العنوان الترويجي بالصفحة الرئيسية (عربي)', 'Homepage Hero Subtitle (AR)')}
                        </label>
                        <input
                          type="text"
                          value={draft.heroHighlightAr}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, heroHighlightAr: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('العنوان الترويجي بالصفحة الرئيسية (إنجليزي)', 'Homepage Hero Subtitle (EN)')}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.heroHighlightEn}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, heroHighlightEn: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438] break-words whitespace-normal">
                      {t(
                        'الخدمات الأساسية في الصفحة الرئيسية (تعديل الأسعار أو إخفاء قسم)',
                        'Core Homepage Services (Edit Prices, Badges, or Hide Card)'
                      )}
                    </h4>
                    <div className="space-y-2.5">
                      {arServices.map((svc, idx) => {
                        const enSvc = enServices[idx];
                        const ov = draft.homeServicesOverrides?.[svc.id] || {};
                        return (
                          <div
                            key={svc.id}
                            className={`rounded-xl border p-3 space-y-2 min-w-0 ${
                              ov.hidden
                                ? 'bg-slate-100 border-slate-300 opacity-75'
                                : 'bg-slate-50/70 border-slate-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-[#0F2438] break-words whitespace-normal">
                                {isAr ? svc.title : enSvc?.title || svc.title}
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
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
                                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                              />
                              <input
                                type="text"
                                value={ov.badgeAr ?? ''}
                                onChange={(e) =>
                                  updateServiceOverride(svc.id, { badgeAr: e.target.value })
                                }
                                placeholder={svc.badge || t('الشارة', 'Badge')}
                                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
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
                                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-dashed border-[#C6A052] bg-[#C6A052]/5 p-4 space-y-2.5">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438] flex items-center gap-1.5 break-words">
                      <Plus className="w-4 h-4 text-[#C6A052] shrink-0" />
                      <span>{t('إضافة خدمة جديدة للصفحة الرئيسية', 'Add New Custom Homepage Service')}</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      <input
                        type="text"
                        value={newSvcTitleAr}
                        onChange={(e) => setNewSvcTitleAr(e.target.value)}
                        placeholder={t('اسم الخدمة (عربي) *', 'Service Name (AR) *')}
                        className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={newSvcTitleEn}
                        onChange={(e) => setNewSvcTitleEn(e.target.value)}
                        placeholder={t('اسم الخدمة (إنجليزي)', 'Service Name (EN)')}
                        className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        value={newSvcPriceAr}
                        onChange={(e) => setNewSvcPriceAr(e.target.value)}
                        placeholder={t('السعر أو المدة (مثال: 500 ج.م)', 'Price / Speed')}
                        className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomHomeService}
                        disabled={!newSvcTitleAr.trim()}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('إضافة الخدمة', 'Add Service')}</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={newSvcFeaturesAr}
                      onChange={(e) => setNewSvcFeaturesAr(e.target.value)}
                      placeholder={t('مميزات الخدمة (ميزة في كل سطر)...', 'Features (one per line)...')}
                      className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2438]"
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
                              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#0F2438] max-w-full"
                            >
                              <span className="break-words">{isAr ? item.titleAr : item.titleEn}</span>
                              <button
                                type="button"
                                onClick={() => deleteCmsCustomItem(item.id)}
                                className="text-red-600 hover:text-red-800 cursor-pointer shrink-0"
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
                </div>
              )}

              {/* 2. PERMISSIONS & FEATURE VISIBILITY */}
              {activeCategoryModal === 'permissions_visibility' && (
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 text-[11px] font-bold text-emerald-900">
                    <span className="break-words whitespace-normal min-w-0 flex-1">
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
                      className="text-[#0284C7] hover:underline cursor-pointer shrink-0 font-black"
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
                          className={`p-3.5 rounded-2xl border flex items-start justify-between gap-2.5 cursor-pointer transition min-w-0 ${
                            enabled
                              ? 'bg-white border-emerald-200 hover:bg-emerald-50/40'
                              : 'bg-slate-100 border-slate-300 opacity-75'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-black text-[#0F2438] block break-words whitespace-normal">
                              {isAr ? item.labelAr : item.labelEn}
                            </span>
                            <span className="text-[10.5px] text-slate-500 block mt-0.5 break-words whitespace-normal">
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
                </div>
              )}

              {/* 3. ACCOUNTS, SUB-ADMINS & SUPER ADMIN PROFILE */}
              {activeCategoryModal === 'accounts_security' && (
                <div className="space-y-4 min-w-0">
                  <div className="rounded-2xl border border-[#C6A052]/60 bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-black text-[#0F2438]">
                        <Mail className="w-4 h-4 text-[#C6A052] shrink-0" />
                        <span className="break-words whitespace-normal">
                          {t(
                            'بيانات حساب المدير العام المرتبط وخلفية الواجهة اليومية',
                            'Bound Primary Super Admin Profile & Executive Backdrop'
                          )}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10.5px] font-black">
                        {`${SUPER_ADMIN_DISPLAY_NAME} - ${SUPER_ADMIN_PRIMARY_PHONE}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      <div className="min-w-0">
                        <label className="block font-bold text-slate-700 mb-1 break-words">
                          {t('الاسم واللقب', 'Super Admin Name & Title')}
                        </label>
                        <input
                          type="text"
                          value={draft.personalManagerName || SUPER_ADMIN_DISPLAY_NAME}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, personalManagerName: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#0F2438]"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block font-bold text-slate-700 mb-1 break-words">
                          {t('الهاتف الرئيسي المرتبط', 'Primary Bound Phone')}
                        </label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-2.5 pointer-events-none" />
                          <input
                            type="text"
                            dir="ltr"
                            value={draft.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, personalManagerPhone: e.target.value }))
                            }
                            className="w-full min-w-0 ps-8 pe-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
                          />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <label className="block font-bold text-slate-700 mb-1 break-words">
                          {t('البريد الشخصي المرتبط', 'Personal Linked Email')}
                        </label>
                        <input
                          type="email"
                          dir="ltr"
                          value={draft.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, personalManagerEmail: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block font-bold text-slate-700 mb-1 break-words">
                          {t('خلفية الواجهة الشخصية', 'Executive Backdrop')}
                        </label>
                        <select
                          value={draft.personalBackdropTheme}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              personalBackdropTheme: e.target.value as PersonalBackdropTheme,
                            }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#0F2438]"
                        >
                          <option value="royal_navy">{t('أزرق ملكي فاخر', 'Royal Navy')}</option>
                          <option value="emerald_oasis">{t('زمردي هادئ', 'Emerald Oasis')}</option>
                          <option value="sunset_gold">{t('ذهبي دافئ', 'Sunset Gold')}</option>
                          <option value="slate_minimal">{t('رمادي تنفيذي داكن', 'Executive Slate')}</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleChangeMasterPin}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <h4 className="text-xs font-black text-[#0F2438] flex items-center gap-1.5 break-words">
                      <KeyRound className="w-4 h-4 text-[#C6A052] shrink-0" />
                      <span>{t('تغيير الرمز السري للمدير العام', 'Change General Manager PIN')}</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                      <div className="relative min-w-0">
                        <input
                          type={showCurrentPin ? 'text' : 'password'}
                          dir="ltr"
                          value={currentPinDraft}
                          onChange={(e) => setCurrentPinDraft(e.target.value)}
                          placeholder={t('الرمز الحالي', 'Current PIN')}
                          className="w-full min-w-0 ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء الرمز الحالي', 'Toggle current PIN')}
                        >
                          {showCurrentPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <div className="relative min-w-0">
                        <input
                          type={showNewPin ? 'text' : 'password'}
                          dir="ltr"
                          value={newPinDraft}
                          onChange={(e) => setNewPinDraft(e.target.value)}
                          placeholder={t('الرمز الجديد', 'New PIN')}
                          className="w-full min-w-0 ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء الرمز الجديد', 'Toggle new PIN')}
                        >
                          {showNewPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <div className="relative min-w-0">
                        <input
                          type={showConfirmPin ? 'text' : 'password'}
                          dir="ltr"
                          value={confirmPinDraft}
                          onChange={(e) => setConfirmPinDraft(e.target.value)}
                          placeholder={t('تأكيد الرمز الجديد', 'Confirm PIN')}
                          className="w-full min-w-0 ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPin((v) => !v)}
                          className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                          aria-label={t('إظهار أو إخفاء التأكيد', 'Toggle confirm PIN')}
                        >
                          {showConfirmPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                      <p className={`text-[11px] font-bold ${pinFeedback.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                        {pinFeedback.text}
                      </p>
                    )}
                  </form>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 className="text-xs font-black text-[#0F2438] flex items-center gap-1.5 break-words whitespace-normal">
                      <Shield className="w-4 h-4 text-[#0284C7] shrink-0" />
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
                          className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <div className="relative min-w-0">
                          <input
                            type={showNewSubPin ? 'text' : 'password'}
                            dir="ltr"
                            value={newSubPin}
                            onChange={(e) => setNewSubPin(e.target.value)}
                            placeholder={t('الرمز السري (4+ أرقام)', 'PIN (4+ chars)')}
                            className="w-full min-w-0 ps-3 pe-8 py-2 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewSubPin((v) => !v)}
                            className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                            aria-label={t('إظهار أو إخفاء الرمز', 'Toggle PIN visibility')}
                          >
                            {showNewSubPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleCreateSubAdmin}
                          className="px-3 py-2 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5 shrink-0" />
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
                      <p className={`text-xs font-bold ${subAdminFeedback.ok ? 'text-emerald-700' : 'text-red-700'}`}>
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
                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2"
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
                                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-[#0F2438]"
                              />
                              <div className="relative min-w-0">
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
                                  className="w-full min-w-0 ps-2.5 pe-8 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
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
                                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer"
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
                                  <span>{isAr ? PERMISSION_LABELS[perm].ar : PERMISSION_LABELS[perm].en}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. CLOUD INTEGRATIONS & GOOGLE KEYS */}
              {activeCategoryModal === 'cloud_integrations' && (
                <div className="space-y-4 text-xs min-w-0">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="min-w-0">
                      <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                        className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                      <span className="font-black text-[#0F2438] block break-words">
                        {t('روابط Google Drive إضافية (اختياري)', 'Additional Google Drive Endpoints')}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={newDriveLabel}
                          onChange={(e) => setNewDriveLabel(e.target.value)}
                          placeholder={t('اسم التخزين (مثلاً: أرشيف الشنغن)', 'Storage Label')}
                          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                        />
                        <input
                          type="url"
                          dir="ltr"
                          value={newDriveUrl}
                          onChange={(e) => setNewDriveUrl(e.target.value)}
                          placeholder="https://script.google.com/macros/s/..."
                          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2438]"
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
                          className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 min-w-0"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[#0F2438] block break-words">{ep.label}</span>
                            <span className="text-[10.5px] font-mono text-slate-500 block break-all" dir="ltr">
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
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('مفتاح Google AI Studio / Gemini API', 'Google AI Studio / Gemini API Key')}
                        </label>
                        <div className="relative min-w-0">
                          <input
                            type={showGeminiKey ? 'text' : 'password'}
                            dir="ltr"
                            value={draft.geminiApiKey || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, geminiApiKey: e.target.value }))
                            }
                            placeholder="AIzaSy..."
                            className="w-full min-w-0 ps-3 pe-9 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGeminiKey((v) => !v)}
                            className="absolute inset-y-0 end-2 flex items-center text-slate-500 hover:text-[#0F2438] cursor-pointer"
                            aria-label={t('إظهار أو إخفاء المفتاح', 'Toggle Gemini Key')}
                          >
                            {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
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
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('تصدير نسخة احتياطية كاملة (JSON)', 'Export Full JSON Backup')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. BRAND IDENTITY, COLORS & CONTACT INFO */}
              {activeCategoryModal === 'brand_identity_contact' && (
                <div className="space-y-4 text-xs min-w-0">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438] break-words">
                      {t('الهوية البصرية والألوان والشعار', 'Visual Identity, Colors & Logo')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                            className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white shrink-0"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={draft.brandPrimaryColor}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, brandPrimaryColor: e.target.value }))
                            }
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                            className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white shrink-0"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={draft.brandAccentColor}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, brandAccentColor: e.target.value }))
                            }
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                          className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438] break-words">
                      {t('أرقام الواتساب والاتصال والبريد الرسمي', 'WhatsApp, Phone & Official Email')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('رقم الهاتف الرسمي للاتصال', 'Official Contact Phone')}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.phoneNumber}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, phoneNumber: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-mono text-[#0F2438]"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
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
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('ساعات العمل (عربي)', 'Working Hours (Arabic)')}
                        </label>
                        <input
                          type="text"
                          value={draft.workingHoursAr}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, workingHoursAr: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block font-bold text-[#0F2438] mb-1 break-words">
                          {t('ساعات العمل (إنجليزي)', 'Working Hours (English)')}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={draft.workingHoursEn}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, workingHoursEn: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </fieldset>
          </div>

          {/* Sticky Bottom Save Bar */}
          <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 sm:px-6 py-3 space-y-2 max-w-full overflow-x-hidden">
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
                <span className="break-words whitespace-normal min-w-0">{fb.text}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveCategoryModal(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
              >
                <BackArrowIcon className="w-4 h-4 shrink-0" />
                <span>{t('رجوع لمركز التحكم', 'Back to Control Center')}</span>
              </button>

              <button
                type="button"
                disabled={!isCenterUnlocked || isThisSaving}
                onClick={handleSaveActiveModal}
                data-testid="standalone-modal-save-btn"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer transition"
              >
                {isThisSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Save className="w-4 h-4 shrink-0" />
                )}
                <span className="break-words">
                  {t('💾 حفظ التعديلات وتطبيقها فوراً', '💾 Save & Apply Changes Immediately')}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MAIN CONTROL CENTER HUB (5 CLEAN CLICKABLE ACTION CARDS)
  // =========================================================================
  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150 overflow-x-hidden"
      onClick={onClose}
    >
      <div
        dir={dir}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('مركز التحكم والإعدادات الشاملة', 'Super Admin Control Center')}
        data-testid="control-center-hub-modal"
        className="bg-[#F8FAFC] rounded-3xl w-full max-w-4xl max-w-[calc(100vw-1rem)] max-h-[92vh] flex flex-col border-2 border-[#C6A052] shadow-2xl overflow-hidden overflow-x-hidden text-start"
      >
        {/* Top Modal Header */}
        <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b-2 border-[#C6A052]/60 shrink-0 max-w-full">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/70 text-[#E5C887] flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-lg font-black text-white break-words whitespace-normal">
                {t(
                  '⚙️ مركز التحكم والإعدادات الشاملة للمدير العام',
                  '⚙️ Super Admin Control Center'
                )}
              </h2>
              <p className="text-[11px] text-slate-300 break-words whitespace-normal mt-0.5">
                {t(
                  `الحساب المرتبط: ${SUPER_ADMIN_DISPLAY_NAME} (${SUPER_ADMIN_PRIMARY_PHONE}) — اختر أي بطاقة لفتح إعداداتها في نافذة مستقلة`,
                  `Bound Account: ${SUPER_ADMIN_DISPLAY_NAME} (${SUPER_ADMIN_PRIMARY_PHONE}) — click any card to open its dedicated settings view`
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

        {/* Scrollable Body — Zero Accordions, Zero Horizontal Overflow */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 min-w-0">
          {/* Top One-Click Security Lock Toggle */}
          {renderOneClickLockBar()}

          {/* 5 Clean Clickable Action Cards */}
          <div className="grid grid-cols-1 gap-3 min-w-0 max-w-full">
            {CATEGORY_CARDS.map((card) => {
              const CardIcon = card.Icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveCategoryModal(card.id)}
                  data-testid={`control-card-${card.id}`}
                  className="w-full max-w-full min-w-0 bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#C6A052] rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition flex items-center justify-between gap-3 cursor-pointer text-start group"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.iconBgCls} ${card.iconTextCls}`}
                    >
                      <CardIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-xs sm:text-sm font-black text-[#0F2438] break-words whitespace-normal leading-snug">
                        {isAr ? card.titleAr : card.titleEn}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-slate-600 break-words whitespace-normal leading-relaxed">
                        {isAr ? card.descAr : card.descEn}
                      </p>
                    </div>
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-[#0F2438] text-[#0F2438] group-hover:text-[#E5C887] flex items-center justify-center shrink-0 transition">
                    <DirectionArrow className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
