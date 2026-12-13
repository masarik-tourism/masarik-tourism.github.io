import React, { useMemo, useState } from 'react';
import {
  Crown,
  Mail,
  MessageCircle,
  Inbox,
  Users,
  Megaphone,
  Settings,
  LayoutDashboard,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
  UserCheck,
  AlertTriangle,
  ExternalLink,
  FolderOpen,
} from 'lucide-react';
import { useAdmin } from '../contexts/AdminContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  useSiteConfig,
} from '../utils/siteConfigStore';
import { Phone, Shield } from 'lucide-react';
import { ChatThreadSummary, PersonalBackdropTheme, TravelerProfile } from '../types/travel';
import {
  formatPhoneForDisplay,
  getTravelerDisplayNames,
  isUserCurrentlyOnline,
} from '../utils/travelerStore';
import {
  hasClientActiveOrder,
  isClientAccountVerified,
  isClientOrderCompleted,
} from '../utils/whatsappHelpers';
import {
  buildB2cExitReminderWhatsAppMessage,
  evaluateB2cExitCountdown,
  isB2cUrgentOrWarning,
} from '../utils/b2cVisaHelpers';
import { evaluateClientDocumentStaleness } from '../utils/clientReportsHelpers';
import { openWhatsApp } from '../utils/communication';
import { WhatsAppIcon } from './WhatsAppIcon';

interface OuterManagerCommandBarProps {
  travelers: TravelerProfile[];
  chatThreads: Record<string, ChatThreadSummary>;
  onOpenAdminChat: (phone?: string) => void;
  onOpenClientFolder: (phone: string) => void;
  onOpenDashboardTab: (tab: 'individuals' | 'b2c_visas' | 'live_chat' | 'messages_otp') => void;
}

function getBackdropGradient(theme: PersonalBackdropTheme): string {
  switch (theme) {
    case 'emerald_oasis':
      return 'from-[#062822] via-[#0B3B31] to-[#082420]';
    case 'sunset_gold':
      return 'from-[#1F170A] via-[#2C2111] to-[#0F1B2B]';
    case 'slate_minimal':
      return 'from-[#0F172A] via-[#1E293B] to-[#0F172A]';
    case 'royal_navy':
    default:
      return 'from-[#0A1926] via-[#102B46] to-[#0E2238]';
  }
}

export const OuterManagerCommandBar: React.FC<OuterManagerCommandBarProps> = ({
  travelers,
  chatThreads,
  onOpenAdminChat,
  onOpenClientFolder,
  onOpenDashboardTab,
}) => {
  const { lang, dir, t } = useLanguage();
  const siteConfig = useSiteConfig();
  const {
    session,
    isAdminActive,
    isSuperAdmin,
    isDashboardMode,
    isLiveEditorMode,
    isPersonalMode,
    hasPermission,
    setAdminMode,
    togglePersonalAccountMode,
    openControlCenter,
    openOuterAdsModal,
    unlockEditMode,
  } = useAdmin();

  const [opsExpanded, setOpsExpanded] = useState(true);

  const personalEmail = siteConfig.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
  const personalPhone = siteConfig.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
  const personalName =
    siteConfig.personalManagerName &&
    siteConfig.personalManagerName !== 'الحساب الشخصي للمدير العام'
      ? siteConfig.personalManagerName
      : SUPER_ADMIN_DISPLAY_NAME;
  const backdropCls = getBackdropGradient(siteConfig.personalBackdropTheme);

  const summary = useMemo(() => {
    const sortedThreads = Object.values(chatThreads || {}).sort((a, b) => {
      const ua = a.unreadAdminCount || 0;
      const ub = b.unreadAdminCount || 0;
      if (ua > 0 && ub === 0) return -1;
      if (ub > 0 && ua === 0) return 1;
      return (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '');
    });
    const unreadChatCount = sortedThreads.reduce(
      (sum, th) => sum + (th.unreadAdminCount || 0),
      0
    );

    const activeOrderClients = travelers.filter(
      (tr) => hasClientActiveOrder(tr) && !isClientOrderCompleted(tr)
    );
    const onlineClients = travelers.filter((tr) => isUserCurrentlyOnline(tr));
    const pendingOtpCount = travelers.filter((tr) => !isClientAccountVerified(tr)).length;
    const staleDocsCount = travelers.filter(
      (tr) => tr.accountType !== 'b2b_partner' && evaluateClientDocumentStaleness(tr).isStale
    ).length;

    const b2cActive = travelers.filter((tr) => tr.b2cVisa && tr.b2cVisa.status !== 'exited');
    const b2cUrgent = b2cActive.filter((tr) => isB2cUrgentOrWarning(tr.b2cVisa));

    return {
      sortedThreads: sortedThreads.slice(0, 4),
      unreadChatCount,
      activeOrderClients: activeOrderClients.slice(0, 4),
      activeOrdersTotal: activeOrderClients.length,
      onlineCount: onlineClients.length,
      pendingOtpCount,
      staleDocsCount,
      b2cActiveTotal: b2cActive.length,
      b2cUrgent,
    };
  }, [travelers, chatThreads]);

  if (!isAdminActive || isDashboardMode) return null;

  return (
    <section
      data-no-admin-edit="true"
      dir={dir}
      className={`bg-gradient-to-l ${backdropCls} text-white border-b-2 border-[#C6A052]/70 shadow-lg`}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3.5 space-y-3.5">
        {/* Top Row: Manager Identity Linked to Personal Email + Outer Admin Action Menu */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/70 text-[#E5C887] flex items-center justify-center shrink-0">
              {isPersonalMode ? (
                <UserCheck className="w-5 h-5" />
              ) : (
                <Crown className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs sm:text-sm font-black text-white break-words">
                  {isSuperAdmin
                    ? `${personalName} - ${personalPhone}`
                    : `${t('مشرف مسارك', 'Masarik Sub-Admin')}: ${session?.name || ''}`}
                </span>
                {isSuperAdmin && (
                  <>
                    <span
                      dir="ltr"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/20 text-[#E5C887] text-[10.5px] font-mono font-bold"
                    >
                      <Mail className="w-3 h-3 shrink-0" />
                      <span>{personalEmail}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10.5px] font-black">
                      <Shield className="w-3 h-3 shrink-0" />
                      <span>{t('صلاحيات المدير العام الكاملة', 'Full Super Admin')}</span>
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-300 break-words mt-0.5">
                {isPersonalMode
                  ? t(
                      `الحساب الشخصي المرتبط نشط — كافة رسائل العملاء والطلبات والتنبيهات موجهة لحظياً لملف ${personalName} (${personalPhone})`,
                      `Linked personal workspace active — client messages, orders & alerts route in real time to ${personalName} (${personalPhone})`
                    )
                  : t(
                      'متابعة فورية لرسائل العملاء، الطلبات الجارية، حالات العملاء، وتأشيرات B2C',
                      'Quick daily overview: incoming messages, active orders, client statuses & B2C visas'
                    )}
              </p>
            </div>
          </div>

          {/* Standalone Outer Admin Menu Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 1-Click Switch between General Manager & Personal Account (angel.science0@gmail.com) */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={togglePersonalAccountMode}
                data-testid="toggle-personal-account-btn"
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                  isPersonalMode
                    ? 'bg-[#C6A052] text-[#0A1926] border-[#E5C887]'
                    : 'bg-white/10 hover:bg-white/20 text-[#E5C887] border-[#C6A052]/50'
                }`}
                title={t(
                  `التبديل السلس بين المدير العام والحساب الشخصي (${personalEmail})`,
                  `Seamless toggle between General Manager and (${personalEmail})`
                )}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isPersonalMode
                    ? t('العودة لوضع المدير العام', 'Switch to General Manager')
                    : t('التبديل للحساب الشخصي', 'Switch to Personal Mode')}
                </span>
              </button>
            )}

            {/* Standalone Outer Section: 📢 إدارة الإعلانات والعروض */}
            {hasPermission('edit_content') && (
              <button
                type="button"
                onClick={openOuterAdsModal}
                data-testid="outer-ads-manager-btn"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-[#E5C887] border border-[#C6A052]/70 text-xs font-black flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>{t('📢 إدارة الإعلانات والعروض', '📢 Manage Ads & Offers')}</span>
              </button>
            )}

            {/* Super Admin Control Center Button ⚙️ */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openControlCenter}
                data-testid="outer-super-admin-settings-btn"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-black flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 text-[#E5C887] shrink-0" />
                <span>{t('⚙️ مركز التحكم الشامل', '⚙️ Control Center')}</span>
              </button>
            )}

            {/* Toggle Live Editor */}
            {hasPermission('edit_content') && !isPersonalMode && (
              <button
                type="button"
                onClick={() => {
                  unlockEditMode();
                  setAdminMode('live_editor');
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                  isLiveEditorMode
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                    : 'bg-white/10 hover:bg-white/20 text-slate-200 border-white/15'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E5C887]" />
                <span>{t('تعديل الموقع', 'Live Editor')}</span>
              </button>
            )}

            {/* Open Full Admin Dashboard */}
            <button
              type="button"
              onClick={() => setAdminMode('dashboard')}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>{t('لوحة الإدارة الكاملة', 'Full Dashboard')}</span>
            </button>

            {!isPersonalMode && (
              <button
                type="button"
                onClick={() => setOpsExpanded((v) => !v)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center cursor-pointer"
                aria-label={opsExpanded ? t('طي العمليات اليومية', 'Collapse') : t('عرض العمليات اليومية', 'Expand')}
              >
                {opsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Personal Account Profile Card (shown in Personal Mode alongside live routed alerts) */}
        {isPersonalMode && (
          <div
            data-testid="super-admin-personal-profile-card"
            className="bg-white/10 backdrop-blur-sm border border-[#C6A052]/60 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#C6A052] text-[#0A1926] font-black flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-white break-words">
                    {`${personalName} - ${personalPhone}`}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-black">
                    {t('صلاحيات المدير العام الكاملة', 'Full Super Admin Privileges')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#E5C887] font-mono" dir="ltr">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{personalPhone}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>{personalEmail}</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] font-black">
                <span>{t('رسائل واردة:', 'Unread Chats:')}</span>
                <span className={`px-1.5 py-0.2 rounded tabular-nums ${summary.unreadChatCount > 0 ? 'bg-red-600 text-white' : 'bg-white/15 text-[#E5C887]'}`}>
                  {summary.unreadChatCount}
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] font-black">
                <span>{t('طلبات نشطة:', 'Active Orders:')}</span>
                <span className="px-1.5 py-0.2 rounded bg-sky-500/30 text-sky-100 tabular-nums">
                  {summary.activeOrdersTotal}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openWhatsApp()}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <WhatsAppIcon className="w-4 h-4" variant="white" />
                <span>{t('واتساب الشركة', 'Company WhatsApp')}</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminMode('dashboard')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white text-[#0F2438] hover:bg-slate-100 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-[#C6A052]" />
                <span>{t('العودة للوحة الإدارة', 'Admin Dashboard')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Real-time Routed Operations Stream (active in BOTH Personal Mode and Daily Operations Mode) */}
        {(isPersonalMode || opsExpanded) &&
          hasPermission('manage_clients') && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {/* Widget 1: Incoming Client Messages */}
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#E5C887] shrink-0" />
                    <span className="text-xs font-black text-white">
                      {t('رسائل العملاء الواردة', 'Incoming Messages')}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                      summary.unreadChatCount > 0
                        ? 'bg-red-600 text-white'
                        : 'bg-white/15 text-[#E5C887]'
                    }`}
                  >
                    {summary.unreadChatCount}
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  {summary.sortedThreads.length === 0 ? (
                    <p className="text-slate-300">{t('لا توجد رسائل واردة حالياً', 'No active threads')}</p>
                  ) : (
                    summary.sortedThreads.slice(0, 2).map((th) => (
                      <button
                        key={th.phoneId}
                        type="button"
                        onClick={() => onOpenAdminChat(th.phoneId)}
                        className="w-full text-start px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-between gap-2 transition cursor-pointer"
                      >
                        <span className="truncate font-bold text-slate-100">
                          {th.clientName || formatPhoneForDisplay(th.phoneId)}
                        </span>
                        {(th.unreadAdminCount || 0) > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-red-600 text-white text-[10px] font-black tabular-nums shrink-0">
                            {th.unreadAdminCount}
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDashboardTab('live_chat')}
                  className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5C887] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <span>{t('فتح صندوق المحادثات', 'Open Inbox')}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              {/* Widget 2: Active Orders */}
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-sky-300 shrink-0" />
                    <span className="text-xs font-black text-white">
                      {t('الطلبات الجارية', 'Active Orders')}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/25 text-sky-100 text-[11px] font-black tabular-nums">
                    {summary.activeOrdersTotal}
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  {summary.activeOrderClients.length === 0 ? (
                    <p className="text-slate-300">{t('لا توجد طلبات قيد التنفيذ', 'No active orders')}</p>
                  ) : (
                    summary.activeOrderClients.slice(0, 2).map((cl) => (
                      <button
                        key={cl.phone}
                        type="button"
                        onClick={() => onOpenClientFolder(cl.phone)}
                        className="w-full text-start px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-between gap-2 transition cursor-pointer"
                      >
                        <span className="truncate font-bold text-slate-100">
                          {getTravelerDisplayNames(cl).fullDisplayName || cl.phone}
                        </span>
                        <FolderOpen className="w-3.5 h-3.5 text-[#E5C887] shrink-0" />
                      </button>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDashboardTab('individuals')}
                  className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5C887] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <span>{t('عرض الطلبات الجارية', 'View Active Orders')}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              {/* Widget 3: Client Statuses */}
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span className="text-xs font-black text-white">
                      {t('حالات العملاء', 'Client Statuses')}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/25 text-emerald-100 text-[11px] font-black tabular-nums">
                    {travelers.length}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px]">
                  <div className="rounded-lg bg-white/5 px-1.5 py-1.5">
                    <span className="block font-black text-emerald-300 text-sm tabular-nums">
                      {summary.onlineCount}
                    </span>
                    <span className="text-slate-300">{t('متصل الآن', 'Online')}</span>
                  </div>
                  <div className="rounded-lg bg-white/5 px-1.5 py-1.5">
                    <span className="block font-black text-amber-300 text-sm tabular-nums">
                      {summary.pendingOtpCount}
                    </span>
                    <span className="text-slate-300">{t('تفعيل OTP', 'Pending OTP')}</span>
                  </div>
                  <div className="rounded-lg bg-white/5 px-1.5 py-1.5">
                    <span className="block font-black text-red-300 text-sm tabular-nums">
                      {summary.staleDocsCount}
                    </span>
                    <span className="text-slate-300">{t('متأخر +7ي', 'Stale >7d')}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenDashboardTab(summary.pendingOtpCount > 0 ? 'messages_otp' : 'individuals')
                  }
                  className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5C887] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <span>
                    {summary.pendingOtpCount > 0
                      ? t('تفعيل حسابات OTP', 'Handle Pending OTPs')
                      : t('دليل العملاء الكامل', 'Open Clients CRM')}
                  </span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              {/* Widget 4: B2C Visas */}
              <div className="bg-white/10 backdrop-blur-sm border border-[#C6A052]/40 rounded-2xl p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">🕋</span>
                    <span className="text-xs font-black text-white">
                      {t('تأشيرات B2C', 'B2C Visas')}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                      summary.b2cUrgent.length > 0
                        ? 'bg-red-600 text-white'
                        : 'bg-[#C6A052]/25 text-[#E5C887]'
                    }`}
                  >
                    {summary.b2cActiveTotal}
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  {summary.b2cUrgent.length > 0 ? (
                    summary.b2cUrgent.slice(0, 2).map((tr) => {
                      const countdown = evaluateB2cExitCountdown(tr.b2cVisa);
                      const clientLabel = getTravelerDisplayNames(tr).fullDisplayName || tr.phone;
                      const remDays = countdown?.remainingDays ?? 0;
                      const exitDate = countdown?.expectedExitDate || tr.b2cVisa?.expectedExitDate || '';
                      const msg = buildB2cExitReminderWhatsAppMessage({
                        clientName: clientLabel,
                        passportNumber: tr.passportNumber,
                        visaType: tr.b2cVisa?.visaType || 'umrah_b2c',
                        expectedExitDate: exitDate,
                        remainingDays: remDays,
                        lang,
                      });
                      const exitBadgeText = !countdown
                        ? ''
                        : countdown.remainingDays < 0
                        ? t(`تجاوز بـ ${Math.abs(countdown.remainingDays)} يوم`, `Overdue ${Math.abs(countdown.remainingDays)}d`)
                        : countdown.remainingDays === 0
                        ? t('ينتهي اليوم', 'Due today')
                        : t(`متبقي ${countdown.remainingDays} يوم`, `${countdown.remainingDays}d left`);
                      return (
                        <div
                          key={tr.phone}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/20 border border-red-400/40 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-white truncate block">
                              {clientLabel}
                            </span>
                            <span className="text-[10px] text-red-200 flex items-center gap-1 tabular-nums">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>{exitBadgeText}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openWhatsApp(msg)}
                            className="p-1.5 rounded-lg bg-[#25D366] text-white cursor-pointer shrink-0"
                            title={t('إرسال تذكير خروج واتساب', 'Send WhatsApp Exit Reminder')}
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" variant="white" />
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-slate-300">
                      {t(
                        `إجمالي تأشيرات B2C النشطة: ${summary.b2cActiveTotal} — لا توجد حالات متأخرة`,
                        `Active B2C visas: ${summary.b2cActiveTotal} — no urgent exits`
                      )}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDashboardTab('b2c_visas')}
                  className="w-full py-1.5 rounded-lg bg-[#C6A052]/25 hover:bg-[#C6A052]/35 text-[#E5C887] text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <span>{t('إدارة تأشيرات B2C', 'Manage B2C Visas')}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
      </div>
    </section>
  );
};
