import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Check,
  Star,
  Fingerprint,
  CreditCard,
  Plane,
  Award,
  FileText,
  Lock,
  Building2,
  Clock,
  Laptop,
  FileCheck2,
  ArrowLeft,
  ArrowRight,
  Hotel,
  Phone,
  Sparkles,
  Tag,
} from 'lucide-react';
import { getLocalizedTravelContent } from '../data/travelData';
import { dialPhoneNumber, openWhatsApp } from '../utils/communication';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { InteractiveGuide } from '../components/InteractiveGuide';
import { TravelerToolsSection } from '../components/TravelerToolsSection';
import { FAQAccordion } from '../components/FAQAccordion';
import { ServiceRequestModal } from '../components/ServiceRequestModal';
import masarikLogoImg from '../assets/images/masarik_logo.jpg';
import masarikHeroBgImg from '../assets/images/masarik_hero_bg.jpg';
import { useLanguage } from '../contexts/LanguageContext';
import { useSiteConfig } from '../utils/siteConfigStore';
import { CmsDynamicGridItems } from '../components/CmsDynamicGrid';
import { OfficialTrustFooter } from '../components/OfficialTrustFooter';
import { QuickOrderLookupCard } from '../components/QuickOrderLookupCard';
import { PromoOfferTheme } from '../types/travel';

interface HomeScreenProps {
  onNavigateToServices: () => void;
  onNavigateToContact: (serviceTitle?: string) => void;
  onOpenTravelerProfile: () => void;
  onSecretAdminTap?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateToServices,
  onOpenTravelerProfile,
  onSecretAdminTap,
}) => {
  const { lang, isAr, t } = useLanguage();
  const siteConfig = useSiteConfig();
  const localized = getLocalizedTravelContent(lang);
  const [logoError, setLogoError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalServiceTitle, setModalServiceTitle] = useState<string | undefined>(undefined);
  const [offerThemeFilter, setOfferThemeFilter] = useState<'all' | PromoOfferTheme>('all');

  const ForwardArrow = isAr ? ArrowLeft : ArrowRight;
  const visibility = siteConfig.featureVisibility;
  const primaryColor = siteConfig.brandPrimaryColor || '#0F2438';
  const accentColor = siteConfig.brandAccentColor || '#C6A052';
  const effectiveLogoSrc =
    !logoError && siteConfig.brandLogoUrl ? siteConfig.brandLogoUrl : masarikLogoImg;

  const activePromoOffers = useMemo(() => {
    const enabled = (siteConfig.promoOffers || []).filter((offer) => offer.active);
    if (offerThemeFilter === 'all') return enabled;
    return enabled.filter((offer) => offer.accentTheme === offerThemeFilter);
  }, [siteConfig.promoOffers, offerThemeFilter]);

  const visibleServices = useMemo(() => {
    const overrides = siteConfig.homeServicesOverrides || {};
    return localized.services
      .filter((svc) => !overrides[svc.id]?.hidden)
      .map((svc) => {
        const ov = overrides[svc.id];
        if (!ov) return svc;
        return {
          ...svc,
          title: (isAr ? ov.titleAr : ov.titleEn) || svc.title,
          badge: (isAr ? ov.badgeAr : ov.badgeEn) || svc.badge,
          speedBadge: (isAr ? ov.priceAr : ov.priceEn) || svc.speedBadge,
        };
      });
  }, [localized.services, siteConfig.homeServicesOverrides, isAr]);

  const workflowSteps = useMemo(
    () => [
      {
        num: '01',
        title: t('أرسل بياناتك أو صورة الجواز', 'Send Your Details or Passport'),
        description: t(
          'اختر الخدمة المطلوبة وارفع صورة جواز السفر عبر حسابك أو أرسلها مباشرة عبر واتساب في أقل من دقيقة.',
          'Select your service and upload your passport scan in your portal or via direct WhatsApp in under a minute.'
        ),
        icon: FileText,
      },
      {
        num: '02',
        title: t('التجهيز والمراجعة الفورية', 'Instant Review & Execution'),
        description: t(
          'يتولى فريق مسارك مراجعة الأوراق، سداد رسوم منصة إنجاز، وحجز المواعيد أو التذاكر بأعلى دقة.',
          'Our specialists verify your paperwork, process Enjaz fees, and book appointments or tickets with precision.'
        ),
        icon: Fingerprint,
      },
      {
        num: '03',
        title: t('استلم مستنداتك المعتمدة فوراً', 'Receive Verified Documents'),
        description: t(
          'تصلك التأشيرة والباركود وإيصالات الحجز الرسمية بصيغة PDF داخل حسابك وعلى واتساب مع تنبيهات لحظية.',
          'Download official PDFs, appointment barcodes, and receipts straight from your wallet and WhatsApp with live alerts.'
        ),
        icon: FileCheck2,
      },
    ],
    [t]
  );

  const handleOpenModal = (serviceTitle?: string) => {
    setModalServiceTitle(serviceTitle);
    setModalOpen(true);
  };

  const scrollToServiceCard = (serviceId: string) => {
    const target = document.getElementById(`service-${serviceId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const quickServices = [
    { id: 'tourist-visas', label: t('خدمات التأشيرات', 'Visa Services'), icon: FileText },
    { id: 'attestation-translation', label: t('تخليص الإجراءات والأوراق', 'Document Clearance'), icon: FileCheck2 },
    { id: 'flight-booking', label: t('حجز تذاكر الطيران', 'Flight Tickets'), icon: Plane },
    { id: 'hotel-booking', label: t('حجز الفنادق', 'Hotel Bookings'), icon: Hotel },
  ];

  const getServiceIcon = (id: string) => {
    switch (id) {
      case 'tasheer-vfs':
        return <Fingerprint className="w-5 h-5 text-[#0284C7]" />;
      case 'tourist-visas':
        return <FileText className="w-5 h-5 text-[#C6A052]" />;
      case 'flight-booking':
        return <Plane className="w-5 h-5 text-[#0284C7]" />;
      case 'hotel-booking':
        return <Hotel className="w-5 h-5 text-[#C6A052]" />;
      case 'attestation-translation':
        return <Award className="w-5 h-5 text-[#0284C7]" />;
      case 'enjaz-insurance':
        return <CreditCard className="w-5 h-5 text-[#C6A052]" />;
      default:
        return <FileCheck2 className="w-5 h-5 text-[#0284C7]" />;
    }
  };

  const getWhyIcon = (icon: string) => {
    switch (icon) {
      case 'clock-check':
        return <Clock className="w-6 h-6 text-[#0284C7]" />;
      case 'laptop':
        return <Laptop className="w-6 h-6 text-[#C6A052]" />;
      case 'shield-lock':
        return <Lock className="w-6 h-6 text-[#0284C7]" />;
      case 'award-check':
      default:
        return <Building2 className="w-6 h-6 text-[#C6A052]" />;
    }
  };

  const getOfferThemeStyles = (theme: PromoOfferTheme) => {
    switch (theme) {
      case 'emerald':
        return {
          card: 'border-emerald-200 hover:border-emerald-400 bg-white',
          badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          price: 'text-emerald-700',
        };
      case 'sky':
        return {
          card: 'border-sky-200 hover:border-sky-400 bg-white',
          badge: 'bg-sky-50 text-sky-900 border-sky-200',
          price: 'text-[#0284C7]',
        };
      case 'navy':
        return {
          card: 'border-[#0F2438]/25 hover:border-[#0F2438] bg-slate-50/70',
          badge: 'bg-[#0F2438] text-[#E5C887] border-[#0F2438]',
          price: 'text-[#0F2438]',
        };
      case 'gold':
      default:
        return {
          card: 'border-[#C6A052]/55 hover:border-[#C6A052] bg-[#FFFDF9]',
          badge: 'bg-[#C6A052]/15 text-[#7A5B1D] border-[#C6A052]/50',
          price: 'text-[#9E7B33]',
        };
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-16 text-[#0F2438]">
      {/* 1. Mobile & Desktop Responsive Hero Section */}
      <section
        className="relative overflow-hidden text-white border-b"
        style={{
          background: `linear-gradient(180deg, ${primaryColor} 0%, #163B65 55%, #0A1926 100%)`,
          borderColor: `${accentColor}66`,
        }}
      >
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20 mix-blend-luminosity"
          style={{ backgroundImage: `url(${masarikHeroBgImg}), url('./images/masarik_hero_bg.jpg')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1926] via-[#0F2438]/65 to-black/35" />

        <div className="relative max-w-5xl mx-auto px-4 pt-8 pb-12 sm:pt-12 sm:pb-16 text-center flex flex-col items-center">
          {/* Logo with verified seal (5 quick taps opens admin dashboard) */}
          <div
            onClick={onSecretAdminTap}
            className="relative mb-4 select-none cursor-default"
          >
            {!logoError ? (
              <img
                src={effectiveLogoSrc}
                onError={() => setLogoError(true)}
                alt={t('شعار مسارك للإنجاز السياحي', 'Masarik Tourism Logo')}
                referrerPolicy="no-referrer"
                className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full border-4 shadow-2xl object-cover bg-white"
                style={{ borderColor: accentColor }}
              />
            ) : (
              <div
                className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full border-4 bg-[#0F2438] flex items-center justify-center text-[#E5C887] shadow-2xl"
                style={{ borderColor: accentColor }}
              >
                <ShieldCheck className="w-10 h-10 sm:w-12 sm:h-12 text-[#E5C887]" />
              </div>
            )}
            <div
              className={`absolute -bottom-1 ${isAr ? '-left-1' : '-right-1'} bg-[#0F2438] text-[#E5C887] p-1.5 sm:p-2 rounded-full border-2 border-white ring-1 ring-[#C6A052]/70 shadow-lg flex items-center justify-center`}
              title={t('شركة معتمدة وموثقة - سجل تجاري 7839', 'Licensed & Verified - CR 7839')}
            >
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#E5C887] stroke-[2.25]" />
            </div>
          </div>

          {/* Main Title */}
          <h1 className="max-w-4xl mx-auto mb-1.5 sm:mb-2.5 text-center text-balance">
            <span
              data-admin-editable="home-hero-title"
              className="block text-[1.75rem] sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight"
            >
              {t('مسارك للإنجاز السياحي', 'Masarik Tourism LLC')}
            </span>
          </h1>

          {/* Hero Highlight Subtitle */}
          <p
            data-admin-editable="home-hero-subtitle"
            className="text-sm sm:text-lg md:text-2xl font-medium leading-snug max-w-2xl mx-auto mb-3 text-center text-balance"
            style={{ color: '#E5C887' }}
          >
            {isAr ? siteConfig.heroHighlightAr : siteConfig.heroHighlightEn}
          </p>

          {/* Concise two-line description */}
          <p
            data-admin-editable="home-hero-description"
            className="text-xs sm:text-sm md:text-base font-normal text-slate-200 max-w-xl mx-auto mb-5 sm:mb-6 leading-relaxed px-2"
          >
            {t(
              'شريكك الموثوق لإنجاز معاملات السفر والتأشيرات وحجوزات الطيران والفنادق بكل سهولة واحترافية أينما كنت.',
              'Complete visa files, VFS Tasheer bookings, Enjaz payments, flight & hotel reservations, and official document clearance online.'
            )}
          </p>

          {/* Action Buttons: Request + WhatsApp + Direct Call */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 w-full max-w-xl mx-auto mb-5 sm:mb-7">
            <button
              onClick={() => handleOpenModal()}
              style={{ backgroundColor: accentColor }}
              className="w-full sm:flex-1 min-h-[48px] px-5 hover:brightness-105 text-[#0A1926] rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <span>{t('اطلب خدمتك الآن', 'Request Service Now')}</span>
              <ForwardArrow className="w-4 h-4 text-[#0A1926]" />
            </button>

            <button
              onClick={() => openWhatsApp()}
              className="w-full sm:flex-1 min-h-[48px] px-5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              title={t('تواصل مباشر عبر واتساب', 'Direct WhatsApp Chat')}
            >
              <WhatsAppIcon className="w-5 h-5 shrink-0" variant="white" />
              <span>{t('واتساب مباشر', 'Direct WhatsApp')}</span>
            </button>

            <button
              type="button"
              onClick={() => dialPhoneNumber()}
              className="w-full sm:w-auto min-h-[48px] px-4 bg-white/10 hover:bg-white/20 text-white border border-white/25 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap tabular-nums"
              title={t(`اتصال هاتفي: ${siteConfig.phoneNumber}`, `Call ${siteConfig.phoneNumber}`)}
            >
              <Phone className="w-4 h-4 text-[#E5C887] shrink-0" />
              <span>{t('اتصال سريع', 'Call Us')}</span>
            </button>
          </div>

          {/* 4 Interactive Quick-Service Cards */}
          <div className="w-full max-w-4xl bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-2.5 sm:p-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
            {quickServices.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  href={`#service-${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToServiceCard(item.id);
                  }}
                  className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/15 active:bg-white/20 border border-white/12 hover:border-[#C6A052]/60 text-white transition-all active:scale-[0.98] cursor-pointer text-start"
                >
                  <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-[#E5C887] shrink-0" />
                    <span className="text-[11px] sm:text-xs font-bold leading-snug">
                      {item.label}
                    </span>
                  </span>
                  <ForwardArrow
                    className={`w-3.5 h-3.5 text-[#E5C887]/80 ${
                      isAr ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
                    } group-hover:text-[#E5C887] transition-transform shrink-0`}
                  />
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="max-w-5xl mx-auto px-4 -mt-6 relative z-10 space-y-10">
        {/* Commercial Registration Compact Overlapping Trust Card */}
        <div className="bg-white border border-[#C6A052]/60 rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 shadow-[0_8px_20px_rgba(0,0,0,0.08)] flex items-center justify-center gap-3 text-center">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#C6A052]/15 text-[#C6A052] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
            {localized.certificationTitle}
          </h2>
        </div>

        {/* Quick Public Order Status Lookup (Zero PII Leakage) */}
        {visibility.showQuickLookup && (
          <QuickOrderLookupCard onOpenTravelerProfile={onOpenTravelerProfile} />
        )}

        {/* Latest Interactive Tourism Offers & Packages Section */}
        {visibility.showOffersSection && (siteConfig.promoOffers || []).some((o) => o.active) && (
          <section className="space-y-4" aria-labelledby="promo-offers-heading">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C6A052] shrink-0" />
                  <h2 id="promo-offers-heading" className="text-lg sm:text-2xl font-black text-[#0F2438]">
                    {t('أحدث العروض والباقات السياحية', 'Latest Tourism Offers & Packages')}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {t(
                    'عروض محدثة لحظياً لباقات تساهيل، العمرة B2C، وتجهيز ملفات التأشيرات والطيران',
                    'Live-updated packages for VFS Tasheer, B2C Umrah, visa files & flights'
                  )}
                </p>
              </div>

              {/* Clean Interactive Category Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: t('كل العروض', 'All Offers') },
                    { id: 'gold', label: t('عروض VIP', 'VIP') },
                    { id: 'emerald', label: t('العمرة والسفر', 'Umrah') },
                    { id: 'sky', label: t('تأشيرات دولية', 'Visas') },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setOfferThemeFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap border ${
                      offerThemeFilter === chip.id
                        ? 'bg-[#0F2438] text-[#E5C887] border-[#0F2438]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {activePromoOffers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activePromoOffers.map((offer, idx) => {
                  const st = getOfferThemeStyles(offer.accentTheme);
                  const title = isAr ? offer.titleAr : offer.titleEn || offer.titleAr;
                  const subtitle = isAr ? offer.subtitleAr : offer.subtitleEn || offer.subtitleAr;
                  const badge = isAr ? offer.badgeAr : offer.badgeEn || offer.badgeAr;
                  const priceText = isAr ? offer.priceTextAr : offer.priceTextEn || offer.priceTextAr;
                  const ctaTitle =
                    (isAr ? offer.ctaServiceTitleAr : offer.ctaServiceTitleEn) || title;

                  return (
                    <div
                      key={offer.id}
                      className={`rounded-2xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 ${st.card} ${
                        idx === 0 && activePromoOffers.length % 3 === 1 ? 'md:col-span-3' : ''
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          {badge ? (
                            <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-black ${st.badge}`}>
                              {badge}
                            </span>
                          ) : (
                            <span />
                          )}
                          {priceText && (
                            <span className={`text-xs font-black flex items-center gap-1 ${st.price}`}>
                              <Tag className="w-3.5 h-3.5 shrink-0" />
                              <span>{priceText}</span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-base font-black text-[#0F2438] leading-snug">
                          {title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{subtitle}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(ctaTitle)}
                          className="flex-1 min-h-[42px] px-3.5 py-2 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        >
                          <span>{t('احجز العرض الآن', 'Book Offer')}</span>
                          <ForwardArrow className="w-3.5 h-3.5 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsApp(
                              isAr
                                ? `السلام عليكم، أود الاستفادة من العرض: ${title}`
                                : `Hello Masarik, I would like to book the offer: ${title}`
                            )
                          }
                          className="min-w-[42px] min-h-[42px] p-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl transition cursor-pointer flex items-center justify-center shrink-0"
                          title={t('استفسار واتساب عن العرض', 'WhatsApp Offer Inquiry')}
                          aria-label={title}
                        >
                          <WhatsAppIcon className="w-4 h-4" variant="white" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-xs font-bold text-slate-500">
                {t('لا توجد عروض مطابقة لهذا التصنيف حالياً.', 'No active offers match this category.')}
              </div>
            )}
          </section>
        )}

        {/* How We Complete Your Request in 3 Steps */}
        {visibility.showStepsSection && (
          <section
            aria-labelledby="steps-workflow-heading"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h2 id="steps-workflow-heading" className="text-lg sm:text-2xl font-black text-[#0F2438]">
                  {t('كيف ننجز معاملتك في 3 خطوات', 'How We Process Your Request in 3 Steps')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {t(
                    'مسار رقمي واضح وسريع من لحظة إرسال الأوراق وحتى استلام الوثائق المعتمدة',
                    'A transparent digital workflow from submission to verified PDF delivery'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => dialPhoneNumber()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-black flex items-center gap-1.5 cursor-pointer transition tabular-nums whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span dir="ltr">{siteConfig.phoneNumber}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openWhatsApp()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" variant="white" />
                  <span>{t('ابدأ عبر واتساب', 'Start on WhatsApp')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {workflowSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xl sm:text-2xl font-black text-[#C6A052] font-mono tabular-nums">
                          {step.num}
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#0F2438] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {step.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. Prominent Core Services Section */}
        {visibility.showServicesSection && (
          <section className="space-y-4" aria-labelledby="services-directory-heading">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 id="services-directory-heading" className="text-lg sm:text-2xl font-black text-[#0F2438]">
                  {t('خدماتنا المعتمدة والمتخصصة', 'Our Certified Services')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {t(
                    'خدمات التأشيرات، تخليص الإجراءات والأوراق، حجز تذاكر الطيران والفنادق بأعلى دقة واحترافية',
                    'Visas, document clearance, confirmed flight tickets & embassy-compliant hotels with precision'
                  )}
                </p>
              </div>
              <button
                onClick={onNavigateToServices}
                className="text-xs sm:text-sm font-bold text-[#0284C7] hover:text-[#0F2438] flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <span>{t('تصفح كافة الخدمات بالتفصيل', 'Browse All Services')}</span>
                <ForwardArrow className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5" data-admin-grid="home-services">
              {visibleServices.map((service) => (
                <div
                  key={service.id}
                  id={`service-${service.id}`}
                  data-admin-card="true"
                  data-admin-editable={`home-service-card-${service.id}`}
                  className="scroll-mt-24 bg-white border border-slate-200/90 hover:border-[#C6A052]/80 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-slate-200/80 group-hover:border-[#C6A052]/50 group-hover:bg-[#C6A052]/10 flex items-center justify-center transition-colors shrink-0">
                        {getServiceIcon(service.id)}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        {service.speedBadge && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-md">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{service.speedBadge}</span>
                          </span>
                        )}
                        {service.badge && (
                          <span className="text-[11px] font-black text-[#9E7B33]">
                            {service.badge}
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="text-[15px] sm:text-base font-black text-[#0F2438] mb-2.5 leading-snug">
                      {service.title}
                    </h3>

                    <ul className="space-y-2.5 mb-4">
                      {service.features.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-1" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    {service.requiredDocs && service.requiredDocs.length > 0 && (
                      <div className="mb-4 bg-[#FAF8F2] border border-[#E5C887]/75 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-black text-[#0F2438]">
                          <FileCheck2 className="w-3.5 h-3.5 text-[#9E7B33] shrink-0" />
                          <span>{t('المستندات المطلوبة:', 'Required Documents:')}</span>
                        </div>
                        <ul className="space-y-1">
                          {service.requiredDocs.map((req, idx) => (
                            <li key={idx} className="text-[11px] text-slate-700 flex items-start gap-1.5 leading-snug">
                              <span className="text-[#9E7B33] font-black shrink-0">•</span>
                              <span>{req}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 flex items-center gap-2.5">
                    <button
                      onClick={() => handleOpenModal(service.title)}
                      className="flex-1 min-h-[44px] py-2.5 px-4 bg-[#0F2438] hover:bg-[#163B65] text-white rounded-xl text-xs sm:text-[13px] font-black flex items-center justify-center gap-1.5 shadow-xs transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
                    >
                      <span>{t('اطلب الخدمة الآن', 'Request Service')}</span>
                    </button>

                    <button
                      onClick={() =>
                        openWhatsApp(
                          lang === 'en'
                            ? `Hello Masarik Tourism, I would like to inquire and request: ${service.title}.`
                            : `السلام عليكم، أود الاستفسار وطلب خدمة: ${service.title} من شركة مسارك للإنجاز السياحي.`
                        )
                      }
                      className="min-w-[44px] min-h-[44px] p-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl shadow-xs transition cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
                      title={t('طلب مباشر عبر واتساب', 'Direct WhatsApp Order')}
                      aria-label={`${t('طلب', 'Order')} ${service.title}`}
                    >
                      <WhatsAppIcon className="w-5 h-5" variant="white" />
                    </button>
                  </div>
                </div>
              ))}
              <CmsDynamicGridItems gridId="home-services" onRequestService={handleOpenModal} />
            </div>
          </section>
        )}

        {/* 3. Interactive Guide */}
        {visibility.showInteractiveGuide && (
          <InteractiveGuide onRequestModal={handleOpenModal} />
        )}

        {/* 3.5 Smart Traveler Tools */}
        {visibility.showTravelerTools && (
          <TravelerToolsSection onOpenTravelerProfile={onOpenTravelerProfile} />
        )}

        {/* 4. Why Choose Us */}
        {visibility.showWhyChooseUs && (
          <section className="space-y-4">
            <div className="text-center max-w-xl mx-auto">
              <h2 className="text-lg sm:text-2xl font-black text-[#0F2438]">
                {t('لماذا يختارنا العملاء؟', 'Why Travelers Choose Masarik?')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {t(
                  'أربع ركائز أساسية تضمن لك إنجاز التأشيرات وحجوزات السفر والمعاملات الرسمية بسهولة وأمان',
                  'Four core commitments ensuring smooth, secure visa processing and bookings'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {localized.whyChooseUs.map((item) => (
                <div
                  key={item.id}
                  data-admin-card="true"
                  data-admin-editable={`home-why-card-${item.id}`}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between text-start"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-4">
                      {getWhyIcon(item.icon)}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-[#0F2438] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. FAQ Accordion */}
        {visibility.showFaqSection && <FAQAccordion />}

        {/* 6. Customer Reviews */}
        {visibility.showReviewsSection && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#0F2438]">
                  {t('آراء وتقييمات عملائنا', 'Client Reviews & Testimonials')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    'تجارب حقيقية لعملاء تم إنجاز معاملاتهم عبر منصة مسارك',
                    'Verified experiences from travelers served through Masarik'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 text-[#C6A052]">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-[#C6A052]" />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {localized.reviews.map((rev) => (
                <div
                  key={rev.id}
                  data-admin-card="true"
                  data-admin-editable={`home-review-card-${rev.id}`}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs sm:text-sm font-bold text-[#0F2438]">
                        {rev.author}
                      </span>
                      <div className="flex text-[#C6A052]">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#C6A052]" />
                        ))}
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-400 mb-2 tabular-nums">
                      <span>{rev.tripType}</span>
                      <span className="mx-1.5">·</span>
                      <span>{t(`عام ${rev.year}`, rev.year)}</span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed italic">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Official Trust Footer */}
        <OfficialTrustFooter />
      </div>

      {/* Service Request Modal */}
      <ServiceRequestModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialServiceTitle={modalServiceTitle}
      />
    </div>
  );
};
