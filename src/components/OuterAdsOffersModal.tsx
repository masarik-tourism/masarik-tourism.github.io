import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Plus,
  Save,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  AnnouncementStyle,
  DEFAULT_PROMO_OFFERS,
  saveSiteConfigToCloudStrict,
  useSiteConfig,
} from '../utils/siteConfigStore';
import { PromoOfferItem, PromoOfferTheme } from '../types/travel';

interface OuterAdsOffersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OuterAdsOffersModal: React.FC<OuterAdsOffersModalProps> = ({ isOpen, onClose }) => {
  const { isAr, dir, t } = useLanguage();
  const siteConfig = useSiteConfig();

  const [announcementEnabled, setAnnouncementEnabled] = useState(siteConfig.announcementEnabled);
  const [announcementStyle, setAnnouncementStyle] = useState<AnnouncementStyle>(
    siteConfig.announcementStyle
  );
  const [announcementTextAr, setAnnouncementTextAr] = useState(siteConfig.announcementTextAr);
  const [announcementTextEn, setAnnouncementTextEn] = useState(siteConfig.announcementTextEn);
  const [offers, setOffers] = useState<PromoOfferItem[]>(siteConfig.promoOffers || []);

  // Add new offer form
  const [newTitleAr, setNewTitleAr] = useState('');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newSubtitleAr, setNewSubtitleAr] = useState('');
  const [newBadgeAr, setNewBadgeAr] = useState('');
  const [newPriceAr, setNewPriceAr] = useState('');
  const [newTheme, setNewTheme] = useState<PromoOfferTheme>('gold');

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAnnouncementEnabled(siteConfig.announcementEnabled);
      setAnnouncementStyle(siteConfig.announcementStyle);
      setAnnouncementTextAr(siteConfig.announcementTextAr);
      setAnnouncementTextEn(siteConfig.announcementTextEn);
      setOffers((siteConfig.promoOffers || []).map((o) => ({ ...o })));
      setFeedback(null);
    }
  }, [isOpen, siteConfig]);

  if (!isOpen) return null;

  const handleAddOffer = () => {
    const titleAr = newTitleAr.trim();
    if (!titleAr) return;
    const item: PromoOfferItem = {
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titleAr,
      titleEn: newTitleEn.trim() || titleAr,
      subtitleAr:
        newSubtitleAr.trim() ||
        'عرض حصري من شركة مسارك للإنجاز السياحي — تواصل معنا للاستفادة الفورية.',
      subtitleEn:
        newSubtitleAr.trim() ||
        'Exclusive offer by Masarik Tourism LLC — contact us now to book.',
      badgeAr: newBadgeAr.trim() || 'عرض خاص',
      badgeEn: newBadgeAr.trim() || 'Special Offer',
      priceTextAr: newPriceAr.trim() || 'حجز فوري',
      priceTextEn: newPriceAr.trim() || 'Instant Booking',
      accentTheme: newTheme,
      active: true,
      sortOrder: offers.length + 1,
      ctaServiceTitleAr: titleAr,
      ctaServiceTitleEn: newTitleEn.trim() || titleAr,
      updatedAt: new Date().toISOString(),
    };
    setOffers((prev) => [item, ...prev]);
    setNewTitleAr('');
    setNewTitleEn('');
    setNewSubtitleAr('');
    setNewBadgeAr('');
    setNewPriceAr('');
    setFeedback(null);
  };

  const handleToggleOffer = (id: string) => {
    setOffers((prev) =>
      prev.map((o) => (o.id === id ? { ...o, active: !o.active, updatedAt: new Date().toISOString() } : o))
    );
  };

  const handleUpdateOfferField = (
    id: string,
    field: keyof PromoOfferItem,
    value: string | PromoOfferTheme
  ) => {
    setOffers((prev) =>
      prev.map((o) => (o.id === id ? { ...o, [field]: value, updatedAt: new Date().toISOString() } : o))
    );
  };

  const handleDeleteOffer = (id: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== id));
  };

  const handleRestoreSampleOffers = () => {
    setOffers(DEFAULT_PROMO_OFFERS.map((o) => ({ ...o })));
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await saveSiteConfigToCloudStrict({
        announcementEnabled,
        announcementStyle,
        announcementTextAr,
        announcementTextEn,
        promoOffers: offers,
      });
      setFeedback(
        res.ok
          ? {
              ok: true,
              text: t(
                'تم حفظ ونشر الإعلانات والعروض لحظياً على الواجهة الرئيسية بنجاح ✅',
                'Ads & offers saved and published live to the homepage ✅'
              ),
            }
          : {
              ok: false,
              text: t(
                'تم الحفظ محلياً، يرجى التحقق من اتصال السحابة للمزامنة الفورية.',
                'Saved locally; check cloud connectivity to sync.'
              ),
            }
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        dir={dir}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('إدارة الإعلانات والعروض', 'Manage Ads & Offers')}
        className="bg-[#F8FAFC] rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col border-2 border-[#C6A052] shadow-2xl overflow-hidden text-start"
      >
        {/* Header */}
        <div className="bg-[#0A1926] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-[#C6A052]/40 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/60 text-[#E5C887] flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {t('📢 إدارة الإعلانات والعروض', '📢 Manage Ads & Offers')}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {t(
                  'تحكم فوري في شريط الإعلانات العلوي وبطاقات العروض السياحية بالصفحة الرئيسية',
                  'Real-time control over the top announcement banner & homepage offer cards'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t('إغلاق', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSaveAll} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* 1. Top Announcement Banner */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#0F2438]">
                  {t('1. شريط الإعلان الترويجي أعلى الموقع', '1. Top Announcement Banner')}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {t(
                    'يمكنك تفعيل أو إيقاف البانر العلوي وتغيير نصه ولونه لحظياً',
                    'Enable, pause, or customize the live top announcement bar'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementEnabled((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border cursor-pointer transition ${
                  announcementEnabled
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-slate-100 border-slate-300 text-slate-600'
                }`}
              >
                {announcementEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>
                  {announcementEnabled ? t('مفعّل الآن (ظاهر)', 'Active (Visible)') : t('متوقف (مخفي)', 'Paused (Hidden)')}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'gold', label: t('ذهبي مميز', 'Gold'), cls: 'bg-[#C6A052] text-[#0A1926]' },
                  { id: 'red', label: t('تنبيه عاجل', 'Urgent Red'), cls: 'bg-red-700 text-white' },
                  { id: 'green', label: t('إشعار أخضر', 'Green'), cls: 'bg-emerald-700 text-white' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnnouncementStyle(opt.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-black border-2 transition cursor-pointer ${opt.cls} ${
                    announcementStyle === opt.id
                      ? 'border-[#0F2438] ring-2 ring-[#0284C7]'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('نص الإعلان (عربي)', 'Banner Text (Arabic)')}
                </label>
                <input
                  type="text"
                  value={announcementTextAr}
                  onChange={(e) => setAnnouncementTextAr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('نص الإعلان (إنجليزي)', 'Banner Text (English)')}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={announcementTextEn}
                  onChange={(e) => setAnnouncementTextEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                />
              </div>
            </div>
          </div>

          {/* 2. Add New Offer Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C6A052]" />
                <h3 className="text-sm font-black text-[#0F2438]">
                  {t('2. إضافة عرض أو باقة سياحية جديدة', '2. Add New Tourism Offer or Package')}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleRestoreSampleOffers}
                className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
              >
                {t('استعادة الباقات الافتراضية', 'Load Sample Offers')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <input
                type="text"
                value={newTitleAr}
                onChange={(e) => setNewTitleAr(e.target.value)}
                placeholder={t('عنوان العرض (عربي) *', 'Offer Title (AR) *')}
                className="px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
              />
              <input
                type="text"
                dir="ltr"
                value={newTitleEn}
                onChange={(e) => setNewTitleEn(e.target.value)}
                placeholder={t('عنوان العرض (إنجليزي)', 'Offer Title (EN)')}
                className="px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
              />
              <input
                type="text"
                value={newPriceAr}
                onChange={(e) => setNewPriceAr(e.target.value)}
                placeholder={t('السعر أو الميزة (مثل: خصم 15%)', 'Price / Tag (e.g. 15% Off)')}
                className="px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
              />
              <input
                type="text"
                value={newBadgeAr}
                onChange={(e) => setNewBadgeAr(e.target.value)}
                placeholder={t('شارة العرض (مثل: الأكثر طلباً)', 'Badge (e.g. Hot Deal)')}
                className="px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
              />
              <select
                value={newTheme}
                onChange={(e) => setNewTheme(e.target.value as PromoOfferTheme)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold"
              >
                <option value="gold">{t('لون ذهبي VIP', 'Gold VIP Theme')}</option>
                <option value="emerald">{t('لون أخضر (عمرة وسفر)', 'Emerald (Umrah)')}</option>
                <option value="sky">{t('لون أزرق (تأشيرات)', 'Sky Blue (Visas)')}</option>
                <option value="navy">{t('لون كحلي رسمي', 'Royal Navy')}</option>
              </select>
              <button
                type="button"
                onClick={handleAddOffer}
                disabled={!newTitleAr.trim()}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Plus className="w-4 h-4" />
                <span>{t('إضافة العرض للقائمة', 'Add Offer')}</span>
              </button>
            </div>
            <textarea
              rows={2}
              value={newSubtitleAr}
              onChange={(e) => setNewSubtitleAr(e.target.value)}
              placeholder={t('وصف مختصر للعرض والمميزات المشمولة...', 'Brief description of included benefits...')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F2438]"
            />
          </div>

          {/* 3. Active & Paused Offers List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0F2438]">
                {t(`3. العروض الحالية (${offers.length})`, `3. Current Offers (${offers.length})`)}
              </h3>
              <span className="text-[11px] font-bold text-slate-500">
                {isAr ? 'الظاهر للعملاء:' : 'Live on homepage:'}{' '}
                <strong className="text-emerald-700 tabular-nums">
                  {offers.filter((o) => o.active).length}
                </strong>
              </span>
            </div>

            {offers.length === 0 ? (
              <div className="p-6 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
                {t('لا توجد عروض مضافة حالياً. أضف عرضاً جديداً أعلاه.', 'No offers configured yet. Add one above.')}
              </div>
            ) : (
              <div className="space-y-3">
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                      offer.active
                        ? 'bg-slate-50/70 border-slate-200'
                        : 'bg-slate-100/70 border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleOffer(offer.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer transition ${
                            offer.active
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {offer.active ? t('نشط (معروض)', 'Active') : t('متوقف (مخفي)', 'Paused')}
                        </button>
                        <select
                          value={offer.accentTheme}
                          onChange={(e) =>
                            handleUpdateOfferField(
                              offer.id,
                              'accentTheme',
                              e.target.value as PromoOfferTheme
                            )
                          }
                          className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-[#0F2438]"
                        >
                          <option value="gold">{t('ذهبي', 'Gold')}</option>
                          <option value="emerald">{t('أخضر', 'Emerald')}</option>
                          <option value="sky">{t('أزرق', 'Sky')}</option>
                          <option value="navy">{t('كحلي', 'Navy')}</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteOffer(offer.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('حذف', 'Delete')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <input
                        type="text"
                        value={offer.titleAr}
                        onChange={(e) => handleUpdateOfferField(offer.id, 'titleAr', e.target.value)}
                        placeholder={t('العنوان (عربي)', 'Title AR')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-[#0F2438]"
                      />
                      <input
                        type="text"
                        value={offer.badgeAr || ''}
                        onChange={(e) => handleUpdateOfferField(offer.id, 'badgeAr', e.target.value)}
                        placeholder={t('الشارة', 'Badge')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        value={offer.priceTextAr || ''}
                        onChange={(e) =>
                          handleUpdateOfferField(offer.id, 'priceTextAr', e.target.value)
                        }
                        placeholder={t('السعر / العرض', 'Price / Tag')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438]"
                      />
                    </div>
                    <input
                      type="text"
                      value={offer.subtitleAr}
                      onChange={(e) =>
                        handleUpdateOfferField(offer.id, 'subtitleAr', e.target.value)
                      }
                      placeholder={t('وصف العرض (عربي)', 'Subtitle AR')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Bottom Save Footer */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
            >
              {t('إغلاق', 'Close')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{t('💾 حفظ التعديلات وتطبيقها فوراً', '💾 Save & Publish Live')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
