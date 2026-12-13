import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  ShieldCheck,
  Compass,
  Menu,
  X,
  ChevronDown,
  RotateCw,
  UserCheck,
  Globe,
  Crown,
  Home,
  ClipboardList,
  FolderOpen,
  Briefcase,
  Bell,
  CheckCheck,
  FileCheck2,
  MessageSquare,
  MessageCircle,
  Building2,
  KeyRound,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { TravelRepository, getLocalizedTravelContent } from '../data/travelData';
import {
  dialPhoneNumber,
} from '../utils/communication';
import masarikLogoImg from '../assets/images/masarik_logo.jpg';
import {
  formatFirstLastName,
  formatLastSeenRelative,
  formatPhoneForDisplay,
  getActiveTraveler,
  getAllTravelers,
  getTravelerDisplayNames,
  markClientNotificationsReadCloud,
  saveClientFcmTokenCloud,
  TRAVELERS_UPDATED_EVENT,
} from '../utils/travelerStore';
import { playChatNotificationChime } from '../utils/chatStore';
import { PWAInstallButton } from './PWAInstallButton';
import {
  getBrowserNotificationPermission,
  requestAndGetFcmToken,
  showBrowserPushNotification,
} from '../utils/fcmPushService';
import { saveAdminFcmTokenCloud } from '../utils/adminAuthStore';
import { getDisplayableDriveImageUrl } from '../utils/firebaseStorageHelper';
import { performFullCacheAndUiCleanup } from '../utils/cacheCleanup';
import { isClientAccountVerified } from '../utils/whatsappHelpers';
import { ChatThreadSummary, TravelerProfile } from '../types/travel';
import { useLanguage } from '../contexts/LanguageContext';
import { useAdmin } from '../contexts/AdminContext';
import { AnnouncementBanner } from './AnnouncementBanner';
import {
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  useSiteConfig,
} from '../utils/siteConfigStore';
import type { TravelerSubTab } from './TravelerWorkspaceScreen';

interface NavbarProps {
  currentTab: number;
  travelerSection: TravelerSubTab | null;
  onSelectTab: (tab: number) => void;
  onSelectTravelerSection: (section: TravelerSubTab) => void;
  onSelectService?: (serviceTitle: string) => void;
  onOpenTravelerProfile: () => void;
  onSecretAdminTap?: () => void;
  hasUnsavedTravelerDraft?: boolean;
  chatUnreadCount?: number;
  adminChatThreads?: Record<string, ChatThreadSummary>;
  onOpenAdminChat?: (phone?: string) => void;
  pendingOtpCount?: number;
  onOpenQuickOtp?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  travelerSection,
  onSelectTab,
  onSelectTravelerSection,
  onSelectService,
  onOpenTravelerProfile,
  onSecretAdminTap,
  hasUnsavedTravelerDraft = false,
  chatUnreadCount = 0,
  adminChatThreads,
  onOpenAdminChat,
  pendingOtpCount = 0,
  onOpenQuickOtp,
  onOpenPrivacyPolicy,
}) => {
  const { lang, isAr, toggleLang, t } = useLanguage();
  const {
    session,
    isAdminActive,
    isSuperAdmin,
    isDashboardMode,
    setAdminMode,
    openControlCenter,
    hasPermission,
  } = useAdmin();
  const siteConfig = useSiteConfig();
  const localized = getLocalizedTravelContent(lang);
  const [logoError, setLogoError] = useState(false);
  useEffect(() => {
    setLogoError(false);
  }, [siteConfig.brandLogoUrl]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [adminQuickChatOpen, setAdminQuickChatOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showRefreshToast, setShowRefreshToast] = useState(false);
  const [bellPermission, setBellPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [bellStatusMessage, setBellStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isRequestingBellPush, setIsRequestingBellPush] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const floatingChatRef = useRef<HTMLDivElement>(null);
  const prevAdminFloatingUnreadRef = useRef<number | null>(null);
  const prevAdminLatestUnreadAtRef = useRef<string>('');
  const [activeTraveler, setActiveTraveler] = useState<TravelerProfile | null>(() =>
    getActiveTraveler()
  );

  const handleBellActivateAndTest = async (
    targetRole: 'client' | 'admin',
    triggerTestAlert = false
  ) => {
    if (isRequestingBellPush) return;
    setIsRequestingBellPush(true);
    playChatNotificationChime(true);
    try {
      navigator.vibrate?.([200, 90, 200]);
    } catch {}

    try {
      const res = await requestAndGetFcmToken(siteConfig.fcmVapidKey);
      setBellPermission(res.permission);

      if (!res.ok) {
        setBellStatusMessage({
          type: 'error',
          text:
            res.permission === 'denied'
              ? t(
                  'مرفوضة من إعدادات المتصفح أو الهاتف ❌ — اسمح بالإشعارات من إعدادات الجهاز.',
                  'Blocked in browser/phone settings ❌ — allow Notifications in device settings.'
                )
              : res.error ||
                t(
                  'مرفوضة أو غير متاحة في المتصفح الحالي.',
                  'Denied or unavailable in current browser.'
                ),
        });
        return;
      }

      if (targetRole === 'client' && activeTraveler?.phone) {
        await saveClientFcmTokenCloud(activeTraveler.phone, res.token, true);
      } else if (targetRole === 'admin') {
        await saveAdminFcmTokenCloud(session?.adminId, res.token, true);
      }

      if (triggerTestAlert) {
        await showBrowserPushNotification({
          title: t('مسارك للإنجاز السياحي — اختبار الإشعار 🔔', 'Masarik Tourism — Test Alert 🔔'),
          body: t(
            'تم تفعيل إشعارات الشريط العلوي والصوت بنجاح ✅',
            'Top-bar system notifications & sound alerts are active ✅'
          ),
          tag: `masarik-bell-test-${targetRole}-${Date.now()}`,
          data: {
            role: targetRole,
            action: targetRole === 'admin' ? 'live_chat' : 'chat',
            phone: targetRole === 'client' ? activeTraveler?.phone : undefined,
          },
        });
      }

      setBellStatusMessage({
        type: 'success',
        text: res.token
          ? t(
              'مفعّلة ✅ — تم حفظ رمز الإشعارات (fcmToken) بنجاح',
              'Active ✅ — FCM token registered in Firestore'
            )
          : t('مفعّلة ✅ — إشعارات المتصفح والصوت تعمل بنجاح', 'Active ✅ — System & sound alerts active'),
      });
    } finally {
      setIsRequestingBellPush(false);
    }
  };

  useEffect(() => {
    const syncTraveler = () => setActiveTraveler(getActiveTraveler());
    window.addEventListener(TRAVELERS_UPDATED_EVENT, syncTraveler);
    return () => window.removeEventListener(TRAVELERS_UPDATED_EVENT, syncTraveler);
  }, []);

  const canAdminQuickChat = isAdminActive && hasPermission('manage_clients');
  const adminThreadList = canAdminQuickChat
    ? Object.values(adminChatThreads || {}).sort((a, b) => {
        const uA = a.unreadAdminCount || 0;
        const uB = b.unreadAdminCount || 0;
        if (uA > 0 && uB === 0) return -1;
        if (uB > 0 && uA === 0) return 1;
        return (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '');
      })
    : [];
  const unreadAdminThreads = adminThreadList.filter((th) => (th.unreadAdminCount || 0) > 0);
  const totalAdminUnreadCount = unreadAdminThreads.reduce(
    (sum, th) => sum + (th.unreadAdminCount || 0),
    0
  );
  const latestUnreadAt = unreadAdminThreads.reduce(
    (latest, th) => (th.lastMessageAt && th.lastMessageAt > latest ? th.lastMessageAt : latest),
    ''
  );

  // Auto-open quick unread cards dropdown when a brand new client/B2B message arrives live for Admin
  useEffect(() => {
    if (!canAdminQuickChat) {
      prevAdminFloatingUnreadRef.current = null;
      prevAdminLatestUnreadAtRef.current = '';
      setAdminQuickChatOpen(false);
      return;
    }

    if (prevAdminFloatingUnreadRef.current === null) {
      prevAdminFloatingUnreadRef.current = totalAdminUnreadCount;
      prevAdminLatestUnreadAtRef.current = latestUnreadAt;
      return;
    }

    const increased = totalAdminUnreadCount > prevAdminFloatingUnreadRef.current;
    const newerUnread =
      totalAdminUnreadCount > 0 &&
      Boolean(latestUnreadAt) &&
      latestUnreadAt > prevAdminLatestUnreadAtRef.current;

    if (increased || newerUnread) {
      setAdminQuickChatOpen(true);
    }

    prevAdminFloatingUnreadRef.current = totalAdminUnreadCount;
    if (latestUnreadAt) {
      prevAdminLatestUnreadAtRef.current = latestUnreadAt;
    }
  }, [canAdminQuickChat, totalAdminUnreadCount, latestUnreadAt]);

  const handleHardRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setShowRefreshToast(true);

    try {
      await performFullCacheAndUiCleanup({ unregisterServiceWorkers: true });
    } catch {
      // Ignore cleanup errors and continue forced reload
    }

    setTimeout(() => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('v', Date.now().toString());
        window.location.replace(url.toString());
      } catch {
        window.location.reload();
      }
    }, 250);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setServicesDropdownOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target as Node)) {
        setNotifDropdownOpen(false);
      }
      if (floatingChatRef.current && !floatingChatRef.current.contains(event.target as Node)) {
        setAdminQuickChatOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const tabs = [
    { label: t('الرئيسية', 'Home'), index: 0 },
    { label: t('دليل الخدمات', 'Services'), index: 1, hasDropdown: true },
    { label: t('طرق الدفع المعتمدة', 'Payments'), index: 2 },
    { label: t('تواصل معنا', 'Contact'), index: 3 },
  ];

  const handleTabClick = (index: number) => {
    if (isDashboardMode) {
      setAdminMode('live_editor');
    }
    onSelectTab(index);
    setMobileMenuOpen(false);
    setServicesDropdownOpen(false);
  };

  const handleTravelerTabClick = (section: TravelerSubTab) => {
    if (isDashboardMode) {
      setAdminMode('live_editor');
    }
    onSelectTravelerSection(section);
    setMobileMenuOpen(false);
    setServicesDropdownOpen(false);
  };

  const handleServiceSelect = (title: string) => {
    if (isDashboardMode) {
      setAdminMode('live_editor');
    }
    if (onSelectService) {
      onSelectService(title);
    }
    setServicesDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  const names = getTravelerDisplayNames(activeTraveler);
  const travelerShortFullName = activeTraveler
    ? formatFirstLastName(names.fullDisplayName)
    : '';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      {/* Live Admin Announcement Banner (shown when enabled) */}
      <AnnouncementBanner />

      {/* Official Top Bar */}
      <div className="bg-[#0A1926] text-white px-3 sm:px-4 py-1.5 text-xs font-semibold border-b border-[#C6A052]/40">
        <div className="max-w-6xl mx-auto flex items-center justify-center text-center">
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E5C887] shrink-0" />
            <span className="text-[10.5px] sm:text-xs leading-tight">
              {localized.certificationTitle} -{' '}
              {t(
                `سجل تجاري رقم: ${TravelRepository.COMMERCIAL_RECORD}`,
                `CR No: ${TravelRepository.COMMERCIAL_RECORD}`
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Main Decluttered Navbar */}
      <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        {/* Start Side: Company Logo + Full Non-Truncating Company Name */}
        <div
          onClick={() => {
            onSecretAdminTap?.();
            handleTabClick(0);
          }}
          className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer select-none group shrink-0 sm:min-w-0"
        >
          <div className="relative shrink-0">
            {!logoError ? (
              <img
                src={siteConfig.brandLogoUrl || masarikLogoImg}
                onError={() => setLogoError(true)}
                alt={t('شعار مسارك للإنجاز السياحي', 'Masarik Tourism Logo')}
                className="w-8 h-8 sm:w-11 sm:h-11 rounded-full border-2 border-[#C6A052] object-cover shadow-xs group-hover:scale-105 transition-transform bg-white"
              />
            ) : (
              <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-full border-2 border-[#C6A052] bg-[#0F2438] flex items-center justify-center text-[#E5C887] shadow-xs group-hover:scale-105 transition-transform">
                <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-[#E5C887]" />
              </div>
            )}
            <span
              className={`absolute -bottom-0.5 ${isAr ? '-left-0.5' : '-right-0.5'} bg-[#0F2438] text-[#E5C887] p-0.5 sm:p-1 rounded-full border-[1.5px] border-white shadow-sm flex items-center justify-center`}
              title={t('شركة معتمدة وموثقة - س.ت 7839', 'Licensed & Certified - CR 7839')}
            >
              <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#E5C887] stroke-[2.25]" />
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[clamp(0.72rem,3.35vw,1.15rem)] font-black text-[#0F2438] leading-tight whitespace-nowrap">
              {t('مسارك للإنجاز السياحي', 'Masarik Tourism')}
            </span>
            <span className="text-[clamp(0.48rem,2.05vw,0.625rem)] font-bold text-[#0284C7] tracking-[0.04em] sm:tracking-wider uppercase leading-tight whitespace-nowrap">
              {TravelRepository.COMPANY_NAME_EN}
            </span>
          </div>
        </div>

        {/* Center: Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-full border border-slate-200 text-xs sm:text-sm font-bold shrink-0">
          {tabs.map((tab) => {
            const isTabSelected = !travelerSection && !isDashboardMode && currentTab === tab.index;
            if (tab.hasDropdown) {
              return (
                <div key={tab.index} className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setServicesDropdownOpen(!servicesDropdownOpen)}
                    className={`px-3 py-1.5 rounded-full transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      isTabSelected
                        ? 'bg-[#0F2438] text-white shadow-xs'
                        : 'text-slate-700 hover:text-[#0F2438] hover:bg-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {servicesDropdownOpen && (
                    <div
                      className={`absolute top-full ${isAr ? 'right-0' : 'left-0'} mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in duration-150`}
                    >
                      <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 border-b border-slate-100">
                        {t('الخدمات المعتمدة الرسمية', 'Official Certified Services')}
                      </div>
                      {localized.services.map((svc) => (
                        <button
                          key={svc.id}
                          onClick={() => handleServiceSelect(svc.title)}
                          className="w-full text-start px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#0284C7] transition flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{svc.title}</span>
                          {svc.badge && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md font-medium shrink-0">
                              {svc.badge}
                            </span>
                          )}
                        </button>
                      ))}
                      <div className="border-t border-slate-100 mt-1 pt-1 px-3">
                        <button
                          onClick={() => handleTabClick(1)}
                          className="w-full text-center py-1.5 text-xs font-bold text-[#0284C7] hover:underline"
                        >
                          {t('عرض كل الخدمات بالتفصيل', 'View All Services in Detail')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={tab.index}
                onClick={() => handleTabClick(tab.index)}
                className={`px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  isTabSelected
                    ? 'bg-[#0F2438] text-white shadow-xs'
                    : 'text-slate-700 hover:text-[#0F2438] hover:bg-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <a
            href="/privacy.html"
            onClick={(e) => {
              if (onOpenPrivacyPolicy) {
                e.preventDefault();
                onOpenPrivacyPolicy();
              }
            }}
            className="px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap text-slate-700 hover:text-[#0F2438] hover:bg-white"
          >
            {t('سياسة الخصوصية', 'Privacy Policy')}
          </a>
        </nav>

        {/* End Side: Desktop Actions (Lang & Settings >= 768px) + Compact Admin/Traveler Badge + Hamburger Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" data-no-admin-edit="true">
          {/* Language Switcher (EN / عربي) — Desktop & Tablet (>= 768px) only; moved to drawer top on mobile */}
          <button
            type="button"
            onClick={toggleLang}
            data-testid="header-lang-btn"
            className="hidden md:flex w-9 h-9 rounded-full bg-slate-100 hover:bg-[#0F2438] text-[#0F2438] hover:text-[#E5C887] border border-[#C6A052]/60 shadow-xs items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer text-[11px] font-black leading-none"
            title={isAr ? 'Switch to English' : 'التحويل إلى العربية'}
            aria-label={isAr ? 'Switch to English' : 'التحويل إلى العربية'}
          >
            {isAr ? <span>EN</span> : <span className="text-[10px]">عربي</span>}
          </button>

          {/* Desktop/Windows Standalone PWA Install Button */}
          <PWAInstallButton variant="desktop_navbar" />

          {isAdminActive ? (
            <div className="flex items-center gap-1.5 shrink-0">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={openControlCenter}
                  data-testid="navbar-super-admin-settings-btn"
                  className="hidden md:flex w-9 h-9 rounded-full bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] border-2 border-[#C6A052]/80 shadow-xs items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
                  title={t('⚙️ مركز التحكم والإعدادات الشاملة', '⚙️ Super Admin Control Center')}
                  aria-label={t('إعدادات المدير العام', 'Super Admin Settings')}
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setAdminMode(isDashboardMode ? 'live_editor' : 'dashboard')}
                data-testid="navbar-super-admin-profile-btn"
                className="bg-gradient-to-r from-[#0F2438] to-[#163B65] hover:brightness-110 text-[#E5C887] font-black text-[11px] md:text-[13px] px-2 md:px-3.5 h-8 md:h-9 rounded-full flex items-center gap-1 md:gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 border-2 border-[#C6A052] shadow-sm leading-none"
                title={
                  isSuperAdmin
                    ? `${SUPER_ADMIN_DISPLAY_NAME} - ${siteConfig.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE}`
                    : `${session?.name || t('مدير مساعد', 'Sub-Admin')}`
                }
              >
                <Crown className="w-3 h-3 md:w-3.5 md:h-3.5 text-[#E5C887] shrink-0" />
                <span className="md:hidden">
                  {isSuperAdmin
                    ? t('المدير العام', 'Admin')
                    : t('الإدارة', 'Admin')}
                </span>
                <span className="hidden md:inline max-w-[190px] truncate">
                  {isSuperAdmin
                    ? SUPER_ADMIN_DISPLAY_NAME
                    : session?.name || t('مدير مساعد', 'Sub-Admin')}
                </span>
                {isSuperAdmin && (
                  <span className="hidden xl:inline text-[10px] font-mono text-amber-200/90" dir="ltr">
                    {siteConfig.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE}
                  </span>
                )}
                {(totalAdminUnreadCount > 0 || pendingOtpCount > 0) && (
                  <span className="min-w-[16px] h-[16px] md:min-w-[17px] md:h-[17px] px-1 rounded-full bg-red-600 text-white text-[9px] md:text-[9.5px] font-black flex items-center justify-center tabular-nums">
                    {totalAdminUnreadCount + pendingOtpCount}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (activeTraveler) {
                  handleTravelerTabClick('account');
                } else {
                  onOpenTravelerProfile();
                }
              }}
              className={`bg-[#C6A052]/15 hover:bg-[#C6A052]/25 text-[#0F2438] font-bold text-[clamp(0.7rem,2.8vw,0.85rem)] ${
                activeTraveler?.avatarUrl ? 'ps-1.5 pe-2.5 sm:ps-1.5 sm:pe-3' : 'px-2.5 sm:px-3'
              } h-8 sm:h-9 rounded-full flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 border border-[#C6A052]/60 leading-none`}
              title={t('حسابي - بيانات الحساب', 'My Account - Account Info')}
            >
              {activeTraveler?.avatarUrl ? (
                <img
                  src={getDisplayableDriveImageUrl(activeTraveler.avatarUrl)}
                  alt={travelerShortFullName}
                  loading="lazy"
                  decoding="async"
                  className="w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full object-cover border border-[#C6A052] shrink-0 bg-white"
                />
              ) : activeTraveler?.accountType === 'b2b_partner' ? (
                <Building2 className="w-3.5 h-3.5 text-[#9E7B33] shrink-0" />
              ) : isClientAccountVerified(activeTraveler) ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-[#9E7B33] shrink-0" />
              )}
              <span className="max-w-[95px] sm:max-w-[140px] truncate">
                {activeTraveler ? travelerShortFullName : t('حسابي', 'My Account')}
              </span>
              {chatUnreadCount > 0 && (
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[9.5px] font-black flex items-center justify-center tabular-nums">
                  {chatUnreadCount}
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 bg-slate-100 hover:bg-slate-200 text-[#0F2438] rounded-full flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label={t('القائمة', 'Menu')}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Slim Sleek Persistent Client Sub-Navbar + Live Notification Bell */}
      {activeTraveler && !isDashboardMode && (() => {
        const notifications = activeTraveler.notifications || [];
        const unreadCount = notifications.filter((n) => !n.read).length;
        const issuedCount = activeTraveler.issuedDocuments?.length || 0;
        return (
          <div
            data-no-admin-edit="true"
            className="bg-slate-50/95 border-t border-slate-200/90 px-2 sm:px-4"
          >
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 py-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => handleTabClick(0)}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    !travelerSection && currentTab === 0
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('الرئيسية', 'Home')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTravelerTabClick('account')}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    travelerSection === 'account'
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('بيانات الحساب', 'Account Info')}</span>
                  {hasUnsavedTravelerDraft && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTravelerTabClick('orders')}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    travelerSection === 'orders'
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('طلباتي', 'My Orders')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTravelerTabClick('documents')}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    travelerSection === 'documents'
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('مستنداتي الصادرة والمحفظة', 'Issued Docs & Wallet')}</span>
                  {issuedCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[9.5px] font-black tabular-nums">
                      {issuedCount}
                    </span>
                  )}
                  {hasUnsavedTravelerDraft && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTravelerTabClick('chat')}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    travelerSection === 'chat'
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : chatUnreadCount > 0
                      ? 'bg-red-50 text-red-900 border border-red-200 hover:bg-red-100'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('المحادثة الفورية', 'Live Chat')}</span>
                  {chatUnreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[9.5px] font-black tabular-nums">
                      {chatUnreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleTabClick(1)}
                  className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    !travelerSection && currentTab === 1
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('الخدمات', 'Services')}</span>
                </button>
              </div>

              {/* Live Client Notification Bell — directly invokes Notification.requestPermission() & saves FCM token */}
              <div className="relative shrink-0" ref={notifDropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    const willOpen = !notifDropdownOpen;
                    setNotifDropdownOpen(willOpen);
                    if (willOpen) {
                      void handleBellActivateAndTest('client', false);
                    }
                  }}
                  className={`relative px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-black flex items-center gap-1.5 transition cursor-pointer border ${
                    unreadCount > 0
                      ? 'bg-amber-50 border-amber-300 text-[#0F2438] hover:bg-amber-100'
                      : bellPermission === 'denied'
                      ? 'bg-red-50 border-red-200 text-red-900 hover:bg-red-100'
                      : 'bg-white border-slate-200 text-[#0F2438] hover:bg-slate-100'
                  }`}
                  aria-label={t('إشعارات الطلبات والمستندات وتفعيل التنبيهات', 'Notifications & Push Permission')}
                  title={t('إشعارات الطلبات وتفعيل التنبيهات الفورية', 'Order Notifications & Instant Alerts')}
                >
                  <Bell className={`w-3.5 h-3.5 ${unreadCount > 0 ? 'text-amber-600' : bellPermission === 'denied' ? 'text-red-600' : 'text-[#0F2438]'}`} />
                  <span className="hidden sm:inline">{t('الإشعارات', 'Alerts')}</span>
                  {unreadCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div
                    className={`absolute top-full ${
                      isAr ? 'left-0' : 'right-0'
                    } mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-in fade-in duration-150`}
                  >
                    <div className="bg-[#0F2438] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#C6A052]/50">
                      <span className="text-xs font-black flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-[#E5C887]" />
                        <span>{t('الإشعارات اللحظية', 'Live Notifications')}</span>
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markClientNotificationsReadCloud(activeTraveler.phone)}
                          className="text-[10.5px] font-bold text-[#E5C887] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3 h-3" />
                          <span>{t('تحديد كمقروء', 'Mark all read')}</span>
                        </button>
                      )}
                    </div>

                    {/* Live Browser/Phone Permission Status & Instant Test Strip */}
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-black ${
                            bellPermission === 'granted'
                              ? 'text-emerald-700'
                              : bellPermission === 'denied'
                              ? 'text-red-700'
                              : 'text-amber-800'
                          }`}
                        >
                          {bellPermission === 'granted'
                            ? t('حالة الإذن: مفعّلة ✅', 'Permission: Active ✅')
                            : bellPermission === 'denied'
                            ? t('مرفوضة من إعدادات المتصفح أو الهاتف ❌', 'Blocked in Browser/Phone Settings ❌')
                            : t('بانتظار السماح بالإشعارات 🔔', 'Waiting for permission 🔔')}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleBellActivateAndTest('client', true)}
                          disabled={isRequestingBellPush}
                          className="px-2 py-1 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[10px] font-black transition cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {t('اختبار الصوت والإشعار 🔊', 'Test Alert 🔊')}
                        </button>
                      </div>
                      {bellStatusMessage && (
                        <p
                          className={`text-[10.5px] font-bold leading-snug ${
                            bellStatusMessage.type === 'error'
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {bellStatusMessage.text}
                        </p>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-5 text-center text-xs text-slate-500">
                          {t(
                            'لا توجد إشعارات جديدة حالياً. سيصلك تنبيه فوري هنا عند أي تحديث لطلبك.',
                            'No notifications yet. Live updates appear here as soon as your order changes.'
                          )}
                        </div>
                      ) : (
                        notifications.slice(0, 12).map((notif) => (
                          <button
                            key={notif.id}
                            type="button"
                            onClick={() => {
                              void markClientNotificationsReadCloud(activeTraveler.phone, notif.id);
                              setNotifDropdownOpen(false);
                              handleTravelerTabClick(
                                notif.type === 'deliverable' ? 'documents' : 'orders'
                              );
                            }}
                            className={`w-full text-start p-3 transition flex items-start gap-2.5 cursor-pointer ${
                              notif.read
                                ? 'bg-white hover:bg-slate-50'
                                : 'bg-emerald-50/60 hover:bg-emerald-50'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                notif.type === 'deliverable'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-sky-100 text-[#0284C7]'
                              }`}
                            >
                              {notif.type === 'deliverable' ? (
                                <FileCheck2 className="w-4 h-4" />
                              ) : (
                                <Bell className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#0F2438] truncate">
                                  {lang === 'en' ? notif.titleEn : notif.titleAr}
                                </span>
                                {!notif.read && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">
                                {lang === 'en' ? notif.bodyEn : notif.bodyAr}
                              </p>
                              <span className="text-[10px] text-slate-400 block tabular-nums">
                                {notif.createdAt?.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Floating Circular Quick-Action Buttons Stacked Under Hamburger Menu Position */}
      {!mobileMenuOpen && (
        <div className="absolute top-full mt-2.5 end-2.5 sm:end-4 z-30 flex flex-col items-center gap-2 pointer-events-none">
          {/* Sleek Floating Refresh Action Button */}
          <button
            type="button"
            onClick={handleHardRefresh}
            disabled={isRefreshing}
            data-testid="floating-refresh-btn"
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 hover:bg-[#0F2438] text-[#0F2438] hover:text-[#E5C887] border border-[#C6A052]/80 shadow-md backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer disabled:opacity-75"
            title={t('تحديث الصفحة والبيانات', 'Refresh Page & Data')}
            aria-label={t('تحديث الصفحة والبيانات', 'Refresh Page & Data')}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => dialPhoneNumber()}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0F2438]/95 hover:bg-[#163B65] text-[#E5C887] border border-[#C6A052]/70 shadow-md backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            title={t(`اتصال هاتفي مباشر ${siteConfig.phoneNumber}`, `Call ${siteConfig.phoneNumber}`)}
            aria-label={t('اتصال هاتفي مباشر', 'Direct Phone Call')}
          >
            <Phone className="w-4 h-4" />
          </button>

          {/* Floating Quick Access "أكواد OTP" Icon for Admin across Home & All Tabs */}
          {isAdminActive && hasPermission('activate_otp') && (
            <button
              type="button"
              onClick={() => onOpenQuickOtp?.()}
              data-testid="admin-floating-quick-otp-btn"
              className={`pointer-events-auto relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border shadow-md backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                pendingOtpCount > 0
                  ? 'bg-red-600 hover:bg-red-700 text-white border-red-200 animate-pulse'
                  : 'bg-[#0F2438]/95 hover:bg-[#163B65] text-[#E5C887] border-[#C6A052]/80'
              }`}
              title={
                pendingOtpCount > 0
                  ? t(`أكواد OTP (${pendingOtpCount} بانتظار التفعيل)`, `OTP Codes (${pendingOtpCount} pending)`)
                  : t('أكواد التفعيل (OTP)', 'OTP Activation Codes')
              }
              aria-label={t('أكواد التفعيل السريعة OTP', 'Quick OTP Codes')}
            >
              <KeyRound className="w-4 h-4" />
              {pendingOtpCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black leading-none flex items-center justify-center border-2 border-white shadow-sm animate-pulse tabular-nums">
                  {pendingOtpCount > 99 ? '99+' : pendingOtpCount}
                </span>
              )}
            </button>
          )}

          {/* Floating Quick Chat Widget — strictly visible ONLY to signed-in Clients, B2B Partners & Admin */}
          {(canAdminQuickChat || activeTraveler) && siteConfig.featureVisibility.showLiveChatWidget !== false && (() => {
            const floatingBadgeCount = canAdminQuickChat
              ? totalAdminUnreadCount
              : chatUnreadCount;
            const allProfilesMap = canAdminQuickChat ? getAllTravelers() : {};
            const previewThreads =
              unreadAdminThreads.length > 0
                ? unreadAdminThreads
                : adminThreadList.slice(0, 5);

            return (
              <div
                ref={floatingChatRef}
                className="relative flex flex-col items-center pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (canAdminQuickChat) {
                      setAdminQuickChatOpen((prev) => !prev);
                      return;
                    }
                    if (isDashboardMode) {
                      setAdminMode('live_editor');
                    }
                    onSelectTravelerSection('chat');
                  }}
                  className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#C6A052]/80 shadow-md backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    adminQuickChatOpen || (!canAdminQuickChat && travelerSection === 'chat')
                      ? 'bg-[#0F2438] text-[#E5C887] ring-2 ring-[#C6A052]/40'
                      : 'bg-[#0284C7]/95 hover:bg-[#0F2438] text-white hover:text-[#E5C887]'
                  }`}
                  title={
                    canAdminQuickChat
                      ? t('محادثات العملاء والشركات الفورية', 'Quick Live Client & B2B Chats')
                      : t('محادثة مباشرة مع إدارة مسارك', 'Direct Live Chat with Masarik')
                  }
                  aria-label={t('المحادثة الفورية', 'Quick Live Chat')}
                >
                  <MessageCircle className="w-4 h-4" />
                  {floatingBadgeCount > 0 && (
                    <span
                      className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black leading-none flex items-center justify-center border-2 border-white shadow-sm animate-pulse tabular-nums"
                      aria-label={t(
                        `${floatingBadgeCount} رسائل غير مقروءة`,
                        `${floatingBadgeCount} unread messages`
                      )}
                    >
                      {floatingBadgeCount > 99 ? '99+' : floatingBadgeCount}
                    </span>
                  )}
                </button>

                {/* Admin Quick-Cards Popover for Unread & Recent Incoming Messages */}
                {canAdminQuickChat && adminQuickChatOpen && (
                  <div className="absolute top-full mt-2 end-0 w-[min(320px,calc(100vw-24px))] bg-white rounded-2xl shadow-2xl border border-[#C6A052]/70 overflow-hidden z-50 animate-in fade-in slide-in-from-top duration-150">
                    <div className="bg-[#0F2438] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#C6A052]/40">
                      <div className="flex items-center gap-2 min-w-0">
                        <MessageCircle className="w-4 h-4 text-[#E5C887] shrink-0" />
                        <span className="text-xs font-black truncate">
                          {unreadAdminThreads.length > 0
                            ? t('رسائل جديدة بانتظار الرد', 'New Incoming Chats')
                            : t('المحادثات الفورية السريعة', 'Quick Live Chats')}
                        </span>
                        {totalAdminUnreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums shrink-0">
                            {totalAdminUnreadCount}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setAdminQuickChatOpen(false)}
                        className="p-1 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
                        aria-label={t('إغلاق', 'Close')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100">
                      {previewThreads.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500">
                          {t(
                            'لا توجد رسائل واردة حالياً.',
                            'No incoming chat messages yet.'
                          )}
                        </div>
                      ) : (
                        previewThreads.map((th) => {
                          const profile =
                            allProfilesMap[th.phoneId] ||
                            Object.values(allProfilesMap).find(
                              (p) =>
                                p.phone === th.phoneId ||
                                p.phoneNormalized === th.phoneId
                            );
                          const isB2B =
                            (th.accountType || profile?.accountType) === 'b2b_partner';
                          const senderTitle = isB2B
                            ? th.companyName ||
                              profile?.companyName ||
                              th.clientName ||
                              profile?.name ||
                              formatPhoneForDisplay(th.phoneId)
                            : th.clientName ||
                              (profile ? getTravelerDisplayNames(profile).fullDisplayName : '') ||
                              formatPhoneForDisplay(th.phoneId);
                          const unreadCount = th.unreadAdminCount || 0;

                          return (
                            <button
                              key={th.phoneId}
                              type="button"
                              onClick={() => {
                                setAdminQuickChatOpen(false);
                                onOpenAdminChat?.(th.phoneId);
                              }}
                              className={`w-full text-start px-3.5 py-2.5 flex items-start gap-2.5 transition cursor-pointer ${
                                unreadCount > 0
                                  ? 'bg-red-50/50 hover:bg-amber-50/70'
                                  : 'bg-white hover:bg-slate-50'
                              }`}
                            >
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                                  isB2B
                                    ? 'bg-[#0F2438] text-[#E5C887] border-[#C6A052]'
                                    : 'bg-sky-50 text-[#0284C7] border-sky-200'
                                }`}
                              >
                                {isB2B ? (
                                  <Building2 className="w-4 h-4" />
                                ) : (
                                  <span className="text-[11px] font-black">
                                    {senderTitle.slice(0, 1) || 'ع'}
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-black text-[#0F2438] truncate">
                                    {senderTitle}
                                  </span>
                                  {unreadCount > 0 && (
                                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums shrink-0">
                                      {unreadCount}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-black ${
                                      isB2B
                                        ? 'bg-[#C6A052]/25 text-[#0F2438] border border-[#C6A052]/50'
                                        : 'bg-sky-50 text-[#0369A1] border border-sky-200'
                                    }`}
                                  >
                                    {isB2B
                                      ? t('شركة شريكة B2B', 'B2B Partner')
                                      : t('عميل فردي', 'Individual Client')}
                                  </span>
                                  {th.lastMessageAt && (
                                    <span className="text-[10px] text-slate-400 font-semibold">
                                      {formatLastSeenRelative(th.lastMessageAt, false, lang)}
                                    </span>
                                  )}
                                </div>

                                {th.lastMessageText && (
                                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                                    {th.lastMessageText}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="p-2 bg-slate-50 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setAdminQuickChatOpen(false);
                          onOpenAdminChat?.();
                        }}
                        className="w-full py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t('فتح صندوق المحادثات المباشرة', 'Open Full Chat Inbox')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Floating Refresh Toast */}
      {showRefreshToast && (
        <div className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0F2438] text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl border border-[#C6A052]/50 flex items-center gap-2 animate-in fade-in slide-in-from-top duration-200 pointer-events-none">
          <RotateCw className="w-3.5 h-3.5 text-[#E5C887] animate-spin" />
          <span>{t('جاري تحديث البيانات...', 'Refreshing data...')}</span>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-2.5 animate-in slide-in-from-top duration-150 shadow-md">
          {/* Top Utility Controls in Drawer: Language Toggle & Super Admin Settings Gear */}
          <div
            data-testid="mobile-drawer-top-controls"
            className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100"
          >
            <button
              type="button"
              onClick={() => {
                toggleLang();
                setMobileMenuOpen(false);
              }}
              data-testid="mobile-drawer-lang-btn"
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black text-[#0F2438] bg-slate-100 hover:bg-slate-200 border border-[#C6A052]/40 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>{isAr ? 'English (EN)' : 'العربية (AR)'}</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openControlCenter();
                }}
                data-testid="mobile-drawer-settings-btn"
                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] border border-[#C6A052] transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span>{t('إعدادات مركز التحكم', 'Control Settings')}</span>
              </button>
            )}
          </div>

          {isAdminActive ? (
            <div
              data-testid="mobile-super-admin-profile-card"
              className="w-full rounded-2xl bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white p-3.5 border-2 border-[#C6A052] space-y-2.5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#C6A052]/20 border border-[#C6A052] text-[#E5C887] flex items-center justify-center shrink-0">
                    <Crown className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-white break-words">
                      {isSuperAdmin
                        ? `${SUPER_ADMIN_DISPLAY_NAME} - ${
                            siteConfig.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE
                          }`
                        : session?.name || t('مدير مساعد', 'Sub-Admin')}
                    </p>
                    {isSuperAdmin && (
                      <p className="text-[10.5px] font-mono text-[#E5C887] truncate" dir="ltr">
                        {siteConfig.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL}
                      </p>
                    )}
                  </div>
                </div>
                {(totalAdminUnreadCount > 0 || pendingOtpCount > 0) && (
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums shrink-0">
                    {totalAdminUnreadCount + pendingOtpCount} {t('تنبيه', 'alerts')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAdminMode('dashboard');
                  }}
                  className="flex-1 min-h-[34px] px-3 py-1.5 rounded-xl bg-[#C6A052] text-[#0A1926] text-[11px] font-black cursor-pointer text-center"
                >
                  {t('لوحة الإدارة الكاملة', 'Full Admin Dashboard')}
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openControlCenter();
                    }}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {t('مركز التحكم', 'Control Center')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (activeTraveler) {
                  handleTravelerTabClick('account');
                } else {
                  onOpenTravelerProfile();
                }
              }}
              className="w-full text-start px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black text-[#0F2438] bg-[#C6A052]/20 hover:bg-[#C6A052]/30 transition flex items-center justify-between border border-[#C6A052]/60"
            >
              <span className="flex items-center gap-2">
                {activeTraveler?.avatarUrl ? (
                  <img
                    src={getDisplayableDriveImageUrl(activeTraveler.avatarUrl)}
                    alt={travelerShortFullName}
                    loading="lazy"
                    decoding="async"
                    className="w-6 h-6 rounded-full object-cover border border-[#C6A052] shrink-0"
                  />
                ) : (
                  <UserCheck className="w-4 h-4 text-[#9E7B33]" />
                )}
                <span>
                  {activeTraveler
                    ? t(`ملف المسافر: ${travelerShortFullName}`, `Traveler Profile: ${travelerShortFullName}`)
                    : t('حسابي / ملف المسافر', 'My Account / Traveler Profile')}
                </span>
              </span>
              <span
                className={`text-[11px] font-bold ${
                  isClientAccountVerified(activeTraveler) ? 'text-emerald-800' : 'text-orange-700'
                }`}
              >
                {activeTraveler
                  ? isClientAccountVerified(activeTraveler)
                    ? t('✅ موثق', '✅ Verified')
                    : t('⚠️ غير موثق', '⚠️ Unverified')
                  : t('دخول', 'Sign In')}
              </span>
            </button>
          )}

          {tabs.map((tab) => {
            const isTabSelected = !travelerSection && currentTab === tab.index;
            return (
              <button
                key={tab.index}
                onClick={() => handleTabClick(tab.index)}
                className={`w-full text-start px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-between ${
                  isTabSelected ? 'bg-[#0F2438] text-white' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}

          <a
            href="/privacy.html"
            onClick={(e) => {
              if (onOpenPrivacyPolicy) {
                e.preventDefault();
                onOpenPrivacyPolicy();
              }
              setMobileMenuOpen(false);
            }}
            className="w-full text-start px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-between text-slate-700 hover:bg-slate-50"
          >
            <span>{t('سياسة الخصوصية', 'Privacy Policy')}</span>
          </a>

          <PWAInstallButton
            variant="desktop_drawer"
            onActionDone={() => setMobileMenuOpen(false)}
          />

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              handleHardRefresh();
            }}
            className="w-full px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5 border border-dashed border-slate-200 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#0F2438]" />
            <span>{t('تحديث الصفحة والبيانات', 'Reload Page & Data')}</span>
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{t(`خدمة العملاء: ${siteConfig.phoneNumber}`, `Support: ${siteConfig.phoneNumber}`)}</span>
            <span className="text-[#0284C7] font-semibold">{t('متاح 24 ساعة', 'Available 24/7')}</span>
          </div>
        </div>
      )}
    </header>
  );
};
