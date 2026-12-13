import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  X,
  Copy,
  Check,
  UserPlus,
  Search,
  Send,
  CheckCircle2,
  FolderOpen,
  Download,
  Eye,
  Trash2,
  Save,
  Megaphone,
  Settings,
  Users,
  FileText,
  KeyRound,
  RotateCcw,
  MessageCircle,
  AlertTriangle,
  Sparkles,
  Lock,
  Unlock,
  UserCog,
  LogOut,
  FileUp,
  Loader2,
  ExternalLink,
  HardDrive,
  RefreshCw,
  QrCode,
  Inbox,
  MessageSquare,
  MessageSquareText,
  Bell,
  BellRing,
  Plus,
  Volume2,
  Building2,
  Smartphone,
  LayoutDashboard,
  EyeOff,
  Upload,
  TrendingUp,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Clock,
  Wifi,
  Zap,
  Crown,
  Filter,
  Calendar,
  MapPin,
  History,
  FileCheck2,
  Award,
  FlaskConical,
  ArrowLeftRight,
} from 'lucide-react';
import { testConnection } from '../firebase';
import { subscribePlatformAnalytics, AnalyticsDashboardState } from '../utils/analyticsStore';
import {
  AdminPermission,
  AppointmentDetails,
  B2cVisaType,
  ChatMessage,
  ChatThreadSummary,
  ClientPriorityTier,
  DocumentReviewStatus,
  DriveEndpointScope,
  DriveStorageEndpoint,
  SubAdminAccount,
  TravelerProfile,
  VisaOrderStatus,
} from '../types/travel';
import { AppointmentQrPassModal } from './AppointmentQrPassModal';
import { AppointmentCalendarWidget } from './AppointmentCalendarWidget';
import { StageWhatsAppTemplatesModal } from './StageWhatsAppTemplatesModal';
import { AdminReportsPanel } from './AdminReportsPanel';
import { B2cVisasPanel } from './B2cVisasPanel';
import { DirectChatPanel } from './DirectChatPanel';
import { ChatSimulationWorkspace } from './ChatSimulationWorkspace';
import { DocumentMonitorPanel } from './DocumentMonitorPanel';
import { StaffPerformancePanel } from './StaffPerformancePanel';
import {
  dispatchStageWhatsAppNotification,
  getAutoWhatsAppOnStageChange,
  setAutoWhatsAppOnStageChange,
} from '../utils/orderStageWhatsAppHelpers';
import {
  collectUpcoming24hAppointmentAlerts,
} from '../utils/appointmentCalendarHelpers';
import {
  GlobalClientSearchResult,
  searchAdminClientsGlobal,
} from '../utils/staffPerformanceHelpers';
import {
  buildDocumentAuditTimeline,
  collectGlobalDocumentAuditRecords,
  computeDocumentMonitorStats,
  resolveDocumentReviewMeta,
} from '../utils/documentAuditHelpers';
import {
  NATIVE_FCM_TOKEN_EVENT,
  PUSH_LOG_UPDATED_EVENT,
  PushDiagnosticLog,
  buildPassportUpdateDirectUrl,
  getBrowserNotificationPermission,
  getLastPushDiagnosticLog,
  getNativeAndroidFcmToken,
  requestAndGetFcmToken,
  sendPassportExpiryBrowserNotification,
  sendTestCloudflareWorkerPush,
  showBrowserPushNotification,
  waitForNativeAndroidFcmToken,
} from '../utils/fcmPushService';
import { isRunningInApp } from '../utils/appEnvironment';
import {
  VISA_ORDER_STATUSES,
  TRAVELERS_UPDATED_EVENT,
  activateClientOrderCloud,
  adminCreateClientCloud,
  adminCreateOrUpgradeB2BPartnerCloud,
  adminInstantActivateClientCloud,
  adminRevertClientUnverifiedCloud,
  adminSendVerificationCodeNotificationCloud,
  adminUpdateClientTierCloud,
  approveAndDeliverDocumentCloud,
  buildActivationMagicLink,
  buildAdminForwardActivationMessage,
  buildAdminVerificationCodeWhatsAppMessage,
  buildOrderCodeFromPhone,
  cleanupCompletedOrderAttachmentsCloud,
  compressImageToDataUrl,
  computeStorageUsageStats,
  deleteTravelerProfilePermanentlyCloud,
  digitsOnly,
  ensureClientFourDigitCodeCloud,
  exportAllDataBackupJson,
  forceRefreshClientsFromServerCloud,
  formatLastSeenRelative,
  formatPhoneForDisplay,
  getAllTravelers,
  getOrderStatusStageIndex,
  getRelationshipLabel,
  getTravelerDisplayNames,
  isOtpActiveAndUnexpired,
  isUserCurrentlyOnline,
  markB2cVisaExitedCloud,
  normalizeOrderStatusValue,
  normalizePhone,
  previewOldCompletedAttachmentsCleanup,
  readFileAsAiDataUrl,
  removeIssuedDeliverableCloud,
  sortProfilesByPresence,
  splitPassportName,
  updateAdminPin,
  updateDocumentReviewStatusCloud,
  updateTravelerProfileDetails,
  uploadAndAddDocumentToTravelerCloud,
  upsertB2cVisaTravelerCloud,
} from '../utils/travelerStore';
import {
  fetchChatMessagesForResponseAnalysisCloud,
  getLocalAdminClearedAt,
  playChatNotificationChime,
  subscribeAllChatThreads,
} from '../utils/chatStore';
import {
  MAX_PDF_BYTES,
  buildDescriptiveFilename,
  downloadCloudFile,
  fetchFileAsBase64WithMime,
  getDisplayableDriveImageUrl,
  getDriveViewUrl,
} from '../utils/firebaseStorageHelper';
import {
  analyzePassportWithGemini,
  checkDocumentClarityWithGemini,
} from '../utils/geminiPassportService';
import { evaluatePassportValidity } from '../utils/passportValidity';
import {
  ALL_ADMIN_PERMISSIONS,
  ADMIN_AUTH_UPDATED_EVENT,
  PERMISSION_LABELS,
  createSubAdmin,
  deleteSubAdmin,
  getAdminFcmStatusCloud,
  getSubAdmins,
  saveAdminFcmTokenCloud,
  subscribeNotificationSettingsTokens,
  updateSubAdminPermissions,
} from '../utils/adminAuthStore';
import {
  AnnouncementStyle,
  DEFAULT_PRIMARY_DRIVE_WEBAPP_URL,
  DEFAULT_SITE_CONFIG,
  RetentionDaysOption,
  SiteConfig,
  fetchSiteConfigFromCloud,
  getSiteConfig,
  resetSiteConfig,
  saveSiteConfig,
  saveSiteConfigToCloudStrict,
  useSiteConfig,
} from '../utils/siteConfigStore';
import {
  deleteCmsCustomItem,
  resetAllCmsOverrides,
  restoreCmsElement,
  useCmsState,
} from '../utils/cmsStore';
import { translateOrderStatus } from '../data/travelData';
import { buildSmsSendUrl, buildWhatsAppSendUrl, openWhatsApp } from '../utils/communication';
import { getPendingOtpClients } from '../utils/adminOtpHelpers';
import {
  hasClientActiveOrder,
  isClientAccountVerified,
  isClientOrderCompleted,
} from '../utils/whatsappHelpers';
import {
  buildB2cExitReminderWhatsAppMessage,
  calculateExpectedExitDate,
  evaluateB2cExitCountdown,
  formatB2cVisaTypeLabel,
  getTodayIsoDate,
  isB2cUrgentOrWarning,
} from '../utils/b2cVisaHelpers';
import {
  CLIENT_PRIORITY_TIERS,
  ClientEngagementAnalysis,
  RegistrationDatePreset,
  analyzeClientEngagement,
  buildDocumentReminderWhatsAppMessage,
  collectClientFilterOptions,
  evaluateClientDocumentStaleness,
  getClientTierConfig,
  matchesAdvancedClientFilters,
} from '../utils/clientReportsHelpers';
import { useLanguage } from '../contexts/LanguageContext';
import { useAdmin } from '../contexts/AdminContext';

type DashboardTab =
  | 'individuals'
  | 'b2c_visas'
  | 'b2b_partners'
  | 'live_chat'
  | 'messages_otp'
  | 'ads'
  | 'doc_monitor'
  | 'reports'
  | 'staff_performance'
  | 'settings';
type ClientModalTab =
  | 'basic_passport'
  | 'documents'
  | 'order_stages'
  | 'appointment_calendar'
  | 'b2c_visa'
  | 'private_notes';
type OrderFilter =
  | 'all'
  | 'eng_highly_likely'
  | 'eng_dormant'
  | 'stale_docs'
  | 'tier_vip'
  | 'tier_new'
  | 'tier_delayed'
  | 'verified'
  | 'unverified'
  | 'active'
  | 'no_orders'
  | 'b2c'
  | 'online'
  | 'with_files'
  | 'completed'
  | 'expiring_passports';

interface AdminDashboardWorkspaceProps {
  requestedChat?: { phone: string; nonce: number } | null;
  requestedFolder?: {
    phone: string;
    nonce: number;
    tab?: ClientModalTab;
    focusPassport?: boolean;
  } | null;
  requestedTab?: { tab: DashboardTab; nonce: number } | null;
}

export const AdminDashboardWorkspace: React.FC<AdminDashboardWorkspaceProps> = ({
  requestedChat,
  requestedFolder,
  requestedTab,
}) => {
  const { lang, isAr, dir, t } = useLanguage();
  const {
    session,
    isSuperAdmin,
    isEditUnlocked,
    toggleEditLock,
    unlockEditMode,
    hasPermission,
    setAdminMode,
    togglePersonalAccountMode,
    openControlCenter,
    openOuterAdsModal,
    logoutAdmin,
  } = useAdmin();
  const cmsState = useCmsState();

  const canManageClients = hasPermission('manage_clients');
  const canActivateOtp = hasPermission('activate_otp');
  const canEditContent = hasPermission('edit_content');
  const canDeleteRecords = hasPermission('delete_records');

  const getDefaultTab = (): DashboardTab => {
    if (canManageClients) return 'individuals';
    if (canActivateOtp) return 'messages_otp';
    if (canEditContent) return 'ads';
    return 'settings';
  };

  const [activeTab, setActiveTab] = useState<DashboardTab>(getDefaultTab);

  // Tab 1 & 2: Clients, B2B Partners, Live Chat, Orders, Files & OTP
  const [travelers, setTravelers] = useState<TravelerProfile[]>([]);
  const [chatThreads, setChatThreads] = useState<Record<string, ChatThreadSummary>>({});
  const [chatMessagesByPhone, setChatMessagesByPhone] = useState<Record<string, ChatMessage[]>>({});
  const [activeChatPhone, setActiveChatPhone] = useState<string | null>(null);
  const [chatInboxFilter, setChatInboxFilter] = useState<'all' | 'individual' | 'b2b_partner'>('all');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [liveChatViewMode, setLiveChatViewMode] = useState<'live' | 'simulator'>('live');
  const [, setPresenceTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const deferredGlobalSearchQuery = useDeferredValue(globalSearchQuery);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearchActiveIndex, setGlobalSearchActiveIndex] = useState(0);
  const globalSearchContainerRef = useRef<HTMLDivElement>(null);
  const globalSearchInputRef = useRef<HTMLInputElement>(null);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [regDatePreset, setRegDatePreset] = useState<RegistrationDatePreset>('all');
  const [regDateFrom, setRegDateFrom] = useState('');
  const [regDateTo, setRegDateTo] = useState('');
  const [visaTypeFilter, setVisaTypeFilter] = useState('');
  const [b2bSearchQuery, setB2bSearchQuery] = useState('');
  const deferredB2bSearchQuery = useDeferredValue(b2bSearchQuery);
  const [b2bOnlineOnly, setB2bOnlineOnly] = useState(false);
  const [dbConnectionState, setDbConnectionState] = useState<'connected' | 'syncing' | 'offline'>(
    () => (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'connected')
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => new Date().toISOString());
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [manualRefreshFeedback, setManualRefreshFeedback] = useState<string | null>(null);
  const [b2bCompanyName, setB2bCompanyName] = useState('');
  const [b2bContactName, setB2bContactName] = useState('');
  const [b2bPhone, setB2bPhone] = useState('');
  const [b2bPin, setB2bPin] = useState('');
  const [isCreatingB2B, setIsCreatingB2B] = useState(false);
  const [b2bCreateFeedback, setB2bCreateFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showUpgradeB2B, setShowUpgradeB2B] = useState(false);
  const [upgradeCompanyName, setUpgradeCompanyName] = useState('');
  const [upgradeContactName, setUpgradeContactName] = useState('');
  const [isUpgradingB2B, setIsUpgradingB2B] = useState(false);
  const [upgradeB2BFeedback, setUpgradeB2BFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [docNoteDrafts, setDocNoteDrafts] = useState<Record<string, string>>({});
  const [updatingDocStatusId, setUpdatingDocStatusId] = useState<string | null>(null);
  const [showAllOtpClients, setShowAllOtpClients] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [togglingVerifyPhone, setTogglingVerifyPhone] = useState<string | null>(null);
  const [updatingTierPhone, setUpdatingTierPhone] = useState<string | null>(null);
  const [sendingVerifyNotifPhone, setSendingVerifyNotifPhone] = useState<string | null>(null);
  const [verifyActionFeedback, setVerifyActionFeedback] = useState<{
    phone: string;
    ok: boolean;
    text: string;
  } | null>(null);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [platformAnalytics, setPlatformAnalytics] = useState<AnalyticsDashboardState | null>(null);
  const [showDailyAnalyticsModal, setShowDailyAnalyticsModal] = useState(false);

  // Client Folder Detail (Unified Centered Control Modal)
  const [selectedClientPhone, setSelectedClientPhone] = useState<string | null>(null);
  const [clientModalTab, setClientModalTab] = useState<ClientModalTab>('basic_passport');
  const [b2cDraftVisaType, setB2cDraftVisaType] = useState<B2cVisaType>('umrah_b2c');
  const [b2cDraftEntryDate, setB2cDraftEntryDate] = useState<string>(() => getTodayIsoDate());
  const [b2cDraftStayDays, setB2cDraftStayDays] = useState<number>(30);
  const [b2cDraftNotes, setB2cDraftNotes] = useState<string>('');
  const [isSavingB2cModal, setIsSavingB2cModal] = useState(false);
  const [b2cModalFeedback, setB2cModalFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPassportFullName, setEditPassportFullName] = useState('');
  const [editPassportFullNameEn, setEditPassportFullNameEn] = useState('');
  const [editPassportFullNameAr, setEditPassportFullNameAr] = useState('');
  const [editPassportNumber, setEditPassportNumber] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editPassportIssueDate, setEditPassportIssueDate] = useState('');
  const [editPassportExpiry, setEditPassportExpiry] = useState('');
  const [editNationality, setEditNationality] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editVisaDocumentNumber, setEditVisaDocumentNumber] = useState('');
  const [editSaudiSponsorId, setEditSaudiSponsorId] = useState('');
  const [editApplicantNameAr, setEditApplicantNameAr] = useState('');
  const [editApplicantNameEn, setEditApplicantNameEn] = useState('');
  const [editDocumentPassportNumber, setEditDocumentPassportNumber] = useState('');
  const [editPortOfEntry, setEditPortOfEntry] = useState('');
  const [adminCopiedKey, setAdminCopiedKey] = useState<string | null>(null);
  const [isAutoWhatsAppEnabled, setIsAutoWhatsAppEnabled] = useState<boolean>(() =>
    getAutoWhatsAppOnStageChange()
  );
  const [showStageTemplatesModal, setShowStageTemplatesModal] = useState<boolean>(false);

  const handleToggleAutoWhatsApp = (enabled: boolean) => {
    setIsAutoWhatsAppEnabled(enabled);
    setAutoWhatsAppOnStageChange(enabled);
  };
  const [editOrderStatus, setEditOrderStatus] = useState<VisaOrderStatus>('none');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [editAdminPrivateNotes, setEditAdminPrivateNotes] = useState('');
  const [expandedClientPhones, setExpandedClientPhones] = useState<Record<string, boolean>>({});
  const [editApptServiceType, setEditApptServiceType] = useState('');
  const [editApptDate, setEditApptDate] = useState('');
  const [editApptTime, setEditApptTime] = useState('');
  const [editApptLocation, setEditApptLocation] = useState('');
  const [editApptReference, setEditApptReference] = useState('');
  const [showAdminQrPreview, setShowAdminQrPreview] = useState(false);
  const [folderSavedMsg, setFolderSavedMsg] = useState('');
  const [stageUpdatedPhone, setStageUpdatedPhone] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<TravelerProfile | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isAdminScanningPassport, setIsAdminScanningPassport] = useState(false);
  const [isUploadingAdminPassport, setIsUploadingAdminPassport] = useState(false);
  const [adminPassportAiBadge, setAdminPassportAiBadge] = useState(false);
  const [adminPassportAiMsg, setAdminPassportAiMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [adminClarityWarning, setAdminClarityWarning] = useState<string | null>(null);
  const adminPassportInputRef = useRef<HTMLInputElement>(null);
  const adminPassportExpiryInputRef = useRef<HTMLInputElement>(null);
  const [highlightAdminPassport, setHighlightAdminPassport] = useState(false);
  const deliverableFormRef = useRef<HTMLDivElement>(null);
  const [isBatchApprovingDocs, setIsBatchApprovingDocs] = useState(false);
  const [expandedDocAuditIds, setExpandedDocAuditIds] = useState<Record<string, boolean>>({});
  const pendingModalTabRef = useRef<ClientModalTab | null>(null);
  const [previewDocImage, setPreviewDocImage] = useState<{
    label: string;
    dataUrl: string;
    downloadName?: string;
  } | null>(null);

  // Final Completion Deliverable Upload State (Admin -> Client Account)
  const [deliverableTypeChoice, setDeliverableTypeChoice] = useState('تذكرة طيران');
  const [customDeliverableType, setCustomDeliverableType] = useState('');
  const [deliverableNotes, setDeliverableNotes] = useState('');
  const [deliverableFile, setDeliverableFile] = useState<File | null>(null);
  const [deliverablePreviewUrl, setDeliverablePreviewUrl] = useState<string | null>(null);
  const [isSendingDeliverable, setIsSendingDeliverable] = useState(false);
  const [deliverableFeedback, setDeliverableFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [confirmDeleteDeliverableId, setConfirmDeleteDeliverableId] = useState<string | null>(null);
  const [replacingDeliverable, setReplacingDeliverable] = useState<{
    id: string;
    docTypeLabel: string;
  } | null>(null);

  // Storage Quota Monitor & Old Completed Attachments Cleanup
  const liveSiteConfig = useSiteConfig();
  const [cleanupAgeDays, setCleanupAgeDays] = useState<RetentionDaysOption>(
    () => getSiteConfig().retentionDays
  );
  const [isSavingRetention, setIsSavingRetention] = useState(false);
  const [retentionFeedback, setRetentionFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const retentionDirtyRef = useRef(false);
  const [confirmCleanupStep, setConfirmCleanupStep] = useState(false);
  const [isCleaningStorage, setIsCleaningStorage] = useState(false);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);

  // Tab 3 & 4: Ads, Site Config & CMS
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(() => getSiteConfig());
  const [contentSavedMsg, setContentSavedMsg] = useState('');
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [driveSavedMsg, setDriveSavedMsg] = useState('');
  const [driveErrorMsg, setDriveErrorMsg] = useState('');
  const [newDriveLabel, setNewDriveLabel] = useState('');
  const [newDriveUrl, setNewDriveUrl] = useState('');
  const [newDriveScope, setNewDriveScope] = useState<DriveEndpointScope>('all');
  const [confirmResetCms, setConfirmResetCms] = useState(false);
  const [fcmSavedMsg, setFcmSavedMsg] = useState('');
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [nativeBridgeToken, setNativeBridgeToken] = useState<string>(() => getNativeAndroidFcmToken());
  const [adminCloudTokens, setAdminCloudTokens] = useState<string[]>([]);
  const [lastPushLog, setLastPushLog] = useState<PushDiagnosticLog | null>(() => getLastPushDiagnosticLog());
  const [isTestingWorkerPush, setIsTestingWorkerPush] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>(
    () => getSiteConfig().geminiApiKey || ''
  );
  const [showGeminiKeyPlain, setShowGeminiKeyPlain] = useState(false);
  const [isSavingGeminiKey, setIsSavingGeminiKey] = useState(false);
  const [geminiKeyFeedback, setGeminiKeyFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const geminiKeyDirtyRef = useRef(false);

  // Real-time Instant Admin Alert (Audio Chime + Top Banner for Incoming OTP Requests)
  const [alertSoundEnabled, setAlertSoundEnabled] = useState(true);
  const [realtimeAlert, setRealtimeAlert] = useState<{
    phone: string;
    name: string;
    otp: string;
    isPendingVerification: boolean;
    timestamp: string;
  } | null>(null);
  const baselineHydratedRef = useRef(false);
  const mountTimestampRef = useRef(Date.now());
  const seenClientStateRef = useRef<Map<string, { verified: boolean; otpGeneratedAt: string }>>(
    new Map()
  );

  // Compact Floating Notifications Popover for General Manager
  const [showBellPopover, setShowBellPopover] = useState(false);
  const [bellPermission, setBellPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [isActivatingBellPush, setIsActivatingBellPush] = useState(false);
  const [isTestingBellPush, setIsTestingBellPush] = useState(false);
  const [bellFeedback, setBellFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [hasAdminFcmToken, setHasAdminFcmToken] = useState(false);

  useEffect(() => {
    let active = true;
    const checkFcmStatus = async () => {
      const perm = getBrowserNotificationPermission();
      if (!active) return;
      setBellPermission(perm);
      if (session?.adminId) {
        const st = await getAdminFcmStatusCloud(session.adminId);
        if (active) {
          setHasAdminFcmToken(Boolean(st.fcmToken && st.enabled));
        }
      }
    };
    void checkFcmStatus();
    return () => {
      active = false;
    };
  }, [session?.adminId]);

  // Tab 4: Sub-Admins & Security Settings
  const [subAdmins, setSubAdmins] = useState<SubAdminAccount[]>(() => getSubAdmins());
  const [subName, setSubName] = useState('');
  const [subPin, setSubPin] = useState('');
  const [subPerms, setSubPerms] = useState<AdminPermission[]>(['manage_clients', 'activate_otp']);
  const [subAdminMsg, setSubAdminMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [confirmPinDraft, setConfirmPinDraft] = useState('');
  const [pinChangeFeedback, setPinChangeFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [backupMsg, setBackupMsg] = useState('');

  const playAdminAlertChime = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (freq: number, startOffset: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration);
      };

      playTone(880, 0, 0.22);
      playTone(1174.66, 0.16, 0.28);
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 650);
    } catch {
      // Autoplay blocked or Web Audio unsupported — visual banner still alerts immediately
    }
  };

  const loadTravelers = () => {
    const map = getAllTravelers();
    const list = Object.values(map).sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
    setTravelers(list);
  };

  const chatUnreadBaselineRef = useRef(false);
  const prevTotalUnreadChatRef = useRef(0);
  const individualsListRef = useRef<HTMLDivElement>(null);

  const handleKpiFilterClick = (filter: OrderFilter) => {
    setOrderFilter(filter);
    window.setTimeout(() => {
      individualsListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  useEffect(() => {
    loadTravelers();
    setSiteDraft(getSiteConfig());
    setSubAdmins(getSubAdmins());
    void fetchSiteConfigFromCloud().then((fresh) => {
      setSiteDraft(fresh);
      if (!retentionDirtyRef.current) {
        setCleanupAgeDays(fresh.retentionDays);
      }
      if (!geminiKeyDirtyRef.current) {
        setGeminiKeyInput(fresh.geminiApiKey || '');
      }
    });
    const onTravelersUpdate = () => {
      loadTravelers();
      setLastSyncedAt(new Date().toISOString());
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        setDbConnectionState('connected');
      }
    };
    const onAuthUpdate = () => setSubAdmins(getSubAdmins());
    const onOnline = () => {
      setDbConnectionState('connected');
      void forceRefreshClientsFromServerCloud().then((res) => {
        if (res.ok) {
          loadTravelers();
          setLastSyncedAt(res.syncedAt);
        }
      });
    };
    const onOffline = () => setDbConnectionState('offline');
    window.addEventListener(TRAVELERS_UPDATED_EVENT, onTravelersUpdate);
    window.addEventListener(ADMIN_AUTH_UPDATED_EVENT, onAuthUpdate);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const checkLiveFirestore = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setDbConnectionState('offline');
        return;
      }
      const reachable = await testConnection(0);
      setDbConnectionState(reachable ? 'connected' : 'offline');
      if (reachable) {
        setLastSyncedAt(new Date().toISOString());
      }
    };
    void checkLiveFirestore();
    const healthInterval = window.setInterval(() => {
      void checkLiveFirestore();
    }, 45000);

    return () => {
      window.clearInterval(healthInterval);
      window.removeEventListener(TRAVELERS_UPDATED_EVENT, onTravelersUpdate);
      window.removeEventListener(ADMIN_AUTH_UPDATED_EVENT, onAuthUpdate);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleManualCloudRefresh = async () => {
    if (isManualRefreshing) return;
    setIsManualRefreshing(true);
    setDbConnectionState('syncing');
    setManualRefreshFeedback(null);
    try {
      await testConnection(0);
      const [clientsRes] = await Promise.all([
        forceRefreshClientsFromServerCloud(),
        fetchSiteConfigFromCloud(),
      ]);
      loadTravelers();
      setLastSyncedAt(clientsRes.syncedAt || new Date().toISOString());
      if (clientsRes.ok) {
        setDbConnectionState('connected');
        setManualRefreshFeedback(
          t(
            `تمت المزامنة الفورية (${clientsRes.count} عميل)`,
            `Live synced (${clientsRes.count} clients)`
          )
        );
      } else {
        setDbConnectionState(
          typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'connected'
        );
        setManualRefreshFeedback(
          t('تم تحديث القائمة من التخزين المتاح', 'Refreshed from available cache')
        );
      }
    } catch {
      setDbConnectionState(
        typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'connected'
      );
    } finally {
      setIsManualRefreshing(false);
      window.setTimeout(() => setManualRefreshFeedback(null), 3200);
    }
  };

  useEffect(() => {
    setSiteDraft((prev) =>
      prev.retentionDays === liveSiteConfig.retentionDays &&
      (prev.geminiApiKey || '') === (liveSiteConfig.geminiApiKey || '')
        ? prev
        : {
            ...prev,
            retentionDays: liveSiteConfig.retentionDays,
            geminiApiKey: liveSiteConfig.geminiApiKey || '',
          }
    );
    if (!retentionDirtyRef.current) {
      setCleanupAgeDays(liveSiteConfig.retentionDays);
    }
    if (!geminiKeyDirtyRef.current) {
      setGeminiKeyInput(liveSiteConfig.geminiApiKey || '');
    }
  }, [liveSiteConfig.retentionDays, liveSiteConfig.geminiApiKey]);

  // Live Firestore Chat Threads Inbox Subscription & 15s Presence UI Ticker
  useEffect(() => {
    let active = true;
    const unsubChats = subscribeAllChatThreads((threadsMap) => {
      setChatThreads(threadsMap);
      void fetchChatMessagesForResponseAnalysisCloud(threadsMap).then((msgsMap) => {
        if (active) {
          setChatMessagesByPhone(msgsMap);
        }
      });
      const nextTotalUnread = Object.values(threadsMap).reduce(
        (acc, th) => acc + (typeof th.unreadAdminCount === 'number' ? th.unreadAdminCount : 0),
        0
      );
      if (!chatUnreadBaselineRef.current) {
        chatUnreadBaselineRef.current = true;
        prevTotalUnreadChatRef.current = nextTotalUnread;
      } else {
        if (nextTotalUnread > prevTotalUnreadChatRef.current && alertSoundEnabled) {
          playChatNotificationChime();
        }
        prevTotalUnreadChatRef.current = nextTotalUnread;
      }
    });

    const tickId = window.setInterval(() => {
      setPresenceTick((n) => n + 1);
    }, 15000);

    return () => {
      active = false;
      unsubChats();
      window.clearInterval(tickId);
    };
  }, [alertSoundEnabled]);

  useEffect(() => {
    const unsub = subscribePlatformAnalytics((state) => {
      setPlatformAnalytics(state);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!requestedChat || !canManageClients) return;
    setSelectedClientPhone(null);
    setChatInboxFilter('all');
    setChatSearchQuery('');
    setActiveTab('live_chat');
    if (requestedChat.phone) {
      const targetDigits = requestedChat.phone.replace(/\D/g, '');
      const matched = travelers.find(
        (tr) =>
          tr.phone === requestedChat.phone ||
          tr.phoneNormalized === targetDigits ||
          tr.phone.replace(/\D/g, '') === targetDigits
      );
      setActiveChatPhone(matched ? matched.phone : targetDigits || requestedChat.phone);
    }
  }, [requestedChat?.nonce]);

  const focusAdminPassportEditor = () => {
    setClientModalTab('basic_passport');
    setHighlightAdminPassport(true);
    window.setTimeout(() => {
      adminPassportExpiryInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      adminPassportExpiryInputRef.current?.focus();
    }, 140);
    window.setTimeout(() => setHighlightAdminPassport(false), 3200);
  };

  useEffect(() => {
    if (!requestedFolder || !canManageClients || !requestedFolder.phone) return;
    const targetDigits = requestedFolder.phone.replace(/\D/g, '');
    const matched = travelers.find(
      (tr) =>
        tr.phone === requestedFolder.phone ||
        tr.phoneNormalized === targetDigits ||
        tr.phone.replace(/\D/g, '') === targetDigits
    );
    if (matched) {
      setActiveTab(matched.accountType === 'b2b_partner' ? 'b2b_partners' : 'individuals');
      setSelectedClientPhone(matched.phone);
    } else {
      setActiveTab('individuals');
      setSelectedClientPhone(requestedFolder.phone);
    }
    if (requestedFolder.tab) {
      setClientModalTab(requestedFolder.tab);
    }
    if (requestedFolder.focusPassport) {
      focusAdminPassportEditor();
    }
  }, [requestedFolder?.nonce]);

  useEffect(() => {
    if (!requestedTab) return;
    setSelectedClientPhone(null);
    setActiveTab(requestedTab.tab);
  }, [requestedTab?.nonce]);

  useEffect(() => {
    setNativeBridgeToken(getNativeAndroidFcmToken());
    const unsubNotifSettings = subscribeNotificationSettingsTokens(({ adminFcmTokens }) => {
      setAdminCloudTokens(adminFcmTokens);
    });
    const onTokenEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ token?: string }>).detail;
      const tk = (detail?.token || getNativeAndroidFcmToken()).trim();
      if (tk) setNativeBridgeToken(tk);
    };
    const onPushLogEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<PushDiagnosticLog>).detail;
      if (detail) {
        setLastPushLog(detail);
      } else {
        setLastPushLog(getLastPushDiagnosticLog());
      }
    };
    window.addEventListener(NATIVE_FCM_TOKEN_EVENT, onTokenEvent);
    window.addEventListener(PUSH_LOG_UPDATED_EVENT, onPushLogEvent);
    return () => {
      unsubNotifSettings();
      window.removeEventListener(NATIVE_FCM_TOKEN_EVENT, onTokenEvent);
      window.removeEventListener(PUSH_LOG_UPDATED_EVENT, onPushLogEvent);
    };
  }, []);

  // Arm instant audio + visual alert whenever a new pending OTP request arrives live
  useEffect(() => {
    const nextMap = new Map<string, { verified: boolean; otpGeneratedAt: string }>();
    for (const tr of travelers) {
      nextMap.set(tr.phone, {
        verified: isClientAccountVerified(tr),
        otpGeneratedAt: tr.otpGeneratedAt || '',
      });
    }

    if (!baselineHydratedRef.current) {
      if (travelers.length > 0 || Date.now() - mountTimestampRef.current > 2500) {
        seenClientStateRef.current = nextMap;
        baselineHydratedRef.current = true;
      }
      return;
    }

    let triggeredClient: TravelerProfile | null = null;
    for (const tr of travelers) {
      const prev = seenClientStateRef.current.get(tr.phone);
      const isNewClient = !prev;
      const isFreshOtpRequest =
        Boolean(prev) &&
        !isClientAccountVerified(tr) &&
        Boolean(tr.otpGeneratedAt) &&
        prev?.otpGeneratedAt !== tr.otpGeneratedAt;

      if (isNewClient || isFreshOtpRequest) {
        triggeredClient = tr;
        break;
      }
    }

    seenClientStateRef.current = nextMap;

    if (triggeredClient) {
      const displayName = getTravelerDisplayNames(triggeredClient).fullDisplayName;
      setRealtimeAlert({
        phone: triggeredClient.phone,
        name: displayName || triggeredClient.phone,
        otp: triggeredClient.otp || '',
        isPendingVerification: !isClientAccountVerified(triggeredClient),
        timestamp: new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
      if (alertSoundEnabled) {
        playAdminAlertChime();
      }
    }
  }, [travelers, alertSoundEnabled, isAr]);

  const selectedClient = selectedClientPhone
    ? travelers.find((tr) => tr.phone === selectedClientPhone) || null
    : null;

  useEffect(() => {
    if (selectedClient) {
      const names = getTravelerDisplayNames(selectedClient);
      setEditFirstName(names.firstName);
      setEditLastName(names.lastName);
      const fullEn = selectedClient.passportFullNameEn || selectedClient.passportFullName || '';
      setEditPassportFullName(fullEn);
      setEditPassportFullNameEn(fullEn);
      setEditPassportFullNameAr(selectedClient.passportFullNameAr || '');
      setEditPassportNumber(selectedClient.passportNumber || '');
      setEditBirthDate(selectedClient.birthDate || '');
      setEditPassportIssueDate(selectedClient.passportIssueDate || '');
      setEditPassportExpiry(selectedClient.passportExpiryDate || '');
      setEditNationality(selectedClient.nationality || '');
      setEditCity(selectedClient.city || '');
      setEditVisaDocumentNumber(selectedClient.visaDocumentNumber || '');
      setEditSaudiSponsorId(selectedClient.saudiSponsorId || '');
      setEditApplicantNameAr(selectedClient.applicantNameAr || '');
      setEditApplicantNameEn(selectedClient.applicantNameEn || '');
      setEditDocumentPassportNumber(selectedClient.documentPassportNumber || '');
      setEditPortOfEntry(selectedClient.portOfEntry || '');
      setAdminCopiedKey(null);
      setEditOrderStatus(normalizeOrderStatusValue(selectedClient.orderStatus));
      setEditAdminNotes(selectedClient.adminNotes || '');
      setEditAdminPrivateNotes(selectedClient.adminPrivateNotes || '');
      setEditApptServiceType(
        selectedClient.appointmentDetails?.serviceType || selectedClient.preferredVisaType || ''
      );
      setEditApptDate(selectedClient.appointmentDetails?.appointmentDate || '');
      setEditApptTime(selectedClient.appointmentDetails?.appointmentTime || '');
      setEditApptLocation(selectedClient.appointmentDetails?.location || '');
      setEditApptReference(selectedClient.appointmentDetails?.referenceNumber || '');
      setShowAdminQrPreview(false);
      setFolderSavedMsg('');
      setDeliverableFile(null);
      setDeliverablePreviewUrl(null);
      setDeliverableNotes('');
      setCustomDeliverableType('');
      setDeliverableFeedback(null);
      setConfirmDeleteDeliverableId(null);
      setReplacingDeliverable(null);
      setShowUpgradeB2B(false);
      setUpgradeCompanyName(selectedClient.companyName || '');
      setUpgradeContactName(selectedClient.contactPersonName || names.fullDisplayName || '');
      setUpgradeB2BFeedback(null);
      const initialDocNotes: Record<string, string> = {};
      for (const docItem of selectedClient.documents || []) {
        if (docItem.statusNote) {
          initialDocNotes[docItem.id] = docItem.statusNote;
        }
      }
      setDocNoteDrafts(initialDocNotes);
      setB2cDraftVisaType(selectedClient.b2cVisa?.visaType || 'umrah_b2c');
      setB2cDraftEntryDate(selectedClient.b2cVisa?.entryDate || getTodayIsoDate());
      setB2cDraftStayDays(selectedClient.b2cVisa?.stayDays || 30);
      setB2cDraftNotes(selectedClient.b2cVisa?.notes || '');
      setB2cModalFeedback(null);
    }
  }, [selectedClientPhone, travelers.length]);

  useEffect(() => {
    setAdminPassportAiBadge(false);
    setAdminPassportAiMsg(null);
    setAdminClarityWarning(null);
    if (pendingModalTabRef.current) {
      setClientModalTab(pendingModalTabRef.current);
      pendingModalTabRef.current = null;
    } else {
      setClientModalTab('basic_passport');
    }
    setB2cModalFeedback(null);
  }, [selectedClientPhone]);

  const globalSearchResults = useMemo(
    () => searchAdminClientsGlobal(travelers, deferredGlobalSearchQuery, 8),
    [travelers, deferredGlobalSearchQuery]
  );

  useEffect(() => {
    setGlobalSearchActiveIndex(0);
  }, [deferredGlobalSearchQuery]);

  useEffect(() => {
    if (!canManageClients) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        globalSearchContainerRef.current &&
        !globalSearchContainerRef.current.contains(event.target as Node)
      ) {
        setIsGlobalSearchOpen(false);
      }
    };
    const handleGlobalSearchShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsGlobalSearchOpen(true);
        globalSearchInputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleGlobalSearchShortcut);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleGlobalSearchShortcut);
    };
  }, [canManageClients]);

  const handleOpenClientFromAnyTab = (phone: string, initialTab?: ClientModalTab) => {
    if (!canManageClients) return;
    if (initialTab) {
      pendingModalTabRef.current = initialTab;
      setClientModalTab(initialTab);
    }
    setSelectedClientPhone(phone);
  };

  const handleSelectGlobalSearchResult = (
    result: GlobalClientSearchResult,
    overrideTab?: ClientModalTab
  ) => {
    const resolvedTab: ClientModalTab | undefined =
      overrideTab ||
      (result.matchField === 'passport' || result.matchField === 'family_passport'
        ? 'basic_passport'
        : undefined);
    setIsGlobalSearchOpen(false);
    handleOpenClientFromAnyTab(result.profile.phone, resolvedTab);
  };

  const handleSaveAppointmentFromWidget = (appt: AppointmentDetails) => {
    if (!selectedClient || !canManageClients) return;
    const actorMeta = {
      actorName: session?.name || 'المدير العام',
      actorId: session?.adminId,
    };
    updateTravelerProfileDetails(
      selectedClient.phone,
      {
        appointmentDetails: appt,
      },
      actorMeta
    );
    setEditApptServiceType(appt.serviceType || '');
    setEditApptDate(appt.appointmentDate || '');
    setEditApptTime(appt.appointmentTime || '');
    setEditApptLocation(appt.location || '');
    setEditApptReference(appt.referenceNumber || '');
    loadTravelers();
  };

  const handleSaveB2cFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !canManageClients || isSavingB2cModal) return;
    setIsSavingB2cModal(true);
    setB2cModalFeedback(null);
    try {
      const displayName = getTravelerDisplayNames(selectedClient).fullDisplayName;
      const res = await upsertB2cVisaTravelerCloud({
        existingPhone: selectedClient.phone,
        name: displayName,
        phone: selectedClient.phone,
        passportNumber: editPassportNumber.trim() || selectedClient.passportNumber,
        visaType: b2cDraftVisaType,
        entryDate: b2cDraftEntryDate,
        stayDays: b2cDraftStayDays,
        notes: b2cDraftNotes.trim(),
      });
      if (!res.ok) {
        setB2cModalFeedback({
          ok: false,
          text: res.error || t('تعذر حفظ بيانات تأشيرة B2C.', 'Could not save B2C visa details.'),
        });
        return;
      }
      loadTravelers();
      setB2cModalFeedback({
        ok: true,
        text: t('تم حفظ وتحديث بيانات تأشيرة B2C وحساب موعد المغادرة بنجاح ✓', 'B2C visa record saved & exit date updated ✓'),
      });
    } finally {
      setIsSavingB2cModal(false);
    }
  };

  const handleToggleB2cExitFromModal = async (exited: boolean) => {
    if (!selectedClient?.b2cVisa || !canManageClients || isSavingB2cModal) return;
    setIsSavingB2cModal(true);
    setB2cModalFeedback(null);
    try {
      await markB2cVisaExitedCloud(selectedClient.phone, exited);
      loadTravelers();
      setB2cModalFeedback({
        ok: true,
        text: exited
          ? t('تم تسجيل المغادرة النهائية وإغلاق تنبيه B2C بنجاح ✓', 'Marked as departed and B2C alert closed ✓')
          : t('تمت إعادة فتح ملف تأشيرة B2C كنشط بنجاح.', 'B2C visa record reopened as active.'),
      });
    } finally {
      setIsSavingB2cModal(false);
    }
  };

  const handleOpenClientChat = (phone: string) => {
    setActiveChatPhone(phone);
    setSelectedClientPhone(null);
    setActiveTab('live_chat');
  };

  const handleCreateB2BPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageClients) return;
    setB2bCreateFeedback(null);
    setIsCreatingB2B(true);
    try {
      const res = await adminCreateOrUpgradeB2BPartnerCloud({
        companyName: b2bCompanyName,
        contactPersonName: b2bContactName,
        phone: b2bPhone,
        initialPin: b2bPin,
      });
      if (!res.ok) {
        setB2bCreateFeedback({
          ok: false,
          text: res.error || t('تعذر إنشاء حساب الشركة الشريكة.', 'Could not create B2B partner.'),
        });
        return;
      }
      setB2bCompanyName('');
      setB2bContactName('');
      setB2bPhone('');
      setB2bPin('');
      loadTravelers();
      setB2bCreateFeedback({
        ok: true,
        text: t(
          'تم إنشاء وتفعيل حساب الشركة الشريكة (B2B) وحفظه في السحابة بنجاح ✓',
          'B2B Partner account created, verified, and synced to cloud ✓'
        ),
      });
    } finally {
      setIsCreatingB2B(false);
    }
  };

  const handleUpgradeSelectedToB2B = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !canManageClients) return;
    setUpgradeB2BFeedback(null);
    setIsUpgradingB2B(true);
    try {
      const res = await adminCreateOrUpgradeB2BPartnerCloud({
        companyName: upgradeCompanyName,
        contactPersonName: upgradeContactName,
        phone: selectedClient.phone,
      });
      if (!res.ok) {
        setUpgradeB2BFeedback({
          ok: false,
          text: res.error || t('تعذر ترقية الحساب.', 'Could not upgrade account.'),
        });
        return;
      }
      loadTravelers();
      setShowUpgradeB2B(false);
      setActiveTab('b2b_partners');
      setUpgradeB2BFeedback({
        ok: true,
        text: t('تمت الترقية إلى حساب شركة شريكة (B2B) بنجاح ✓', 'Upgraded to B2B Partner ✓'),
      });
    } finally {
      setIsUpgradingB2B(false);
    }
  };

  const handleUpdateDocumentStatus = async (
    docId: string,
    status: DocumentReviewStatus
  ) => {
    if (!selectedClient || !canManageClients) return;
    setUpdatingDocStatusId(docId);
    try {
      await updateDocumentReviewStatusCloud(
        selectedClient.phone,
        docId,
        status,
        docNoteDrafts[docId],
        session?.name || 'المدير العام'
      );
      loadTravelers();
    } finally {
      setUpdatingDocStatusId(null);
    }
  };

  const handleApproveAllClientDocs = async () => {
    if (!selectedClient || !canManageClients || isBatchApprovingDocs) return;
    const docs = (selectedClient.documents || []).filter((d) => d.status !== 'completed');
    if (docs.length === 0) return;
    setIsBatchApprovingDocs(true);
    try {
      for (const docItem of docs) {
        await updateDocumentReviewStatusCloud(
          selectedClient.phone,
          docItem.id,
          'completed',
          docNoteDrafts[docItem.id],
          session?.name || 'المدير العام'
        );
      }
      loadTravelers();
      setFolderSavedMsg(
        t('تم اعتماد جميع مستندات العميل بنجاح ✓', 'All client documents marked completed ✓')
      );
      window.setTimeout(() => setFolderSavedMsg(''), 2500);
    } finally {
      setIsBatchApprovingDocs(false);
    }
  };

  const handleRequestMissingDocsWhatsApp = (client: TravelerProfile) => {
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const phoneDigits = client.phoneNormalized || normalizePhone(client.phone);
    const pendingList = (client.documents || [])
      .filter((d) => d.status === 'pending_completion')
      .map((d) => d.label)
      .join('، ');
    const msg =
      lang === 'en'
        ? `Hello ${displayName}, Masarik Tourism team reviewed your file. Please upload a clearer/missing copy of ${pendingList || 'your required documents'} so we can proceed promptly.`
        : `السلام عليكم ${displayName}، قام فريق مسارك للإنجاز السياحي بمراجعة ملفكم. يرجى استكمال أو رفع صورة أوضح لـ (${pendingList || 'المستندات المطلوبة'}) لاستكمال الإجراءات فوراً.`;
    openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
  };

  const handleAdminAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFirstName.trim() || normalizePhone(newPhone).length < 8) return;
    await adminCreateClientCloud(newFirstName, newLastName, newPhone);
    setNewFirstName('');
    setNewLastName('');
    setNewPhone('');
    loadTravelers();
  };

  const handleCopyActivationMsg = async (client: TravelerProfile) => {
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const msg = buildAdminForwardActivationMessage(displayName, client.phone, client.otp, lang);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedPhone(client.phone);
      setTimeout(() => setCopiedPhone(null), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDirectWhatsAppChat = (client: TravelerProfile) => {
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const phoneDigits = client.phoneNormalized || normalizePhone(client.phone);
    const hello =
      lang === 'en'
        ? `Hello ${displayName}, Masarik Tourism team is reaching out regarding your file.`
        : `السلام عليكم ${displayName}، معكم فريق مسارك للإنجاز السياحي بخصوص ملفكم.`;
    openWhatsApp(buildWhatsAppSendUrl(phoneDigits, hello));
  };

  const handleAdminInstantActivate = async (client: TravelerProfile) => {
    if (!canActivateOtp || togglingVerifyPhone) return;
    setTogglingVerifyPhone(client.phone);
    try {
      await adminInstantActivateClientCloud(client.phone, {
        actorName: session?.name || 'المدير العام',
        actorId: session?.adminId,
      });
      setVerifyActionFeedback({
        phone: client.phone,
        ok: true,
        text: t('تم توثيق وتفعيل هذا الحساب بنجاح ✅', 'Account verified & activated ✅'),
      });
      loadTravelers();
    } catch {
      setVerifyActionFeedback({
        phone: client.phone,
        ok: false,
        text: t('تعذر توثيق الحساب حالياً. حاول مرة أخرى.', 'Could not verify account.'),
      });
    } finally {
      setTogglingVerifyPhone(null);
    }
  };

  const handleAdminRevertUnverified = async (client: TravelerProfile) => {
    if (!canActivateOtp || togglingVerifyPhone) return;
    setTogglingVerifyPhone(client.phone);
    try {
      await adminRevertClientUnverifiedCloud(client.phone);
      setVerifyActionFeedback({
        phone: client.phone,
        ok: true,
        text: t('تم تحويل هذا الحساب إلى غير موثق ↩️', 'Account reverted to unverified ↩️'),
      });
      loadTravelers();
    } catch {
      setVerifyActionFeedback({
        phone: client.phone,
        ok: false,
        text: t('تعذر تحديث حالة الحساب حالياً.', 'Could not update account status.'),
      });
    } finally {
      setTogglingVerifyPhone(null);
    }
  };

  const handleQuickUpdateClientTier = async (
    client: TravelerProfile,
    nextTier: ClientPriorityTier | null
  ) => {
    if (!canManageClients || updatingTierPhone === client.phone) return;
    const resolvedTier = client.clientTier === nextTier ? null : nextTier;
    setUpdatingTierPhone(client.phone);
    try {
      await adminUpdateClientTierCloud(client.phone, resolvedTier);
      loadTravelers();
    } finally {
      setUpdatingTierPhone(null);
    }
  };

  // Option 2: Open WhatsApp with client's name + 4-digit verification code
  const handleSendVerificationWhatsApp = async (client: TravelerProfile) => {
    if (!canActivateOtp) return;
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const phoneDigits = client.phoneNormalized || normalizePhone(client.phone);
    if (/^\d{4}$/.test(String(client.otp || '')) && isOtpActiveAndUnexpired(client)) {
      const msg = buildAdminVerificationCodeWhatsAppMessage(displayName, String(client.otp), lang);
      openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
      return;
    }
    const ensured = await ensureClientFourDigitCodeCloud(client.phone);
    const code = ensured.code || String(client.otp || '');
    const msg = buildAdminVerificationCodeWhatsAppMessage(displayName, code, lang);
    openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
    loadTravelers();
  };

  // Send 4-digit verification code via SMS
  const handleSendVerificationSms = async (client: TravelerProfile) => {
    if (!canActivateOtp) return;
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const phoneDigits = client.phoneNormalized || normalizePhone(client.phone);
    let code = String(client.otp || '');
    if (!/^\d{4}$/.test(code) || !isOtpActiveAndUnexpired(client)) {
      const ensured = await ensureClientFourDigitCodeCloud(client.phone);
      code = ensured.code || code;
      loadTravelers();
    }
    const msg = buildAdminVerificationCodeWhatsAppMessage(displayName, code, lang);
    window.location.href = buildSmsSendUrl(phoneDigits, msg);
  };

  // Option 3: Automatically push the 4-digit verification code to the client's app + notifications
  const handleSendVerificationAppPush = async (client: TravelerProfile) => {
    if (!canActivateOtp || sendingVerifyNotifPhone) return;
    setSendingVerifyNotifPhone(client.phone);
    try {
      const res = await adminSendVerificationCodeNotificationCloud(client.phone);
      if (res.ok && res.code) {
        setVerifyActionFeedback({
          phone: client.phone,
          ok: true,
          text: t(
            `تم إرسال كود التوثيق (${res.code}) أوتوماتيك لتطبيق العميل 🔔`,
            `Verification code (${res.code}) pushed to client app 🔔`
          ),
        });
      } else {
        setVerifyActionFeedback({
          phone: client.phone,
          ok: false,
          text: res.error || t('تعذر إرسال الإشعار.', 'Failed to send notification.'),
        });
      }
      loadTravelers();
    } finally {
      setSendingVerifyNotifPhone(null);
    }
  };

  const handleOneClickOrderStageUpdate = (
    client: TravelerProfile,
    nextStatus: VisaOrderStatus
  ) => {
    if (!canManageClients) return;
    const normalized = normalizeOrderStatusValue(nextStatus);
    updateTravelerProfileDetails(
      client.phone,
      {
        orderStatus: normalized,
      },
      {
        actorName: session?.name || 'المدير العام',
        actorId: session?.adminId,
      }
    );
    if (selectedClientPhone === client.phone) {
      setEditOrderStatus(normalized);
    }
    setStageUpdatedPhone(client.phone);
    setTimeout(() => {
      setStageUpdatedPhone((prev) => (prev === client.phone ? null : prev));
    }, 1800);
    loadTravelers();

    if (isAutoWhatsAppEnabled) {
      dispatchStageWhatsAppNotification({
        client: { ...client, orderStatus: normalized },
        stage: normalized,
        lang,
      });
      setFolderSavedMsg(
        t(
          `تم تحديث مرحلة الطلب إلى (${translateOrderStatus(normalized, lang)}) وإرسال إشعار واتساب التلقائي للعميل 📲✅`,
          `Stage updated to (${translateOrderStatus(normalized, lang)}) & auto-WhatsApp sent 📲✅`
        )
      );
    } else {
      setFolderSavedMsg(
        t(
          `تم تحديث مرحلة الطلب إلى: ${translateOrderStatus(normalized, lang)}`,
          `Stage updated to: ${translateOrderStatus(normalized, lang)}`
        )
      );
    }
    setTimeout(() => setFolderSavedMsg(''), 3000);
  };

  const handleManualOpenOrder = (client: TravelerProfile) => {
    if (!canManageClients) return;
    const actorMeta = {
      actorName: session?.name || 'المدير العام',
      actorId: session?.adminId,
    };
    updateTravelerProfileDetails(
      client.phone,
      {
        hasActiveOrder: true,
        orderStatus: 'تم استلام الطلب',
      },
      actorMeta
    );
    void activateClientOrderCloud(client.phone, client.preferredVisaType, actorMeta);
    if (selectedClientPhone === client.phone) {
      setEditOrderStatus('تم استلام الطلب');
      setFolderSavedMsg(
        t('تم فتح وتفعيل الطلب للعميل بنجاح ✓', 'Order opened & activated for client ✓')
      );
      setTimeout(() => setFolderSavedMsg(''), 2500);
    }
    setExpandedClientPhones((prev) => ({ ...prev, [client.phone]: true }));
    loadTravelers();
  };

  const handleNotifyClientStageWhatsApp = (client: TravelerProfile) => {
    dispatchStageWhatsAppNotification({
      client,
      stage: client.orderStatus,
      lang,
    });
  };

  const handleSendDocReminderWhatsApp = (client: TravelerProfile) => {
    const displayName = getTravelerDisplayNames(client).fullDisplayName;
    const phoneDigits = client.phoneNormalized || normalizePhone(client.phone);
    const orderCode = client.orderCode || buildOrderCodeFromPhone(client.phone);
    const staleness = evaluateClientDocumentStaleness(client);
    const msg = buildDocumentReminderWhatsAppMessage({
      clientName: displayName,
      orderCode,
      daysSinceUpdate: staleness.daysSinceUpdate,
      hasDocuments: staleness.hasDocuments,
      isStale: staleness.isStale,
      serviceTitle: client.preferredVisaType,
      lang,
    });
    openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
  };

  const handleSaveClientFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !canManageClients) return;
    const cleanFirst = editFirstName.trim();
    const cleanLast = editLastName.trim();
    const combinedName = `${cleanFirst} ${cleanLast}`.trim() || selectedClient.name;

    const cleanApptDate = editApptDate.trim();
    const cleanApptTime = editApptTime.trim();
    const cleanApptType = editApptServiceType.trim();
    const cleanApptLocation = editApptLocation.trim();
    const cleanApptRef = editApptReference.trim();

    const nextAppointmentDetails: AppointmentDetails | undefined =
      cleanApptDate || cleanApptTime || cleanApptLocation || cleanApptRef
        ? {
            serviceType:
              cleanApptType ||
              selectedClient.preferredVisaType ||
              'موعد خدمة سياحية',
            appointmentDate: cleanApptDate,
            appointmentTime: cleanApptTime,
            ...(cleanApptLocation ? { location: cleanApptLocation } : {}),
            ...(cleanApptRef ? { referenceNumber: cleanApptRef } : {}),
            updatedAt: new Date().toISOString(),
          }
        : undefined;

    const cleanFullEn = (editPassportFullNameEn || editPassportFullName).trim();
    updateTravelerProfileDetails(
      selectedClient.phone,
      {
        firstName: cleanFirst,
        lastName: cleanLast,
        name: combinedName,
        passportFullName: cleanFullEn,
        passportFullNameEn: cleanFullEn,
        passportFullNameAr: editPassportFullNameAr.trim(),
        passportNumber: editPassportNumber.trim().toUpperCase(),
        birthDate: editBirthDate,
        passportIssueDate: editPassportIssueDate,
        passportExpiryDate: editPassportExpiry,
        nationality: editNationality.trim(),
        city: editCity.trim(),
        visaDocumentNumber: editVisaDocumentNumber.trim(),
        saudiSponsorId: editSaudiSponsorId.trim(),
        applicantNameAr: editApplicantNameAr.trim(),
        applicantNameEn: editApplicantNameEn.trim(),
        documentPassportNumber: editDocumentPassportNumber.trim().toUpperCase(),
        portOfEntry: editPortOfEntry.trim(),
        orderStatus: editOrderStatus,
        adminNotes: editAdminNotes.trim(),
        adminPrivateNotes: editAdminPrivateNotes.trim(),
        appointmentDetails: nextAppointmentDetails,
      },
      {
        actorName: session?.name || 'المدير العام',
        actorId: session?.adminId,
      }
    );
    loadTravelers();
    setFolderSavedMsg(
      t(
        'تم حفظ وتحديث ملف العميل وبيانات الموعد بنجاح.',
        'Client folder & appointment details saved successfully.'
      )
    );
    setTimeout(() => setFolderSavedMsg(''), 3000);
  };

  const handlePermanentDeleteAccount = async (client: TravelerProfile) => {
    if (!canDeleteRecords || isDeletingAccount) return;
    setIsDeletingAccount(true);
    try {
      await deleteTravelerProfilePermanentlyCloud(client.phone);
      setPermanentDeleteTarget(null);
      if (selectedClientPhone === client.phone) {
        setSelectedClientPhone(null);
      }
      if (activeChatPhone === client.phone) {
        setActiveChatPhone(null);
      }
      loadTravelers();
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleSelectDeliverableFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDeliverableFeedback(null);
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf && file.size > MAX_PDF_BYTES) {
      e.target.value = '';
      if (deliverablePreviewUrl) {
        URL.revokeObjectURL(deliverablePreviewUrl);
      }
      setDeliverableFile(null);
      setDeliverablePreviewUrl(null);
      setDeliverableFeedback({
        ok: false,
        text: t(
          'حجم ملف PDF يتجاوز الحد الأقصى المسموح (5 ميجابايت). يرجى تقليل حجم الملف ثم المحاولة مرة أخرى.',
          'PDF exceeds the maximum 5 MB limit. Please compress the file and try again.'
        ),
      });
      return;
    }

    if (deliverablePreviewUrl) {
      URL.revokeObjectURL(deliverablePreviewUrl);
    }
    setDeliverableFile(file);
    if (file.type.startsWith('image/')) {
      setDeliverablePreviewUrl(URL.createObjectURL(file));
      void compressImageToDataUrl(file, 900, 0.72)
        .then((c) =>
          checkDocumentClarityWithGemini({
            imageBase64: c.base64,
            mimeType: c.mimeType,
            docCategory: 'deliverable',
            lang,
          })
        )
        .then((clarity) => {
          if (clarity.ok && clarity.result && !clarity.result.isClear) {
            setAdminClarityWarning(
              (isAr ? clarity.result.issueAr : clarity.result.issueEn) ||
                t(
                  'تنبيه وضوح: صورة المستند المختار غير واضحة أو مقصوصة، يُفضل اختيار صورة أوضح قبل الإرسال للعميل.',
                  'Clarity Alert: Selected deliverable image appears blurry or cropped.'
                )
            );
          }
        })
        .catch(() => {});
    } else {
      setDeliverablePreviewUrl(null);
    }
  };

  const handleAdminCopyValue = async (key: string, val: string) => {
    const clean = (val || '').trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setAdminCopiedKey(key);
      setTimeout(() => {
        setAdminCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const applyAdminExtractedPassport = (
    client: TravelerProfile,
    extracted: NonNullable<Awaited<ReturnType<typeof analyzePassportWithGemini>>['result']>
  ) => {
    const cleanNo = (extracted.passportNumber || '').trim().toUpperCase();
    const extractedFullEn = (extracted.passportFullNameEn || extracted.fullName || '').trim();
    const extractedFullAr = (extracted.passportFullNameAr || '').trim();
    const parts = extractedFullEn ? splitPassportName(extractedFullEn) : null;
    const cleanBirth =
      extracted.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.birthDate)
        ? extracted.birthDate
        : '';
    const cleanIssue =
      extracted.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.issueDate)
        ? extracted.issueDate
        : '';
    const cleanExpiry =
      extracted.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.expiryDate)
        ? extracted.expiryDate
        : '';
    const cleanNationality = (extracted.nationality || '').trim();

    const cleanVisaDocNo = (extracted.visaDocumentNumber || '').trim();
    const cleanSponsorId = (extracted.saudiSponsorId || '').trim();
    const cleanAppAr = (extracted.applicantNameAr || '').trim();
    const cleanAppEn = (extracted.applicantNameEn || '').trim();
    const cleanDocPassNo = (extracted.documentPassportNumber || '').trim().toUpperCase();
    const cleanPort = (extracted.portOfEntry || '').trim();
    const isSaudiVisa =
      extracted.detectedDocumentKind === 'saudi_visa' ||
      Boolean(cleanVisaDocNo || cleanSponsorId || cleanDocPassNo || cleanPort);

    if (cleanNo) setEditPassportNumber(cleanNo);
    if (extractedFullEn) {
      setEditPassportFullName(extractedFullEn);
      setEditPassportFullNameEn(extractedFullEn);
    }
    if (extractedFullAr) setEditPassportFullNameAr(extractedFullAr);
    if (parts?.firstName) setEditFirstName(parts.firstName);
    if (parts?.lastName) setEditLastName(parts.lastName);
    if (cleanBirth) setEditBirthDate(cleanBirth);
    if (cleanIssue) setEditPassportIssueDate(cleanIssue);
    if (cleanExpiry) setEditPassportExpiry(cleanExpiry);
    if (cleanNationality) setEditNationality(cleanNationality);

    if (cleanVisaDocNo) setEditVisaDocumentNumber(cleanVisaDocNo);
    if (cleanSponsorId) setEditSaudiSponsorId(cleanSponsorId);
    if (cleanAppAr) setEditApplicantNameAr(cleanAppAr);
    if (cleanAppEn) setEditApplicantNameEn(cleanAppEn);
    if (cleanDocPassNo) setEditDocumentPassportNumber(cleanDocPassNo);
    if (cleanPort) setEditPortOfEntry(cleanPort);

    if (
      extracted.isReadable === false ||
      (extracted.clarityStatus && extracted.clarityStatus !== 'clear')
    ) {
      setAdminClarityWarning(
        (isAr ? extracted.clarityIssueAr : extracted.clarityIssueEn) ||
          t(
            'تنبيه جودة الملف: المستند غير واضح أو مقصوص، يرجى طلب نسخة أوضح من العميل.',
            'Clarity Alert: Uploaded document is blurry or cropped. Request a clearer copy.'
          )
      );
    }

    const updates: Partial<TravelerProfile> = {};
    if (cleanNo) updates.passportNumber = cleanNo;
    if (extractedFullEn) {
      updates.passportFullName = extractedFullEn;
      updates.passportFullNameEn = extractedFullEn;
    }
    if (extractedFullAr) updates.passportFullNameAr = extractedFullAr;
    if (parts?.firstName) updates.firstName = parts.firstName;
    if (parts?.lastName) updates.lastName = parts.lastName;
    if (cleanBirth) updates.birthDate = cleanBirth;
    if (cleanIssue) updates.passportIssueDate = cleanIssue;
    if (cleanExpiry) updates.passportExpiryDate = cleanExpiry;
    if (cleanNationality) updates.nationality = cleanNationality;
    const combinedName =
      `${parts?.firstName || editFirstName} ${parts?.lastName || editLastName}`.trim();
    if (combinedName && !isSaudiVisa) updates.name = combinedName;

    if (cleanVisaDocNo) updates.visaDocumentNumber = cleanVisaDocNo;
    if (cleanSponsorId) updates.saudiSponsorId = cleanSponsorId;
    if (cleanAppAr) updates.applicantNameAr = cleanAppAr;
    if (cleanAppEn) updates.applicantNameEn = cleanAppEn;
    if (cleanDocPassNo) updates.documentPassportNumber = cleanDocPassNo;
    if (cleanPort) updates.portOfEntry = cleanPort;

    if (Object.keys(updates).length > 0) {
      updateTravelerProfileDetails(client.phone, updates);
      loadTravelers();
      setAdminPassportAiBadge(true);
      setAdminPassportAiMsg({
        ok: true,
        text: isSaudiVisa
          ? t(
              `تم التعرف التلقائي على مستند تأشيرة / زيارة سعودية ✨ واستخراج البيانات (${cleanVisaDocNo || cleanAppAr || cleanAppEn}) في ملف العميل.`,
              `Auto-detected Saudi Visa / Visit document ✨ and saved extracted details (${cleanVisaDocNo || cleanAppEn}) to client folder.`
            )
          : t(
              `تمت القراءة بالذكاء الاصطناعي ✨ وحفظ بيانات الجواز (${cleanNo || extractedFullEn || extractedFullAr}) في ملف العميل.`,
              `Extracted with AI ✨ and saved passport details (${cleanNo || extractedFullEn}) to client folder.`
            ),
      });
    } else {
      setAdminPassportAiMsg({
        ok: false,
        text: t(
          'لم تظهر بيانات مقروءة بوضوح كافٍ في الملف. يرجى تجربة صورة أو ملف PDF أوضح.',
          'Document details were not clearly legible. Please try a clearer image or PDF.'
        ),
      });
    }
  };

  const handleAdminUploadPassportWithAi = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedClient || !canManageClients) return;
    setAdminPassportAiMsg(null);
    setAdminClarityWarning(null);
    setIsUploadingAdminPassport(true);
    setIsAdminScanningPassport(true);
    try {
      const payload = await readFileAsAiDataUrl(file, 1100, 0.78);
      const res = await analyzePassportWithGemini({
        imageBase64: payload.base64,
        mimeType: payload.mimeType,
        visaType: selectedClient.preferredVisaType,
        lang,
      });

      const isDetectedVisa =
        res.ok &&
        res.result &&
        (res.result.detectedDocumentKind === 'saudi_visa' ||
          Boolean(res.result.visaDocumentNumber || res.result.saudiSponsorId));

      await uploadAndAddDocumentToTravelerCloud(selectedClient.phone, {
        docType: isDetectedVisa ? 'visa' : 'passport',
        label: isDetectedVisa
          ? t('مستند تأشيرة / زيارة (مرفوع من الإدارة)', 'Visa / Visit Document (Admin Upload)')
          : t('جواز السفر (مرفوع من الإدارة)', 'Passport Document (Admin Upload)'),
        dataUrl: payload.dataUrl,
        fileName: payload.fileName,
      });
      loadTravelers();

      if (res.ok && res.result) {
        applyAdminExtractedPassport(selectedClient, res.result);
      } else {
        setAdminPassportAiMsg({
          ok: false,
          text:
            res.error ||
            t(
              'تم رفع الملف بنجاح، وتعذر تشغيل القراءة الذكية الآن.',
              'Document uploaded, but AI extraction could not run.'
            ),
        });
      }
    } catch (err) {
      setAdminPassportAiMsg({
        ok: false,
        text:
          err instanceof Error && err.message
            ? err.message
            : t(
                'تعذر معالجة أو قراءة الملف المختار (صورة أو PDF).',
                'Could not process selected image or PDF.'
              ),
      });
    } finally {
      setIsUploadingAdminPassport(false);
      setIsAdminScanningPassport(false);
      if (adminPassportInputRef.current) adminPassportInputRef.current.value = '';
    }
  };

  const handleAdminScanExistingPassport = async (
    targetDoc?: NonNullable<TravelerProfile['documents']>[number]
  ) => {
    if (!selectedClient || isAdminScanningPassport) return;
    const docToScan =
      targetDoc ||
      (selectedClient.documents || []).find(
        (d) => (d.docType === 'passport' || d.docType === 'visa') && Boolean(d.dataUrl)
      );
    if (!docToScan?.dataUrl) {
      adminPassportInputRef.current?.click();
      return;
    }

    setAdminPassportAiMsg(null);
    setAdminClarityWarning(null);
    setIsAdminScanningPassport(true);
    try {
      const fetched = await fetchFileAsBase64WithMime(docToScan.dataUrl, docToScan.fileName);
      if (!fetched.base64) {
        setAdminPassportAiMsg({
          ok: false,
          text: t(
            'تعذر جلب بيانات الملف مباشرة. يمكنك رفع الملف من جهازك للقراءة الفورية.',
            'Could not fetch file bytes for scan. Upload file directly to scan.'
          ),
        });
        return;
      }
      const res = await analyzePassportWithGemini({
        imageBase64: fetched.base64,
        mimeType: fetched.mimeType,
        visaType: selectedClient.preferredVisaType,
        lang,
      });
      if (res.ok && res.result) {
        applyAdminExtractedPassport(selectedClient, res.result);
      } else {
        setAdminPassportAiMsg({
          ok: false,
          text:
            res.error ||
            t('تعذر قراءة المستند بالذكاء الاصطناعي.', 'AI document scan failed.'),
        });
      }
    } catch {
      setAdminPassportAiMsg({
        ok: false,
        text: t(
          'تعذر تحميل محتوى المرفق للقراءة (قد يمنع المصدر الخارجي القراءة المباشرة).',
          'Could not read remote attachment bytes directly.'
        ),
      });
    } finally {
      setIsAdminScanningPassport(false);
    }
  };

  const handleStartReplaceDeliverable = (docId: string, docTypeLabel: string) => {
    setReplacingDeliverable({ id: docId, docTypeLabel });
    const presetValues = [
      'تذكرة طيران',
      'موعد تساهيل',
      'كشف طبي جامكا',
      'تأشيرة',
      'شهادة تطعيم',
      'حجز فندق مؤكد',
      'تأمين طبي وإيصال إنجاز',
    ];
    if (presetValues.includes(docTypeLabel)) {
      setDeliverableTypeChoice(docTypeLabel);
      setCustomDeliverableType('');
    } else {
      setDeliverableTypeChoice('__custom__');
      setCustomDeliverableType(docTypeLabel);
    }
    setDeliverableFeedback(null);
  };

  const handleApproveAndDeliverDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !canManageClients) return;
    setDeliverableFeedback(null);

    const effectiveDocType =
      deliverableTypeChoice === '__custom__'
        ? customDeliverableType.trim()
        : deliverableTypeChoice.trim();

    if (!effectiveDocType) {
      setDeliverableFeedback({
        ok: false,
        text: t('يرجى اختيار أو كتابة نوع المستند أولاً.', 'Please specify the document type first.'),
      });
      return;
    }
    if (!deliverableFile) {
      setDeliverableFeedback({
        ok: false,
        text: t(
          'يرجى اختيار ملف المستند (PDF بحد أقصى 5 ميجابايت أو صورة) أولاً.',
          'Please select a PDF (max 5 MB) or image file first.'
        ),
      });
      return;
    }

    const wasReplacing = Boolean(replacingDeliverable);
    setIsSendingDeliverable(true);
    try {
      const res = await approveAndDeliverDocumentCloud(selectedClient.phone, {
        file: deliverableFile,
        docTypeLabel: effectiveDocType,
        notes: deliverableNotes.trim() || undefined,
        adminName: session?.name || 'المدير العام',
        ...(replacingDeliverable ? { replaceDocId: replacingDeliverable.id } : {}),
      });
      if (!res.ok) {
        setDeliverableFeedback({
          ok: false,
          text:
            res.error ||
            t(
              'تعذر رفع المستند. يرجى المحاولة مرة أخرى.',
              'Could not upload deliverable document. Please try again.'
            ),
        });
        return;
      }

      if (deliverablePreviewUrl) {
        URL.revokeObjectURL(deliverablePreviewUrl);
      }
      setDeliverableFile(null);
      setDeliverablePreviewUrl(null);
      setDeliverableNotes('');
      setCustomDeliverableType('');
      setReplacingDeliverable(null);
      setEditOrderStatus('تم تنفيذ الطلب');
      loadTravelers();
      setDeliverableFeedback({
        ok: true,
        text: wasReplacing
          ? t(
              `تم استبدال وتحديث المستند (${effectiveDocType}) في حساب العميل بنجاح وحذف النسخة القديمة لتوفير المساحة.`,
              `Document (${effectiveDocType}) replaced cleanly in client account and old file deleted.`
            )
          : t(
              `تم اعتماد وإرسال المستند (${effectiveDocType}) للعميل وتحديث حالة الطلب تلقائياً إلى "تم تنفيذ الطلب".`,
              `Document (${effectiveDocType}) approved & sent to client! Order status updated to "Order Executed & Completed".`
            ),
      });
    } finally {
      setIsSendingDeliverable(false);
    }
  };

  const handleRemoveIssuedDeliverable = async (docId: string) => {
    if (!selectedClient || !canManageClients || !isEditUnlocked) return;
    await removeIssuedDeliverableCloud(selectedClient.phone, docId);
    setConfirmDeleteDeliverableId(null);
    if (replacingDeliverable?.id === docId) {
      setReplacingDeliverable(null);
    }
    loadTravelers();
  };

  const handleSaveRetentionDays = async () => {
    if ((!canManageClients && !isSuperAdmin) || !isEditUnlocked || isSavingRetention) return;
    setIsSavingRetention(true);
    setRetentionFeedback(null);
    try {
      const res = await saveSiteConfigToCloudStrict({
        ...siteDraft,
        retentionDays: cleanupAgeDays,
      });
      setSiteDraft(res.config);
      if (res.ok) {
        retentionDirtyRef.current = false;
        setRetentionFeedback({
          ok: true,
          text: t('تم حفظ مدة الحذف بنجاح', 'Retention period saved successfully'),
        });
        setTimeout(() => setRetentionFeedback(null), 4500);
      } else {
        setRetentionFeedback({
          ok: false,
          text: t(
            'تعذر حفظ مدة الحذف في Firestore — يرجى التحقق من نشر قواعد Firestore والاتصال.',
            'Could not save retention period to Firestore — check rules & connection.'
          ),
        });
      }
    } catch {
      setRetentionFeedback({
        ok: false,
        text: t(
          'تعذر حفظ مدة الحذف في Firestore — يرجى التحقق من صلاحيات وقواعد Firestore.',
          'Could not save retention period to Firestore — verify Firestore rules.'
        ),
      });
    } finally {
      setIsSavingRetention(false);
    }
  };

  const handleRunStorageCleanup = async () => {
    if ((!canManageClients && !isSuperAdmin) || !isEditUnlocked) return;
    setIsCleaningStorage(true);
    setCleanupFeedback(null);
    try {
      const res = await cleanupCompletedOrderAttachmentsCloud(cleanupAgeDays);
      setConfirmCleanupStep(false);
      loadTravelers();
      const freedText = formatStorageSize(res.freedBytes);
      setCleanupFeedback(
        res.deletedFilesCount > 0
          ? t(
              `تم تنظيف ${res.deletedFilesCount} مرفق من ${res.cleanedOrdersCount} طلب مكتمل أقدم من ${cleanupAgeDays} يوماً، وتحرير مساحة (${freedText}) مع الحفاظ التام على سجلات العملاء.`,
              `Cleaned ${res.deletedFilesCount} attachment(s) from ${res.cleanedOrdersCount} completed orders older than ${cleanupAgeDays} days (freed ${freedText}) while keeping all client records intact.`
            )
          : t(
              `لا توجد مرفقات طلبات مكتملة أقدم من ${cleanupAgeDays} يوماً تحتاج إلى حذف حالياً.`,
              `No completed order attachments older than ${cleanupAgeDays} days found to clean.`
            )
      );
      setTimeout(() => setCleanupFeedback(null), 6000);
    } finally {
      setIsCleaningStorage(false);
    }
  };

  const handleSaveAdsAndOffers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditContent || !isEditUnlocked) return;
    const updated = saveSiteConfig(siteDraft);
    setSiteDraft(updated);
    setContentSavedMsg(
      t(
        'تم حفظ وتطبيق الإعلان وتعديلات العروض مباشرة على الموقع.',
        'Ads & promotional banner changes published live across the website.'
      )
    );
    setTimeout(() => setContentSavedMsg(''), 3500);
  };

  const handleResetSiteContent = () => {
    if (!canEditContent || !isEditUnlocked) return;
    const defaults = resetSiteConfig();
    setSiteDraft(defaults);
    setContentSavedMsg(
      t('تمت استعادة الإعدادات الافتراضية للإعلانات والعروض.', 'Ads & promo defaults restored.')
    );
    setTimeout(() => setContentSavedMsg(''), 3000);
  };

  const handleSaveSettingsConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditContent || !isEditUnlocked) return;
    const updated = saveSiteConfig(siteDraft);
    setSiteDraft(updated);
    setSettingsSavedMsg(
      t('تم حفظ بيانات التواصل وساعات العمل بنجاح.', 'Contact & working hours saved.')
    );
    setTimeout(() => setSettingsSavedMsg(''), 3500);
  };

  const handleSaveFcmSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditContent || !isEditUnlocked) return;
    const updated = saveSiteConfig({
      ...siteDraft,
      fcmVapidKey: (siteDraft.fcmVapidKey || '').trim(),
    });
    setSiteDraft(updated);
    setFcmSavedMsg(
      t(
        'تم حفظ إعدادات مفتاح الإشعارات الفورية (FCM VAPID Key) بنجاح.',
        'FCM Push Notification VAPID Key saved successfully.'
      )
    );
    setTimeout(() => setFcmSavedMsg(''), 3500);
  };

  const handleSaveGeminiApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked || isSavingGeminiKey) return;
    setIsSavingGeminiKey(true);
    setGeminiKeyFeedback(null);
    const trimmedKey = geminiKeyInput.trim();
    try {
      const res = await saveSiteConfigToCloudStrict({
        ...siteDraft,
        geminiApiKey: trimmedKey,
      });
      setSiteDraft(res.config);
      if (res.ok) {
        geminiKeyDirtyRef.current = false;
        setGeminiKeyFeedback({
          ok: true,
          text: trimmedKey
            ? t(
                'تم حفظ المفتاح وتفعيل الذكاء الاصطناعي (gemini-3.8-flash) في قاعدة البيانات بنجاح ✨',
                'Gemini API Key saved & AI (gemini-3.8-flash) enabled in Firestore ✨'
              )
            : t('تم مسح مفتاح الذكاء الاصطناعي من الإعدادات.', 'Gemini API Key cleared from settings.'),
        });
      } else {
        setGeminiKeyFeedback({
          ok: false,
          text: t(
            'تم حفظ المفتاح محلياً، لكن تعذر الحفظ في Firestore — يرجى التأكد من نشر قواعد Firestore والاتصال.',
            'Saved locally, but could not sync to Firestore — check Firestore rules & connection.'
          ),
        });
      }
    } catch {
      setGeminiKeyFeedback({
        ok: false,
        text: t(
          'تم حفظ المفتاح محلياً، لكن تعذر المزامنة مع Firestore — تحقق من نشر قواعد Firestore.',
          'Saved locally, but Firestore sync failed due to rules/permissions.'
        ),
      });
    } finally {
      setIsSavingGeminiKey(false);
    }
  };

  const handleTestAdminPush = async () => {
    if (isTestingPush) return;
    setIsTestingPush(true);
    setFcmSavedMsg('');
    playChatNotificationChime(true);
    try {
      const tokenRes = await requestAndGetFcmToken(siteDraft.fcmVapidKey);
      if (tokenRes.ok) {
        await saveAdminFcmTokenCloud(session?.adminId, tokenRes.token, true);
      }
      const shown = await showBrowserPushNotification({
        title: t('مسارك للإنجاز السياحي — اختبار الإشعار 🔔', 'Masarik Tourism — Admin Test Alert 🔔'),
        body: t(
          'نظام الإشعارات الفورية والصوت يعمل بنجاح على هذا الجهاز ✅',
          'Push notifications & ringtone are active and working on this device ✅'
        ),
        tag: `masarik-admin-test-push-${Date.now()}`,
        data: { role: 'admin', action: 'live_chat' },
      });
      setFcmSavedMsg(
        shown
          ? t(
              tokenRes.token
                ? 'حالة الإذن: مفعّلة ✅ — تم حفظ رمز الإشعارات (fcmToken) في Firestore وإرسال الإشعار والصوت.'
                : 'حالة الإذن: مفعّلة ✅ — تم عرض إشعار التجربة وإطلاق نغمة التنبيه بنجاح.',
              'Permission Status: Active ✅ — Test push notification & ringtone sent.'
            )
          : tokenRes.permission === 'denied'
          ? t(
              'حالة الإذن: مرفوضة من إعدادات المتصفح أو الهاتف ❌ — اسمح بالإشعارات من إعدادات الجهاز.',
              'Permission Status: Blocked in browser/phone settings ❌.'
            )
          : tokenRes.error ||
            t(
              'تعذر عرض الإشعار العلوي — تأكد من منح إذن الإشعارات من المتصفح.',
              'Could not display push notification — check browser permissions.'
            )
      );
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleEnableAdminBellPush = async () => {
    if (isActivatingBellPush) return;
    setIsActivatingBellPush(true);
    setBellFeedback(null);
    playChatNotificationChime(true);
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([220, 100, 220]);
      }
    } catch {}

    try {
      const res = await requestAndGetFcmToken(siteDraft.fcmVapidKey);
      setBellPermission(res.permission);
      if (!res.ok) {
        if (res.permission === 'unsupported' && isRunningInApp()) {
          if (session?.adminId) {
            await saveAdminFcmTokenCloud(session.adminId, res.token || '', true);
            setHasAdminFcmToken(true);
          }
          setBellFeedback({
            type: 'info',
            text: t(
              'تم تشغيل نغمة التنبيه داخل التطبيق ✅ — اسمح بالإشعارات من إعدادات الهاتف لشريط الإشعارات العلوي.',
              'In-app chime active ✅ — enable Notifications in Android settings for top-bar alerts.'
            ),
          });
          return;
        }
        setBellFeedback({
          type: 'error',
          text:
            res.permission === 'denied'
              ? t(
                  'حالة الإذن: مرفوضة من إعدادات المتصفح أو الهاتف ❌ — يرجى فتح الإعدادات والسماح بالإشعارات.',
                  'Permission denied in settings ❌ — allow notifications and retry.'
                )
              : res.error || t('تعذر تفعيل الإشعارات', 'Could not enable notifications'),
        });
        return;
      }

      if (session?.adminId && res.token) {
        await saveAdminFcmTokenCloud(session.adminId, res.token, true);
        setHasAdminFcmToken(true);
      }

      await showBrowserPushNotification({
        title: 'مسارك للإنجاز السياحي',
        body: t(
          'تم تفعيل إشعارات الإدارة بنجاح ✅ ستصلك تنبيهات فورية في شريط الهاتف عند أي طلب أو رسالة.',
          'Admin push notifications enabled ✅ Instant top-bar alerts are now active.'
        ),
        tag: `masarik-admin-welcome-${Date.now()}`,
        data: { role: 'admin', action: 'live_chat' },
      });

      setBellFeedback({
        type: 'success',
        text: t('تم تفعيل إشعارات الهاتف بنجاح ✅', 'Phone push notifications enabled successfully ✅'),
      });
    } catch {
      setBellFeedback({
        type: 'error',
        text: t('حدث خطأ أثناء حفظ إعدادات الإشعارات', 'Failed to save notification settings'),
      });
    } finally {
      setIsActivatingBellPush(false);
    }
  };

  const handleTestAdminBellPush = async () => {
    if (isTestingBellPush) return;
    setIsTestingBellPush(true);
    setBellFeedback(null);
    try {
      playChatNotificationChime(true);
      try {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate([240, 110, 240]);
        }
      } catch {}

      let currentPerm = getBrowserNotificationPermission();
      if (currentPerm === 'default') {
        const res = await requestAndGetFcmToken(siteDraft.fcmVapidKey);
        currentPerm = res.permission;
        setBellPermission(res.permission);
        if (res.ok && res.token && session?.adminId) {
          await saveAdminFcmTokenCloud(session.adminId, res.token, true);
          setHasAdminFcmToken(true);
        }
      }

      const shown = await showBrowserPushNotification({
        title: t('مسارك للإنجاز السياحي — اختبار الإشعار 🔔', 'Masarik Tourism — Test Alert 🔔'),
        body: t('صوت وتنبيه الإشعارات يعمل بنجاح على هذا الجهاز! 🎉', 'Sound and notifications are working properly! 🎉'),
        tag: `masarik-admin-test-${Date.now()}`,
        data: { role: 'admin', action: 'live_chat' },
      });

      setBellFeedback({
        type: 'success',
        text: shown
          ? t('تم إطلاق إشعار ونغمة الاختبار بنجاح 🔔', 'Test notification & chime sent successfully 🔔')
          : t('تم تشغيل نغمة التنبيه بنجاح 🔔', 'Test alert chime played successfully 🔔'),
      });
    } catch {
      setBellFeedback({
        type: 'error',
        text: t('تعذر إطلاق إشعار الاختبار', 'Failed to trigger test notification'),
      });
    } finally {
      setIsTestingBellPush(false);
    }
  };

  const handleRefreshNativeBridgeToken = async () => {
    const tk = (await waitForNativeAndroidFcmToken(3500)).trim();
    if (tk) {
      setNativeBridgeToken(tk);
      await saveAdminFcmTokenCloud(session?.adminId, tk, true);
      setFcmSavedMsg(
        t(
          'تم تحديث وحفظ توكن الأندرويد (Android FCM Token) في settings/notifications بنجاح ✅.',
          'Android FCM Token refreshed and saved to settings/notifications ✅.'
        )
      );
    } else {
      const res = await requestAndGetFcmToken(siteDraft.fcmVapidKey);
      if (res.ok && res.token) {
        await saveAdminFcmTokenCloud(session?.adminId, res.token, true);
        setFcmSavedMsg(
          t(
            'تم تسجيل توكن المتصفح (FCM Token) وحفظه في السحابة ✅.',
            'Web FCM Token registered and saved to Firestore ✅.'
          )
        );
      } else {
        setFcmSavedMsg(
          t(
            'لم يتم رصد توكن أندرويد بعد — تأكد من فتح تطبيق الأندرويد والسماح بالإشعارات.',
            'No Android FCM Token detected yet — open inside Android app with notification permission.'
          )
        );
      }
    }
  };

  const handleTestCloudflareWorkerPush = async () => {
    if (isTestingWorkerPush) return;
    setIsTestingWorkerPush(true);
    setFcmSavedMsg('');
    try {
      const mergedTargets = Array.from(
        new Set(
          [...adminCloudTokens, nativeBridgeToken]
            .map((tk) => tk.trim())
            .filter((tk) => tk.length >= 10)
        )
      );
      const log = await sendTestCloudflareWorkerPush({
        tokens: mergedTargets.length > 0 ? mergedTargets : undefined,
        title: t('مسارك للإنجاز السياحي — اختبار الخلفية 🚀', 'Masarik Tourism — Worker Push Test 🚀'),
        body: t(
          'تجربة إرسال إشعار FCM عبر سيرفر Cloudflare Worker (يجب أن يصلك حتى في الخلفية ✅)',
          'Live Cloudflare Worker → FCM background delivery test ✅'
        ),
      });
      if (log) {
        setLastPushLog(log);
        if (log.outcome === 'sent') {
          setFcmSavedMsg(
            t(
              `تم الإرسال عبر Cloudflare Worker بنجاح (${log.okCount}/${log.tokenCount}) ✅`,
              `Cloudflare Worker push delivered (${log.okCount}/${log.tokenCount}) ✅`
            )
          );
        } else if (log.outcome === 'no_tokens') {
          setFcmSavedMsg(
            t(
              'لم يتم الإرسال: لا يوجد أي FCM Token محفوظ للإدارة في Firestore بعد.',
              'Skipped: No Admin FCM Tokens saved in Firestore yet.'
            )
          );
        } else {
          setFcmSavedMsg(
            t(
              `استجابة السيرفر (${log.lastStatus ?? log.statusText}): ${log.responseBody}`,
              `Worker response (${log.lastStatus ?? log.statusText}): ${log.responseBody}`
            )
          );
        }
      }
    } finally {
      setIsTestingWorkerPush(false);
    }
  };

  const handleSaveDriveStorageConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked) return;
    setDriveErrorMsg('');
    const primaryUrl = (siteDraft.primaryDriveWebAppUrl || '').trim();
    if (!primaryUrl.startsWith('https://')) {
      setDriveErrorMsg(
        t(
          'يجب أن يبدأ رابط Google Drive Web App الأساسي بـ https://',
          'Primary Google Drive Web App URL must start with https://'
        )
      );
      return;
    }
    const updated = saveSiteConfig({
      ...siteDraft,
      primaryDriveWebAppUrl: primaryUrl,
    });
    setSiteDraft(updated);
    setDriveSavedMsg(
      t(
        'تم حفظ روابط التخزين السحابي (Google Drive Web App) ومزامنتها في السحابة بنجاح.',
        'Google Drive Web App endpoints saved & synced to cloud.'
      )
    );
    setTimeout(() => setDriveSavedMsg(''), 4000);
  };

  const handleAddSecondaryDriveEndpoint = () => {
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked) return;
    setDriveErrorMsg('');
    const cleanUrl = newDriveUrl.trim();
    const cleanLabel =
      newDriveLabel.trim() ||
      t(
        `حساب Drive إضافي ${(siteDraft.additionalDriveWebApps?.length || 0) + 2}`,
        `Backup Drive ${(siteDraft.additionalDriveWebApps?.length || 0) + 2}`
      );
    if (!cleanUrl.startsWith('https://')) {
      setDriveErrorMsg(
        t(
          'يرجى إدخال رابط Web App صحيح يبدأ بـ https://script.google.com/...',
          'Please enter a valid Web App URL starting with https://'
        )
      );
      return;
    }
    const nextItem: DriveStorageEndpoint = {
      id: `drv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      url: cleanUrl,
      scope: newDriveScope,
      enabled: true,
    };
    const nextEndpoints = [...(siteDraft.additionalDriveWebApps || []), nextItem];
    const updated = saveSiteConfig({
      ...siteDraft,
      additionalDriveWebApps: nextEndpoints,
    });
    setSiteDraft(updated);
    setNewDriveLabel('');
    setNewDriveUrl('');
    setNewDriveScope('all');
    setDriveSavedMsg(
      t('تمت إضافة رابط حساب Drive الإضافي وحفظه فوراً.', 'Secondary Drive account added & saved.')
    );
    setTimeout(() => setDriveSavedMsg(''), 3500);
  };

  const handleToggleDriveEndpoint = (id: string) => {
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked) return;
    const nextEndpoints = (siteDraft.additionalDriveWebApps || []).map((ep) =>
      ep.id === id ? { ...ep, enabled: !ep.enabled } : ep
    );
    const updated = saveSiteConfig({
      ...siteDraft,
      additionalDriveWebApps: nextEndpoints,
    });
    setSiteDraft(updated);
  };

  const handleChangeDriveEndpointScope = (id: string, scope: DriveEndpointScope) => {
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked) return;
    const nextEndpoints = (siteDraft.additionalDriveWebApps || []).map((ep) =>
      ep.id === id ? { ...ep, scope } : ep
    );
    const updated = saveSiteConfig({
      ...siteDraft,
      additionalDriveWebApps: nextEndpoints,
    });
    setSiteDraft(updated);
  };

  const handleDeleteDriveEndpoint = (id: string) => {
    if ((!canEditContent && !isSuperAdmin) || !isEditUnlocked) return;
    const nextEndpoints = (siteDraft.additionalDriveWebApps || []).filter((ep) => ep.id !== id);
    const updated = saveSiteConfig({
      ...siteDraft,
      additionalDriveWebApps: nextEndpoints,
    });
    setSiteDraft(updated);
  };

  const handleToggleNewSubPerm = (perm: AdminPermission) => {
    setSubPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleAddSubAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !isEditUnlocked) return;
    setSubAdminMsg(null);
    const res = createSubAdmin(subName, subPin, subPerms, lang);
    if (!res.ok) {
      setSubAdminMsg({
        ok: false,
        text: res.error || t('تعذر إضافة المدير المساعد.', 'Could not add sub-admin.'),
      });
      return;
    }
    setSubName('');
    setSubPin('');
    setSubPerms(['manage_clients', 'activate_otp']);
    setSubAdmins(getSubAdmins());
    setSubAdminMsg({
      ok: true,
      text: t('تم إضافة المدير المساعد وتعيين صلاحياته بنجاح.', 'Sub-admin added successfully.'),
    });
  };

  const handleToggleExistingSubPerm = (sa: SubAdminAccount, perm: AdminPermission) => {
    if (!isSuperAdmin || !isEditUnlocked) return;
    const next = sa.permissions.includes(perm)
      ? sa.permissions.filter((p) => p !== perm)
      : [...sa.permissions, perm];
    setSubAdmins(updateSubAdminPermissions(sa.id, next));
  };

  const handleChangePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !isEditUnlocked) return;
    setPinChangeFeedback(null);
    if (newPinDraft.trim() !== confirmPinDraft.trim()) {
      setPinChangeFeedback({
        ok: false,
        text: t('الرمز السري الجديد وتأكيده غير متطابقين.', 'New PIN and confirmation do not match.'),
      });
      return;
    }
    const res = updateAdminPin(currentPinDraft, newPinDraft, lang);
    if (!res.ok) {
      setPinChangeFeedback({
        ok: false,
        text: res.error || t('تعذر تغيير الرمز السري.', 'Could not update Admin PIN.'),
      });
      return;
    }
    setCurrentPinDraft('');
    setNewPinDraft('');
    setConfirmPinDraft('');
    setPinChangeFeedback({
      ok: true,
      text: t('تم تغيير الرمز السري للمدير العام بنجاح.', 'General Manager PIN updated.'),
    });
  };

  const handleExportBackup = () => {
    const json = exportAllDataBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `masarik-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupMsg(
      t(
        'تم تصدير وتحميل النسخة الاحتياطية الكاملة بنجاح (العملاء + تعديلات الموقع).',
        'Full JSON backup exported (clients + live CMS edits).'
      )
    );
    setTimeout(() => setBackupMsg(''), 3500);
  };

  const formatStorageSize = (bytes: number): string => {
    if (bytes >= 1024 * 1024 * 1024) {
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ${isAr ? 'جيجابايت' : 'GB'}`;
    }
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} ${isAr ? 'ميجابايت' : 'MB'}`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} ${isAr ? 'كيلوبايت' : 'KB'}`;
  };

  const individualTravelers = useMemo(
    () => travelers.filter((tr) => tr.accountType !== 'b2b_partner'),
    [travelers]
  );
  const b2bPartners = useMemo(
    () => travelers.filter((tr) => tr.accountType === 'b2b_partner'),
    [travelers]
  );

  const individualsOnlineCount = useMemo(
    () => individualTravelers.filter((tr) => isUserCurrentlyOnline(tr)).length,
    [individualTravelers]
  );
  const b2bOnlineCount = useMemo(
    () => b2bPartners.filter((tr) => isUserCurrentlyOnline(tr)).length,
    [b2bPartners]
  );
  const totalUnreadChatCount = useMemo(
    () =>
      Object.values(chatThreads).reduce(
        (sum, th) => sum + (typeof th.unreadAdminCount === 'number' ? th.unreadAdminCount : 0),
        0
      ),
    [chatThreads]
  );

  const advancedFilterOptions = useMemo(
    () => collectClientFilterOptions(individualTravelers),
    [individualTravelers]
  );

  const activeAdvancedFiltersCount =
    (cityFilter.trim() ? 1 : 0) +
    (regDatePreset !== 'all' ? 1 : 0) +
    (visaTypeFilter.trim() ? 1 : 0);

  const handleResetAllClientFilters = () => {
    setOrderFilter('all');
    setSearchQuery('');
    setCityFilter('');
    setRegDatePreset('all');
    setRegDateFrom('');
    setRegDateTo('');
    setVisaTypeFilter('');
  };

  const engagementByPhone = useMemo(() => {
    const map: Record<string, ClientEngagementAnalysis> = {};
    for (const tr of individualTravelers) {
      const phoneKey = tr.phone.replace(/\D/g, '') || tr.phone;
      map[tr.phone] = analyzeClientEngagement({
        profile: tr,
        thread: chatThreads[phoneKey] || chatThreads[tr.phone] || null,
        messages: chatMessagesByPhone[phoneKey] || chatMessagesByPhone[tr.phone] || null,
        lang,
      });
    }
    return map;
  }, [individualTravelers, chatThreads, chatMessagesByPhone, lang]);

  const filteredRequests = useMemo(
    () =>
      sortProfilesByPresence(
        individualTravelers.filter((tr) => {
          const hasActive = hasClientActiveOrder(tr);
          const isCompleted = isClientOrderCompleted(tr);
          const isVerified = isClientAccountVerified(tr);
          const hasB2c = Boolean(tr.b2cVisa);
          const hasFiles = (tr.documents?.length || 0) > 0;
          const online = isUserCurrentlyOnline(tr);
          const passportEval = evaluatePassportValidity(tr.passportExpiryDate);
          const docStale = evaluateClientDocumentStaleness(tr).isStale;
          const engagement = engagementByPhone[tr.phone];

          if (orderFilter === 'eng_highly_likely' && engagement?.status !== 'highly_likely') return false;
          if (orderFilter === 'eng_dormant' && engagement?.status !== 'dormant') return false;
          if (orderFilter === 'stale_docs' && !docStale) return false;
          if (orderFilter === 'tier_vip' && tr.clientTier !== 'vip') return false;
          if (orderFilter === 'tier_new' && tr.clientTier !== 'new') return false;
          if (orderFilter === 'tier_delayed' && tr.clientTier !== 'delayed') return false;
          if (orderFilter === 'online' && !online) return false;
          if (orderFilter === 'verified' && !isVerified) return false;
          if (orderFilter === 'unverified' && isVerified) return false;
          if (orderFilter === 'active' && (!hasActive || isCompleted)) return false;
          if (orderFilter === 'no_orders' && hasActive) return false;
          if (orderFilter === 'b2c' && !hasB2c) return false;
          if (orderFilter === 'with_files' && !hasFiles) return false;
          if (orderFilter === 'completed' && !isCompleted) return false;
          if (orderFilter === 'expiring_passports' && !passportEval.isUnderSixMonths) return false;

          if (
            !matchesAdvancedClientFilters(tr, {
              city: cityFilter,
              regPreset: regDatePreset,
              regFrom: regDateFrom,
              regTo: regDateTo,
              visaType: visaTypeFilter,
            })
          ) {
            return false;
          }

          const q = deferredSearchQuery.trim().toLowerCase();
          if (!q) return true;
          const orderCode = (tr.orderCode || buildOrderCodeFromPhone(tr.phone)).toLowerCase();
          return (
            tr.name.toLowerCase().includes(q) ||
            tr.phone.includes(q) ||
            formatPhoneForDisplay(tr.phone).includes(q) ||
            orderCode.includes(q) ||
            (tr.passportNumber || '').toLowerCase().includes(q) ||
            (tr.city || '').toLowerCase().includes(q) ||
            (tr.preferredVisaType || '').toLowerCase().includes(q)
          );
        })
      ),
    [
      individualTravelers,
      engagementByPhone,
      orderFilter,
      deferredSearchQuery,
      cityFilter,
      regDatePreset,
      regDateFrom,
      regDateTo,
      visaTypeFilter,
    ]
  );

  const orderedRequests = useMemo(
    () =>
      orderFilter === 'expiring_passports'
        ? [...filteredRequests].sort((a, b) => {
            const da = evaluatePassportValidity(a.passportExpiryDate).remainingDays ?? 9999;
            const dbVal = evaluatePassportValidity(b.passportExpiryDate).remainingDays ?? 9999;
            return da - dbVal;
          })
        : filteredRequests,
    [filteredRequests, orderFilter]
  );

  const filteredB2BPartners = useMemo(
    () =>
      sortProfilesByPresence(
        b2bPartners.filter((tr) => {
          if (b2bOnlineOnly && !isUserCurrentlyOnline(tr)) return false;
          const q = deferredB2bSearchQuery.trim().toLowerCase();
          if (!q) return true;
          const orderCode = (tr.orderCode || buildOrderCodeFromPhone(tr.phone)).toLowerCase();
          return (
            (tr.companyName || tr.name || '').toLowerCase().includes(q) ||
            (tr.contactPersonName || '').toLowerCase().includes(q) ||
            tr.phone.includes(q) ||
            formatPhoneForDisplay(tr.phone).includes(q) ||
            orderCode.includes(q)
          );
        })
      ),
    [b2bPartners, b2bOnlineOnly, deferredB2bSearchQuery]
  );

  const chatDirectoryClients = useMemo(
    () =>
      [...travelers]
        .filter((tr) => {
          if (chatInboxFilter === 'individual' && tr.accountType === 'b2b_partner') return false;
          if (chatInboxFilter === 'b2b_partner' && tr.accountType !== 'b2b_partner') return false;
          const q = chatSearchQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            (tr.companyName || '').toLowerCase().includes(q) ||
            (tr.contactPersonName || '').toLowerCase().includes(q) ||
            tr.name.toLowerCase().includes(q) ||
            tr.phone.includes(q) ||
            formatPhoneForDisplay(tr.phone).includes(q)
          );
        })
        .sort((a, b) => {
          const thA = chatThreads[a.phone];
          const thB = chatThreads[b.phone];
          const unA = thA?.unreadAdminCount || 0;
          const unB = thB?.unreadAdminCount || 0;
          if (unA > 0 && unB === 0) return -1;
          if (unB > 0 && unA === 0) return 1;
          const tMsgA = thA?.lastMessageAt ? Date.parse(thA.lastMessageAt) : 0;
          const tMsgB = thB?.lastMessageAt ? Date.parse(thB.lastMessageAt) : 0;
          if (tMsgA !== tMsgB) return tMsgB - tMsgA;
          const onA = isUserCurrentlyOnline(a);
          const onB = isUserCurrentlyOnline(b);
          if (onA !== onB) return onA ? -1 : 1;
          const seenA = Date.parse(a.lastSeenAt || a.createdAt || '');
          const seenB = Date.parse(b.lastSeenAt || b.createdAt || '');
          return (Number.isFinite(seenB) ? seenB : 0) - (Number.isFinite(seenA) ? seenA : 0);
        }),
    [travelers, chatInboxFilter, chatSearchQuery, chatThreads]
  );

  const activeChatClient =
    (activeChatPhone && travelers.find((tr) => tr.phone === activeChatPhone)) ||
    chatDirectoryClients[0] ||
    null;

  const pendingOtpClients = useMemo(() => getPendingOtpClients(travelers), [travelers]);
  const otpQueueClients = showAllOtpClients ? travelers : pendingOtpClients;

  const clientMessagesAndReceipts = useMemo(
    () =>
      travelers.filter(
        (tr) =>
          Boolean(tr.preferredVisaType) ||
          Boolean(tr.adminNotes) ||
          (tr.documents || []).some((d) => d.docType === 'receipt')
      ),
    [travelers]
  );

  const pendingCount = pendingOtpClients.length;
  const kpiSummary = useMemo(() => {
    let verified = 0;
    let noOrders = 0;
    let b2cInd = 0;
    let activeOrders = 0;
    let withFiles = 0;
    let expiringPassports = 0;
    let completed = 0;
    let vipClients = 0;
    let newTierClients = 0;
    let delayedClients = 0;
    let staleDocClients = 0;
    let highlyLikelyClients = 0;
    let dormantClients = 0;

    for (const tr of individualTravelers) {
      const isVer = isClientAccountVerified(tr);
      const hasAct = hasClientActiveOrder(tr);
      const isComp = isClientOrderCompleted(tr);
      if (isVer) verified++;
      if (!hasAct) noOrders++;
      if (tr.b2cVisa) b2cInd++;
      if (hasAct && !isComp) activeOrders++;
      if ((tr.documents?.length || 0) > 0) withFiles++;
      if (evaluatePassportValidity(tr.passportExpiryDate).isUnderSixMonths) expiringPassports++;
      if (isComp) completed++;
      if (tr.clientTier === 'vip') vipClients++;
      else if (tr.clientTier === 'new') newTierClients++;
      else if (tr.clientTier === 'delayed') delayedClients++;
      if (evaluateClientDocumentStaleness(tr).isStale) staleDocClients++;
      const engStatus = engagementByPhone[tr.phone]?.status;
      if (engStatus === 'highly_likely') highlyLikelyClients++;
      else if (engStatus === 'dormant') dormantClients++;
    }

    const b2cActive = travelers.filter((tr) => tr.b2cVisa && tr.b2cVisa.status !== 'exited');
    const b2cUrgent = b2cActive.filter((tr) => isB2cUrgentOrWarning(tr.b2cVisa)).length;
    const msgBadge =
      pendingCount +
      travelers.filter(
        (tr) =>
          !isClientAccountVerified(tr) ||
          (tr.documents || []).some((d) => d.docType === 'receipt')
      ).length;

    return {
      verifiedClientsCount: verified,
      unverifiedClientsCount: individualTravelers.length - verified,
      noOrdersClientsCount: noOrders,
      b2cIndividualCount: b2cInd,
      b2cActiveTravelers: b2cActive,
      b2cUrgentAlertsCount: b2cUrgent,
      activeOrdersCount: activeOrders,
      withFilesCount: withFiles,
      expiringPassportCount: expiringPassports,
      completedCount: completed,
      vipClientsCount: vipClients,
      newTierClientsCount: newTierClients,
      delayedClientsCount: delayedClients,
      staleDocClientsCount: staleDocClients,
      highlyLikelyClientsCount: highlyLikelyClients,
      dormantClientsCount: dormantClients,
      messagesBadgeCount: msgBadge,
    };
  }, [individualTravelers, engagementByPhone, travelers, pendingCount]);

  const {
    verifiedClientsCount,
    unverifiedClientsCount,
    noOrdersClientsCount,
    b2cIndividualCount,
    b2cActiveTravelers,
    b2cUrgentAlertsCount,
    activeOrdersCount,
    withFilesCount,
    expiringPassportCount,
    completedCount,
    vipClientsCount,
    newTierClientsCount,
    delayedClientsCount,
    staleDocClientsCount,
    highlyLikelyClientsCount,
    dormantClientsCount,
    messagesBadgeCount,
  } = kpiSummary;

  const upcoming24hAppointmentAlerts = useMemo(() => {
    return collectUpcoming24hAppointmentAlerts(travelers);
  }, [travelers]);

  const overrideTextCount = Object.keys(cmsState.textOverrides).length;
  const storageStats = useMemo(() => computeStorageUsageStats(travelers), [travelers]);
  const cleanupPreview = useMemo(
    () => previewOldCompletedAttachmentsCleanup(travelers, cleanupAgeDays),
    [travelers, cleanupAgeDays]
  );

  const SafeLockBanner: React.FC<{ scopeLabelAr: string; scopeLabelEn: string }> = ({
    scopeLabelAr,
    scopeLabelEn,
  }) =>
    isEditUnlocked ? null : (
      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start sm:items-center gap-2.5 text-amber-950">
          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          <div>
            <span className="font-black block">
              {t(
                'وضع المتابعة والاستقبال الآمن مفعّل (قفل التعديل نشط)',
                'Safe Follow-Up Mode Active (Edit Lock Enabled)'
              )}
            </span>
            <span className="text-[11px] text-amber-800">
              {t(
                `لحماية المنصة من التعديلات غير المقصودة، قسم (${scopeLabelAr}) مقفل حالياً للقراءة فقط.`,
                `To prevent accidental edits, (${scopeLabelEn}) is currently read-only.`
              )}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={unlockEditMode}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition"
        >
          <Unlock className="w-3.5 h-3.5" />
          <span>{t('فتح وضع التعديل والإدارة', 'Unlock Edit Mode')}</span>
        </button>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#F1F5F9] pb-24 md:pb-16 text-[#0F2438]" dir={dir}>
      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Sleek Compact Manager Header Card (Calm Dark Navy with Delicate Gold Accents) */}
        <div className="bg-gradient-to-r from-[#0A1926] via-[#0F2438] to-[#163B65] text-white rounded-2xl p-3.5 sm:p-5 border border-[#C6A052]/50 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C6A052]/15 border border-[#C6A052]/60 text-[#E5C887] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-black text-white truncate">
                  {t('لوحة التحكم والإدارة', 'Management & Control Panel')}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#E5C887] text-[10.5px] font-bold">
                  {isSuperAdmin
                    ? t('المدير العام', 'General Manager')
                    : t(`مدير مساعد · ${session?.name || ''}`, `Sub-Admin · ${session?.name || ''}`)}
                </span>
                <button
                  type="button"
                  onClick={toggleEditLock}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                    isEditUnlocked
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50 hover:bg-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-200 border-amber-400/50 hover:bg-amber-500/30'
                  }`}
                  title={
                    isEditUnlocked
                      ? t('وضع التعديل مفتوح — اضغط للقفل', 'Edit Mode Unlocked — Click to lock')
                      : t('وضع المتابعة الآمن — اضغط لفتح التعديل', 'Safe Mode — Click to unlock')
                  }
                >
                  {isEditUnlocked ? (
                    <>
                      <Unlock className="w-2.5 h-2.5" />
                      <span>{t('وضع التعديل', 'Edit Mode')}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-2.5 h-2.5" />
                      <span>{t('وضع آمن', 'Safe Mode')}</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <p className="text-[11px] text-slate-300 truncate">
                  {t('منظومة مسارك للإنجاز السياحي — إدارة العمليات والعملاء', 'Masarik Tourism — Operations & Client Directory')}
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                    dbConnectionState === 'connected'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : dbConnectionState === 'syncing'
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                      : 'bg-red-500/20 border-red-400/50 text-red-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      dbConnectionState === 'connected'
                        ? 'bg-emerald-400 animate-pulse'
                        : dbConnectionState === 'syncing'
                        ? 'bg-sky-300 animate-ping'
                        : 'bg-red-400'
                    }`}
                  />
                  <span>
                    {dbConnectionState === 'connected'
                      ? t('متصل بقاعدة البيانات مباشرة 🟢', 'Live Firestore Connected 🟢')
                      : dbConnectionState === 'syncing'
                      ? t('جاري المزامنة الفورية...', 'Syncing Live...')
                      : t('انقطع الاتصال بالسحابة 🔴', 'Cloud Offline 🔴')}
                  </span>
                  <span className="opacity-75 tabular-nums hidden sm:inline">
                    ·{' '}
                    {new Date(lastSyncedAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </span>
                {manualRefreshFeedback && (
                  <span className="px-2 py-0.5 rounded-full bg-[#C6A052]/25 border border-[#C6A052]/60 text-[#E5C887] text-[10px] font-bold">
                    {manualRefreshFeedback}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Instant Cloud Refresh Button */}
            <button
              type="button"
              disabled={isManualRefreshing}
              onClick={() => void handleManualCloudRefresh()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-60 text-[#E5C887] border border-[#C6A052]/50 text-xs font-black flex items-center gap-1.5 transition cursor-pointer active:scale-95"
              title={t('سحب أحدث البيانات من Firestore مباشرة', 'Fetch latest data directly from Firestore')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isManualRefreshing ? 'animate-spin' : ''}`} />
              <span>{t('تحديث البيانات الفوري', 'Instant Data Sync')}</span>
            </button>

            {/* Notifications Bell with Green Indicator & Centered Floating Modal */}
            <button
              type="button"
              onClick={() => setShowBellPopover((v) => !v)}
              className="relative w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5C887] border border-[#C6A052]/40 flex items-center justify-center transition cursor-pointer active:scale-95"
              title={t('إعدادات إشعارات الهاتف والتنبيهات', 'Phone Notifications Settings')}
              aria-label={t('إشعارات الإدارة', 'Admin Notifications')}
            >
              <Bell className="w-4 h-4" />
              {(bellPermission === 'granted' || hasAdminFcmToken) && (
                <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0F2438]" />
              )}
            </button>

            {showBellPopover && (
              <div
                className="fixed inset-0 flex items-center justify-center z-50 bg-[#0A1926]/65 backdrop-blur-xs p-4"
                onClick={() => setShowBellPopover(false)}
                dir={dir}
              >
                <div
                  className="w-full max-w-sm rounded-3xl bg-[#0F2438] text-white border-2 border-[#C6A052]/70 shadow-2xl p-5 space-y-3.5 animate-in fade-in zoom-in-95"
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-label={t('إشعارات الهاتف الفورية', 'Instant Push Notifications')}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#E5C887] flex items-center justify-center">
                        <Bell className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-black text-white">
                        {t('إشعارات الهاتف الفورية', 'Instant Push Notifications')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBellPopover(false)}
                      className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition cursor-pointer"
                      aria-label={t('إغلاق', 'Close')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-slate-200 space-y-1">
                    <div className="flex items-center gap-2 font-bold">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          bellPermission === 'granted' || hasAdminFcmToken
                            ? 'bg-emerald-400'
                            : 'bg-amber-400'
                        }`}
                      />
                      <span>
                        {bellPermission === 'granted' || hasAdminFcmToken
                          ? t('الإشعارات مفعّلة على هذا الجهاز ✅', 'Notifications enabled on this device ✅')
                          : t('الإشعارات غير مفعّلة حالياً', 'Notifications not enabled yet')}
                      </span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      {t('تنبيهات فورية في شريط الهاتف لأي طلب أو رسالة جديدة.', 'Top-bar phone alerts for any new request or chat.')}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={isActivatingBellPush}
                      onClick={() => void handleEnableAdminBellPush()}
                      className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A052] to-[#E5C887] text-[#0A1926] text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer hover:brightness-105 active:scale-95 disabled:opacity-60"
                    >
                      {isActivatingBellPush ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Smartphone className="w-4 h-4" />
                      )}
                      <span>{t('تفعيل إشعارات الهاتف 🔔', 'Enable Phone Alerts 🔔')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isTestingBellPush}
                      onClick={() => void handleTestAdminBellPush()}
                      className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5C887] border border-[#C6A052]/40 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 disabled:opacity-60"
                    >
                      {isTestingBellPush ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                      <span>{t('اختبار الإشعار والصوت 🔊', 'Test Alert & Chime 🔊')}</span>
                    </button>
                  </div>

                  {bellFeedback && (
                    <div
                      className={`p-2.5 rounded-xl text-[11px] font-bold text-center border ${
                        bellFeedback.type === 'success'
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : bellFeedback.type === 'info'
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                          : 'bg-red-500/20 border-red-400/50 text-red-200'
                      }`}
                    >
                      {bellFeedback.text}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Standalone Super Admin Control Center Button */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openControlCenter}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5C887] border border-[#C6A052]/60 text-xs font-black flex items-center gap-1.5 transition cursor-pointer active:scale-95 whitespace-nowrap"
                title={t('مركز التحكم والإعدادات الشاملة للمدير العام', 'Super Admin Control Center')}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" />
                <span>{t('⚙️ مركز التحكم الشامل', '⚙️ Control Center')}</span>
              </button>
            )}

            {/* 1-Click Toggle to Linked Personal Account without Logout */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={togglePersonalAccountMode}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 whitespace-nowrap"
                title={t(
                  `التبديل للحساب الشخصي (${liveSiteConfig.personalManagerEmail}) دون تسجيل خروج`,
                  `Switch to Personal View (${liveSiteConfig.personalManagerEmail}) without logout`
                )}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#E5C887] shrink-0" />
                <span>{t('الحساب الشخصي', 'Personal Mode')}</span>
              </button>
            )}

            {/* Button 1: Full Admin Dashboard (Primary Gold Highlight) */}
            <button
              type="button"
              onClick={() => setAdminMode('dashboard')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>{t('لوحة الإدارة الشاملة', 'Full Admin Dashboard')}</span>
            </button>

            {/* Button 2: Live Site Editor Mode */}
            <button
              type="button"
              onClick={() => {
                if (!isEditUnlocked && canEditContent) {
                  unlockEditMode();
                }
                setAdminMode('live_editor');
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E5C887]" />
              <span>{t('وضع تعديل الموقع', 'Live Site Editor')}</span>
            </button>

            {/* Small Sleek Logout Button */}
            <button
              type="button"
              onClick={logoutAdmin}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-600 text-red-200 hover:text-white border border-red-500/40 text-xs font-bold flex items-center gap-1 transition cursor-pointer active:scale-95"
              title={t('خروج من الإدارة', 'Logout')}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('خروج', 'Logout')}</span>
            </button>
          </div>
        </div>

        {/* Global Instant Admin Search Bar (Name, Phone, Passport Number, Order Code) */}
        {canManageClients && (
          <div ref={globalSearchContainerRef} className="relative z-30">
            <div className="bg-white border border-slate-200 focus-within:border-[#0F2438] focus-within:ring-2 focus-within:ring-[#C6A052]/25 rounded-2xl px-3.5 py-2 shadow-xs flex items-center gap-2.5 transition">
              <Search className="w-4 h-4 text-[#C6A052] shrink-0" />
              <input
                ref={globalSearchInputRef}
                type="text"
                value={globalSearchQuery}
                onFocus={() => setIsGlobalSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  setIsGlobalSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsGlobalSearchOpen(false);
                    globalSearchInputRef.current?.blur();
                  } else if (e.key === 'ArrowDown' && globalSearchResults.length > 0) {
                    e.preventDefault();
                    setIsGlobalSearchOpen(true);
                    setGlobalSearchActiveIndex((prev) =>
                      (prev + 1) % globalSearchResults.length
                    );
                  } else if (e.key === 'ArrowUp' && globalSearchResults.length > 0) {
                    e.preventDefault();
                    setIsGlobalSearchOpen(true);
                    setGlobalSearchActiveIndex((prev) =>
                      (prev - 1 + globalSearchResults.length) % globalSearchResults.length
                    );
                  } else if (e.key === 'Enter' && globalSearchQuery.trim()) {
                    const picked =
                      globalSearchResults[globalSearchActiveIndex] ||
                      globalSearchResults[0];
                    if (picked) {
                      e.preventDefault();
                      handleSelectGlobalSearchResult(picked);
                    }
                  }
                }}
                placeholder={t(
                  'بحث عالمي فوري عن أي عميل بالاسم، رقم الهاتف، رقم جواز السفر، أو كود الطلب...',
                  'Global instant search by client name, phone number, passport number, or order code...'
                )}
                aria-label={t('بحث عالمي عن العملاء', 'Global client search')}
                className="w-full min-h-[36px] bg-transparent text-xs sm:text-sm font-bold text-[#0F2438] placeholder:text-slate-400 focus:outline-none"
              />
              {globalSearchQuery.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearchQuery('');
                    setIsGlobalSearchOpen(false);
                    globalSearchInputRef.current?.focus();
                  }}
                  aria-label={t('مسح البحث العالمي', 'Clear global search')}
                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="hidden md:inline-flex items-center px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-slate-500 shrink-0">
                Ctrl+K
              </span>
            </div>

            {isGlobalSearchOpen && globalSearchQuery.trim().length > 0 && (
              <div
                role="listbox"
                className="absolute top-full inset-x-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-40"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
                  <span>
                    {globalSearchResults.length > 0
                      ? t(
                          `نتائج البحث المقترحة (${globalSearchResults.length})`,
                          `Suggested matches (${globalSearchResults.length})`
                        )
                      : t('لا توجد نتائج مطابقة', 'No matching clients found')}
                  </span>
                  <span className="text-slate-400 truncate max-w-[220px]">
                    {globalSearchQuery.trim()}
                  </span>
                </div>

                {globalSearchResults.length > 0 ? (
                  <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                    {globalSearchResults.map((res, index) => {
                      const isActive = index === globalSearchActiveIndex;
                      const matchLabel =
                        res.matchField === 'passport'
                          ? t('تطابق جواز السفر', 'Passport Match')
                          : res.matchField === 'family_passport'
                          ? t('جواز مرافق/تابع', 'Companion Passport')
                          : res.matchField === 'phone'
                          ? t('رقم الهاتف', 'Phone Match')
                          : res.matchField === 'orderCode'
                          ? t('كود الطلب', 'Order Code')
                          : res.matchField === 'company'
                          ? t('شركة B2B', 'B2B Partner')
                          : t('الاسم', 'Name Match');
                      const displayPassport =
                        res.matchedPassportNumber || res.passportNumber;
                      const stageLabel = hasClientActiveOrder(res.profile)
                        ? translateOrderStatus(
                            normalizeOrderStatusValue(res.profile.orderStatus),
                            lang
                          )
                        : t('بدون طلب نشط', 'No Active Order');

                      return (
                        <div
                          key={res.profile.phone}
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setGlobalSearchActiveIndex(index)}
                          onClick={() => handleSelectGlobalSearchResult(res)}
                          className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition ${
                            isActive ? 'bg-[#FAF8F2]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-black text-[#0F2438] truncate">
                                {res.displayName}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#0F2438]/5 border border-[#0F2438]/15 text-[10.5px] font-bold text-[#0F2438]">
                                {matchLabel}
                              </span>
                              <span className="text-[11px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                                {stageLabel}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 font-bold">
                              <span dir="ltr" className="font-mono tabular-nums text-[#0F2438]">
                                {formatPhoneForDisplay(res.phone)}
                              </span>
                              {displayPassport && (
                                <span dir="ltr" className="font-mono tabular-nums text-amber-800">
                                  PP: {displayPassport}
                                </span>
                              )}
                              {res.orderCode && (
                                <span dir="ltr" className="font-mono tabular-nums text-slate-500">
                                  {res.orderCode}
                                </span>
                              )}
                              {res.matchedFamilyMemberName && (
                                <span className="text-slate-500">
                                  ({res.matchedFamilyMemberName})
                                </span>
                              )}
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectGlobalSearchResult(res)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>{t('فتح الملف', 'Open File')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectGlobalSearchResult(res, 'documents')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{t('المستندات', 'Docs')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsGlobalSearchOpen(false);
                                handleOpenClientChat(res.profile.phone);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{t('دردشة', 'Chat')}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-4 py-6 text-center text-xs font-bold text-slate-500">
                    {t(
                      'لم يتم العثور على عميل مطابق لهذا الاسم أو رقم الهاتف أو جواز السفر.',
                      'No client matched that name, phone number, or passport number.'
                    )}
                  </div>
                )}

                {globalSearchResults.length > 0 && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500">
                      {t('اضغط Enter لفتح أول نتيجة', 'Press Enter to open top match')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(globalSearchQuery.trim());
                        setActiveTab('individuals');
                        setOrderFilter('all');
                        setSelectedClientPhone(null);
                        setIsGlobalSearchOpen(false);
                      }}
                      className="text-xs font-black text-[#0F2438] hover:text-[#C6A052] cursor-pointer transition"
                    >
                      {t('تصفية قائمة العملاء بهذه النتيجة ←', 'Filter directory with query →')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Real-Time Instant Alert Toast for New Pending OTP Requests */}
        {realtimeAlert && (
          <div className="bg-gradient-to-l from-amber-50 via-white to-amber-50 border-2 border-amber-400 rounded-2xl p-3.5 sm:p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-[#0F2438] text-sm">
                    {realtimeAlert.isPendingVerification
                      ? t('طلب تفعيل عميل جديد الآن!', 'New Client Verification Request!')
                      : t('تحديث حساب عميل وارد الآن!', 'Incoming Client Update!')}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10.5px] font-black tabular-nums">
                    {realtimeAlert.timestamp}
                  </span>
                </div>
                <p className="text-slate-700 font-bold mt-0.5 truncate">
                  {realtimeAlert.name} ·{' '}
                  <span dir="ltr" className="tabular-nums text-[#0F2438]">
                    {formatPhoneForDisplay(realtimeAlert.phone)}
                  </span>
                  {realtimeAlert.otp && (
                    <span className="ms-2 text-[#0284C7] font-black tabular-nums">
                      OTP: {realtimeAlert.otp}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('messages_otp');
                  setSelectedClientPhone(null);
                  setRealtimeAlert(null);
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('معالجة وتفعيل الآن', 'Handle & Activate Now')}</span>
              </button>
              <button
                type="button"
                onClick={() => setAlertSoundEnabled((v) => !v)}
                title={t('تشغيل/كتم تنبيه الصوت', 'Toggle Alert Chime')}
                className={`min-h-[38px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition ${
                  alertSoundEnabled
                    ? 'bg-white border-amber-300 text-[#0F2438]'
                    : 'bg-slate-100 border-slate-300 text-slate-500'
                }`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRealtimeAlert(null)}
                aria-label={t('إغلاق التنبيه', 'Dismiss Alert')}
                className="min-h-[38px] px-2.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Urgent B2C Visa Exit Deadline Alert Banner (Always Visible at Top When Active Alerts Exist) */}
        {canManageClients && b2cUrgentAlertsCount > 0 && (
          <div className="bg-gradient-to-l from-red-50 via-white to-amber-50 border-2 border-red-300 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-red-900 text-sm">
                    {t(
                      `تنبيه عاجل: ${b2cUrgentAlertsCount} مسافر B2C اقترب أو تجاوز أقصى موعد للخروج!`,
                      `Urgent B2C Alert: ${b2cUrgentAlertsCount} traveler(s) near or past max departure date!`
                    )}
                  </span>
                </div>
                <p className="text-slate-700 font-bold mt-0.5">
                  {t(
                    'يرجى مراجعة قسم تأشيرات B2C وإرسال تذكير واتساب للمسافرين لتجنب غرامات التأخير.',
                    'Review the B2C Visas tab and send WhatsApp exit reminders to avoid overstay penalties.'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('b2c_visas');
                setSelectedClientPhone(null);
              }}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition shadow-xs"
            >
              <span>{t('🕋 مراجعة تنبيهات B2C الآن', '🕋 Review B2C Alerts')}</span>
            </button>
          </div>
        )}

        {/* Upcoming 24-Hour Tasheer / GAMCA Appointment Reminder Alert Banner */}
        {canManageClients && upcoming24hAppointmentAlerts.length > 0 && (
          <div className="bg-gradient-to-l from-amber-50 via-white to-sky-50 border-2 border-amber-400 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-[#0F2438] text-sm">
                    {t(
                      `تنبيه المواعيد: يوجد ${upcoming24hAppointmentAlerts.length} موعد (تساهيل/جامكا) خلال الـ 24 ساعة القادمة بحاجة لإرسال تذكير واتساب!`,
                      `Appointment Alert: ${upcoming24hAppointmentAlerts.length} Tasheer/GAMCA appointment(s) in next 24 hours need WhatsApp reminder!`
                    )}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10.5px] font-black tabular-nums">
                    {upcoming24hAppointmentAlerts[0]?.displayName} ·{' '}
                    {upcoming24hAppointmentAlerts[0]?.client.appointmentDetails?.appointmentDate}
                  </span>
                </div>
                <p className="text-slate-700 font-bold mt-0.5">
                  {t(
                    'تأكد من تأكيد حضور العميل والأوراق المطلوبة (أصل الجواز، الصور الشخصية، إشعار الباركود) لتجنب فوات الموعد.',
                    'Confirm traveler attendance and required documents (passport, photos, QR pass) to avoid missing the appointment.'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = upcoming24hAppointmentAlerts[0];
                if (target) {
                  handleOpenClientFromAnyTab(target.phone, 'appointment_calendar');
                }
              }}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition shadow-xs"
            >
              <Calendar className="w-4 h-4" />
              <span>{t('📅 فتح تقويم الموعد وإرسال التذكير', '📅 Open Appointment & Send Reminder')}</span>
            </button>
          </div>
        )}

        {/* Executive Top KPI Strip (5 Clickable Cards with Instant Filtering) */}
        {canManageClients && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 text-center tabular-nums">
            <button
              type="button"
              onClick={() => {
                setActiveTab('individuals');
                setSelectedClientPhone(null);
                handleKpiFilterClick('all');
              }}
              className={`rounded-2xl p-3.5 shadow-xs transition cursor-pointer flex items-center justify-between text-start border ${
                activeTab === 'individuals' && orderFilter === 'all'
                  ? 'bg-white border-[#0F2438] ring-2 ring-[#0F2438]/15 shadow-md'
                  : 'bg-white border-slate-200 hover:border-[#0F2438]'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-slate-500 block truncate">
                  {t('إجمالي العملاء', 'Total Clients')}
                </span>
                <span className="text-xl sm:text-2xl font-black text-[#0F2438] font-mono">
                  {individualTravelers.length}
                </span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0F2438] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('individuals');
                setSelectedClientPhone(null);
                handleKpiFilterClick('online');
              }}
              className={`rounded-2xl p-3.5 shadow-xs transition cursor-pointer flex items-center justify-between text-start border ${
                activeTab === 'individuals' && orderFilter === 'online'
                  ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 shadow-md'
                  : 'bg-emerald-50/75 border-emerald-200 hover:border-emerald-400'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-emerald-900 flex items-center gap-1 truncate">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="truncate">{t('العملاء المتصلون الآن', 'Online Clients')}</span>
                </span>
                <span className="text-xl sm:text-2xl font-black text-emerald-800 font-mono">
                  {individualsOnlineCount}
                </span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('individuals');
                setSelectedClientPhone(null);
                handleKpiFilterClick('active');
              }}
              className={`rounded-2xl p-3.5 shadow-xs transition cursor-pointer flex items-center justify-between text-start border ${
                activeTab === 'individuals' && orderFilter === 'active'
                  ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-500/20 shadow-md'
                  : 'bg-sky-50/75 border-sky-200 hover:border-sky-400'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-sky-900 block truncate">
                  {t('الطلبات الجارية', 'Active Orders')}
                </span>
                <span className="text-xl sm:text-2xl font-black text-sky-900 font-mono">
                  {activeOrdersCount}
                </span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Inbox className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('individuals');
                setSelectedClientPhone(null);
                handleKpiFilterClick('unverified');
              }}
              className={`rounded-2xl p-3.5 shadow-xs transition cursor-pointer flex items-center justify-between text-start border ${
                activeTab === 'individuals' && orderFilter === 'unverified'
                  ? 'bg-amber-50 border-amber-600 ring-2 ring-amber-500/20 shadow-md'
                  : unverifiedClientsCount > 0
                  ? 'bg-amber-50/80 border-amber-300 hover:border-amber-500'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`text-[11px] font-bold block truncate ${
                    unverifiedClientsCount > 0 ? 'text-amber-950' : 'text-slate-600'
                  }`}
                >
                  {t('بانتظار التوثيق', 'Pending Verification')}
                </span>
                <span
                  className={`text-xl sm:text-2xl font-black font-mono ${
                    unverifiedClientsCount > 0 ? 'text-amber-800' : 'text-slate-700'
                  }`}
                >
                  {unverifiedClientsCount}
                </span>
              </div>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  unverifiedClientsCount > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('b2c_visas');
                setSelectedClientPhone(null);
              }}
              className={`col-span-2 sm:col-span-1 border rounded-2xl p-3.5 shadow-xs transition cursor-pointer flex items-center justify-between text-start ${
                activeTab === 'b2c_visas'
                  ? 'ring-2 ring-[#C6A052] shadow-md ' +
                    (b2cUrgentAlertsCount > 0 ? 'bg-red-50 border-red-500' : 'bg-[#FAF8F2] border-[#C6A052]')
                  : b2cUrgentAlertsCount > 0
                  ? 'bg-red-50 border-red-300 hover:border-red-500'
                  : 'bg-[#FAF8F2] border-[#C6A052]/50 hover:border-[#C6A052]'
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`text-[11px] font-bold block truncate ${
                    b2cUrgentAlertsCount > 0 ? 'text-red-900' : 'text-[#0F2438]'
                  }`}
                >
                  {t('تنبيهات خروج تأشيرات B2C العاجلة', 'Urgent B2C Exit Alerts')}
                </span>
                <span
                  className={`text-xl sm:text-2xl font-black font-mono ${
                    b2cUrgentAlertsCount > 0 ? 'text-red-700' : 'text-[#0F2438]'
                  }`}
                >
                  {b2cUrgentAlertsCount}
                </span>
              </div>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-base ${
                  b2cUrgentAlertsCount > 0 ? 'bg-red-100 text-red-700' : 'bg-[#0F2438] text-[#E5C887]'
                }`}
              >
                🕋
              </div>
            </button>
          </div>
        )}

        {/* Organized CRM, B2C Visas, B2B Partners & Live Chat Navigation */}
        <div className="bg-white rounded-2xl p-2 border border-slate-200 shadow-xs flex items-center gap-2 overflow-x-auto">
          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('individuals');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'individuals'
                  ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Inbox className="w-4 h-4 shrink-0" />
              <span>{t('العملاء الأفراد', 'Individual Clients')}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10.5px] tabular-nums font-black border border-current/20">
                {individualTravelers.length}
              </span>
              {individualsOnlineCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] tabular-nums font-black flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>{individualsOnlineCount}</span>
                </span>
              )}
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('b2c_visas');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'b2c_visas'
                  ? 'bg-[#0F2438] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                  : 'text-slate-700 hover:bg-[#FAF8F2]'
              }`}
            >
              <span>{t('🕋 تأشيرات B2C', '🕋 B2C Visas')}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#C6A052]/20 text-[10.5px] tabular-nums font-black border border-[#C6A052]/40">
                {b2cActiveTravelers.length}
              </span>
              {b2cUrgentAlertsCount > 0 && (
                <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10.5px] font-black flex items-center justify-center tabular-nums">
                  {b2cUrgentAlertsCount}
                </span>
              )}
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('b2b_partners');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'b2b_partners'
                  ? 'bg-gradient-to-l from-[#0F2438] to-[#163B65] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                  : 'text-slate-700 hover:bg-amber-50/70'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0 text-[#C6A052]" />
              <span>{t('الشركات والشركاء (B2B)', 'B2B Partners')}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#C6A052]/20 text-[10.5px] tabular-nums font-black border border-[#C6A052]/40">
                {b2bPartners.length}
              </span>
              {b2bOnlineCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] tabular-nums font-black">
                  {b2bOnlineCount}
                </span>
              )}
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('live_chat');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'live_chat'
                  ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t('المحادثات الفورية', 'Live Chat Inbox')}</span>
              {totalUnreadChatCount > 0 && (
                <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10.5px] font-black flex items-center justify-center tabular-nums">
                  {totalUnreadChatCount}
                </span>
              )}
            </button>
          )}

          {(canActivateOtp || canManageClients) && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('messages_otp');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'messages_otp'
                  ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>{t('الرسائل وتفعيل OTP', 'OTP & Receipts')}</span>
              {pendingCount > 0 ? (
                <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10.5px] font-black flex items-center justify-center tabular-nums">
                  {pendingCount}
                </span>
              ) : messagesBadgeCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[10.5px] font-black tabular-nums">
                  {clientMessagesAndReceipts.length}
                </span>
              ) : null}
            </button>
          )}

          {canEditContent && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('ads');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'ads'
                  ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>{t('الإعلانات والعروض', 'Ads & Offers')}</span>
              {!isEditUnlocked && <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />}
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('doc_monitor');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'doc_monitor'
                  ? 'bg-[#0F2438] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="w-4 h-4 shrink-0 text-[#C6A052]" />
              <span>{t('مراقب المستندات', 'Doc Monitor')}</span>
              {(() => {
                const docStats = computeDocumentMonitorStats(
                  collectGlobalDocumentAuditRecords(travelers)
                );
                const attention = docStats.rejectedCount + docStats.pendingReviewCount;
                return docStats.totalDocs > 0 ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-black tabular-nums ${
                      docStats.rejectedCount > 0
                        ? 'bg-red-600 text-white'
                        : attention > 0
                        ? 'bg-sky-100 text-sky-900'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {attention > 0 ? attention : docStats.totalDocs}
                  </span>
                ) : null;
              })()}
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('reports');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'reports'
                  ? 'bg-[#0F2438] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0 text-[#C6A052]" />
              <span>{t('التقارير', 'Reports')}</span>
            </button>
          )}

          {canManageClients && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('staff_performance');
                setSelectedClientPhone(null);
              }}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
                activeTab === 'staff_performance'
                  ? 'bg-[#0F2438] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Award className="w-4 h-4 shrink-0 text-[#C6A052]" />
              <span>{t('أداء الموظفين', 'Staff KPIs')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveTab('settings');
              setSelectedClientPhone(null);
            }}
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap min-h-[44px] ${
              activeTab === 'settings'
                ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{t('الخدمات والإعدادات', 'Settings')}</span>
            {!isEditUnlocked && <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />}
          </button>
        </div>

        {/* ===================================================================== */}
        {/* TAB 1: INDIVIDUAL CLIENTS DIRECTORY (ONLINE-FIRST PRESENCE SORTING)   */}
        {/* ===================================================================== */}
        {activeTab === 'individuals' && canManageClients && (
          <div className="space-y-4">
            {/* Platform Visitor Analytics Summary Card (General Manager Only) */}
            <div className="bg-gradient-to-l from-[#0F2438] via-[#163B65] to-[#0F2438] border-2 border-[#C6A052]/60 rounded-2xl p-4 sm:p-5 text-white shadow-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#E5C887] flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {t('إحصائيات وسجل زوار المنصة 📊', 'Platform Visitor Analytics & Daily Logs')}
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {t(
                        'متابعة الزيارات الفريدة اليومية عبر التطبيق والمتصفح (باستثناء جلسة المدير العام)',
                        'Unique daily visits from Android App and Web browser (excluding admin sessions)'
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowDailyAnalyticsModal(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-xs"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t('عرض السجل اليومي بالتاريخ 📅', 'View Daily Log Table 📅')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
                {/* Today */}
                <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                  <span className="text-[11px] text-slate-300 block font-bold mb-1">
                    {t('زوار اليوم', "Today's Visitors")}
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono text-[#E5C887]">
                    {platformAnalytics?.today?.total || 0}
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-1.5 text-[10.5px] font-bold">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      📱 تطبيق: {platformAnalytics?.today?.app || 0}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-500/40">
                      🌐 متصفح: {platformAnalytics?.today?.web || 0}
                    </span>
                  </div>
                </div>

                {/* Last 7 Days */}
                <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                  <span className="text-[11px] text-slate-300 block font-bold mb-1">
                    {t('آخر 7 أيام (أسبوع)', 'Last 7 Days')}
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono text-white">
                    {platformAnalytics?.last7Days?.total || 0}
                  </div>
                  <div className="text-[10px] text-slate-300 mt-1.5">
                    📱 {platformAnalytics?.last7Days?.app || 0} | 🌐 {platformAnalytics?.last7Days?.web || 0}
                  </div>
                </div>

                {/* Last 30 Days */}
                <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                  <span className="text-[11px] text-slate-300 block font-bold mb-1">
                    {t('آخر 30 يوماً (شهر)', 'Last 30 Days')}
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono text-white">
                    {platformAnalytics?.last30Days?.total || 0}
                  </div>
                  <div className="text-[10px] text-slate-300 mt-1.5">
                    📱 {platformAnalytics?.last30Days?.app || 0} | 🌐 {platformAnalytics?.last30Days?.web || 0}
                  </div>
                </div>

                {/* All-Time Total */}
                <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                  <span className="text-[11px] text-slate-300 block font-bold mb-1">
                    {t('الإجمالي الكلي منذ الافتتاح', 'All-Time Total Visits')}
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono text-[#E5C887]">
                    {platformAnalytics?.allTime?.total || 0}
                  </div>
                  <div className="text-[10px] text-slate-300 mt-1.5">
                    📱 {platformAnalytics?.allTime?.app || 0} | 🌐 {platformAnalytics?.allTime?.web || 0}
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Records Modal */}
            {showDailyAnalyticsModal && (
              <div
                className="fixed inset-0 flex items-center justify-center z-50 bg-[#0A1926]/75 backdrop-blur-xs p-4"
                onClick={() => setShowDailyAnalyticsModal(false)}
                dir={dir}
              >
                <div
                  className="w-full max-w-2xl max-h-[85vh] rounded-3xl bg-white text-[#0F2438] border-2 border-[#C6A052]/50 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95"
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-modal="true"
                  aria-label={t('سجل زوار المنصة اليومي', 'Platform Daily Visitor Log')}
                >
                  <div className="p-5 bg-[#0F2438] text-white flex items-center justify-between border-b border-[#C6A052]/30">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#E5C887] flex items-center justify-center">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-white">
                          {t('سجل زوار المنصة اليومي بالتاريخ 📅', 'Daily Platform Visitor Log Table')}
                        </h3>
                        <p className="text-[11px] text-slate-300">
                          {t('أحدث 30 سجلاً يومياً للزيارات الفريدة للمنصة', 'Latest 30 daily unique visit records')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDailyAnalyticsModal(false)}
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition cursor-pointer"
                      aria-label={t('إغلاق', 'Close')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 overflow-y-auto space-y-3">
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-[#FAF8F2] border border-[#C6A052]/30 rounded-2xl p-3.5 text-xs text-center font-black text-[#0F2438]">
                      <div>{t('التاريخ', 'Date')}</div>
                      <div>{t('الإجمالي', 'Total Visits')}</div>
                      <div>{t('التطبيق 📱', 'App 📱')}</div>
                      <div className="hidden sm:block">{t('المتصفح 🌐', 'Web 🌐')}</div>
                    </div>

                    <div className="space-y-2">
                      {platformAnalytics?.dailyRecords && platformAnalytics.dailyRecords.length > 0 ? (
                        platformAnalytics.dailyRecords.map((record, i) => (
                          <div
                            key={i}
                            className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-white border border-slate-200 rounded-xl p-3 text-xs text-center font-bold text-[#0F2438] items-center shadow-xs hover:border-[#C6A052] transition"
                          >
                            <div className="font-mono font-black text-[#0284C7]">{record.date}</div>
                            <div className="font-mono text-base font-black text-[#0F2438]">{record.total}</div>
                            <div className="font-mono text-emerald-700 bg-emerald-50 py-1 rounded-lg">
                              {record.app}
                            </div>
                            <div className="hidden sm:block font-mono text-sky-700 bg-sky-50 py-1 rounded-lg">
                              {record.web}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-12 text-center text-slate-400 text-xs font-bold">
                          {t('لا توجد سجلات زيارات يومية بعد', 'No daily visitor records yet')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowDailyAnalyticsModal(false)}
                      className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0F2438] text-[#E5C887] text-xs font-black cursor-pointer hover:bg-[#163B65] transition"
                    >
                      {t('إغلاق السجل', 'Close Log')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Compact Real-Time KPI Summary Strip (SaaS-Grade, Interactive Filters) */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-center tabular-nums">
              <button
                type="button"
                onClick={() => handleKpiFilterClick('all')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'all'
                    ? 'bg-white border-[#0F2438] ring-2 ring-[#0F2438]/20 shadow-md'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 shadow-xs'
                }`}
              >
                <span className="text-[10.5px] sm:text-[11px] text-slate-500 block font-medium">
                  {t('إجمالي الأفراد', 'Total Individuals')}
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[#0F2438]">
                  {individualTravelers.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleKpiFilterClick('online')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'online'
                    ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/25 shadow-md'
                    : 'bg-emerald-50/60 border-emerald-200/80 hover:bg-emerald-100/70 shadow-xs'
                }`}
              >
                <span className="text-[10.5px] sm:text-[11px] text-emerald-900 font-medium flex items-center justify-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t('متصلون الآن', 'Online Now')}</span>
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-emerald-800">
                  {individualsOnlineCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleKpiFilterClick('active')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'active'
                    ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-500/25 shadow-md'
                    : 'bg-sky-50/60 border-sky-200/80 hover:bg-sky-100/70 shadow-xs'
                }`}
              >
                <span className="text-[10.5px] sm:text-[11px] text-sky-900 block font-medium">
                  {t('طلبات قيد التنفيذ', 'Active Orders')}
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-sky-900">{activeOrdersCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleKpiFilterClick('with_files')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'with_files'
                    ? 'bg-amber-50 border-amber-600 ring-2 ring-amber-500/25 shadow-md'
                    : 'bg-amber-50/60 border-amber-200/80 hover:bg-amber-100/70 shadow-xs'
                }`}
              >
                <span className="text-[10.5px] sm:text-[11px] text-amber-900 block font-medium">
                  {t('ملفات وإيصالات', 'With Files')}
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-amber-900">{withFilesCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleKpiFilterClick('completed')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'completed'
                    ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/25 shadow-md'
                    : 'bg-emerald-50/40 border-emerald-200/70 hover:bg-emerald-100/60 shadow-xs'
                }`}
              >
                <span className="text-[10.5px] sm:text-[11px] text-emerald-900 block font-medium">
                  {t('طلبات مكتملة', 'Completed')}
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-emerald-900">{completedCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleKpiFilterClick('expiring_passports')}
                className={`rounded-xl p-2.5 sm:p-3 border text-center transition cursor-pointer ${
                  orderFilter === 'expiring_passports'
                    ? 'bg-red-50 border-red-600 ring-2 ring-red-500/30 shadow-md'
                    : expiringPassportCount > 0
                    ? 'bg-red-50 border-red-300 hover:bg-red-100 shadow-xs'
                    : 'bg-slate-50 border-slate-200/90 hover:bg-slate-100 shadow-xs'
                }`}
              >
                <span
                  className={`text-[10.5px] sm:text-[11px] block font-bold ${
                    expiringPassportCount > 0 || orderFilter === 'expiring_passports' ? 'text-red-800' : 'text-slate-600'
                  }`}
                >
                  {t('جوازات تنتهي قريباً', 'Expiring Passports')}
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold font-mono ${
                    expiringPassportCount > 0 || orderFilter === 'expiring_passports' ? 'text-red-700' : 'text-slate-700'
                  }`}
                >
                  {expiringPassportCount}
                </span>
              </button>
            </div>

            {/* Automatic 7-Day Stale-Documents Alert Banner */}
            {staleDocClientsCount > 0 && (
              <div className="bg-gradient-to-l from-rose-50 via-amber-50/70 to-white border-2 border-rose-300 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <BellRing className="w-5 h-5 animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black text-rose-950">
                      {t(
                        `تنبيه تلقائي: ${staleDocClientsCount} عميل لم يقموا بتحديث مستنداتهم لأكثر من 7 أيام`,
                        `Automatic Alert: ${staleDocClientsCount} client(s) have not updated documents for over 7 days`
                      )}
                    </p>
                    <p className="text-[11px] font-medium text-rose-800 mt-0.5">
                      {t(
                        'يتم تمييزهم تلقائياً في القائمة مع زر "إرسال تذكير واتساب" بجانب اسم كل عميل لسرعة المتابعة.',
                        'Highlighted automatically in the list with a WhatsApp Reminder button next to every client name.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleKpiFilterClick(orderFilter === 'stale_docs' ? 'all' : 'stale_docs')
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer shrink-0 shadow-xs ${
                    orderFilter === 'stale_docs'
                      ? 'bg-[#0F2438] text-[#E5C887]'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {orderFilter === 'stale_docs'
                    ? t('عرض جميع العملاء', 'Show All Clients')
                    : t(
                        `تصفية المتأخرين (${staleDocClientsCount})`,
                        `Filter Stale Docs (${staleDocClientsCount})`
                      )}
                </button>
              </div>
            )}

            {/* Automatic 6-Month Passport Expiry Browser Notification Banner */}
            {expiringPassportCount > 0 && (
              <div className="bg-gradient-to-l from-red-50 via-amber-50/50 to-white border-2 border-red-300 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black text-red-950">
                      {t(
                        `تنبيه الجوازات: ${expiringPassportCount} عميل تقترب صلاحية جوازاتهم من الانتهاء خلال 6 أشهر أو منتهية`,
                        `Passport Alert: ${expiringPassportCount} client passport(s) expiring within 6 months or expired`
                      )}
                    </p>
                    <p className="text-[11px] font-medium text-red-800 mt-0.5">
                      {t(
                        'يتم إرسال تنبيه تلقائي عبر إشعارات المتصفح برابط مباشر لفتح ملف الجواز وتحديث بياناته فوراً.',
                        'Browser notifications include a direct link to open the passport section and update details immediately.'
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const perm = getBrowserNotificationPermission();
                      if (perm !== 'granted') {
                        const res = await requestAndGetFcmToken(siteDraft.fcmVapidKey);
                        setBellPermission(res.permission);
                        if (!res.ok) return;
                      }
                      const firstUrgent = individualTravelers
                        .filter((tr) => tr.passportExpiryDate)
                        .map((tr) => ({ tr, ev: evaluatePassportValidity(tr.passportExpiryDate) }))
                        .filter((x) => x.ev.isUnderSixMonths && x.ev.isValidFormat)
                        .sort((a, b) => (a.ev.remainingDays ?? 999) - (b.ev.remainingDays ?? 999))[0];
                      if (firstUrgent) {
                        const name =
                          getTravelerDisplayNames(firstUrgent.tr).fullDisplayName ||
                          firstUrgent.tr.phone;
                        await sendPassportExpiryBrowserNotification({
                          role: 'admin',
                          phone: firstUrgent.tr.phone,
                          clientName: name,
                          expiryDate: firstUrgent.ev.expiryDate,
                          remainingDays: firstUrgent.ev.remainingDays,
                          lang,
                          force: true,
                        });
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-100 border border-red-300 text-red-900 text-xs font-black transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Bell className="w-3.5 h-3.5 text-red-600" />
                    <span>
                      {bellPermission === 'granted'
                        ? t('إرسال تنبيه متصفح الآن', 'Send Browser Alert Now')
                        : t('تفعيل إشعارات المتصفح', 'Enable Browser Alerts')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleKpiFilterClick(
                        orderFilter === 'expiring_passports' ? 'all' : 'expiring_passports'
                      )
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer shadow-xs ${
                      orderFilter === 'expiring_passports'
                        ? 'bg-[#0F2438] text-[#E5C887]'
                        : 'bg-red-600 hover:bg-red-700 text-white'
                    }`}
                  >
                    {orderFilter === 'expiring_passports'
                      ? t('عرض الكل', 'Show All')
                      : t(`عرض الجوازات (${expiringPassportCount})`, `View Expiring (${expiringPassportCount})`)}
                  </button>
                </div>
              </div>
            )}

            {/* Search, Advanced Multi-Criteria Filters & Interactive Filter Pills */}
            <div ref={individualsListRef} className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3 shadow-xs scroll-mt-4">
              {(orderFilter !== 'all' || activeAdvancedFiltersCount > 0 || searchQuery.trim() !== '') && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F2] border border-[#C6A052]/60 text-xs">
                  <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                    <span>
                      {t(
                        `تصفية نشطة — عدد النتائج المطابقة: ${orderedRequests.length}`,
                        `Active filter — Showing ${orderedRequests.length} matching result(s)`
                      )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleResetAllClientFilters}
                    className="px-2.5 py-1 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black cursor-pointer transition"
                  >
                    {t('إعادة ضبط جميع الفلاتر', 'Reset All Filters')}
                  </button>
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(
                    'ابحث بالاسم أو المدينة أو نوع التأشيرة أو رقم الطلب (MSK-...) أو الواتساب أو الجواز...',
                    'Search by name, city, visa type, Order Code (MSK-...), WhatsApp, or passport...'
                  )}
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              {/* Advanced Multi-Criteria Filter Bar (City, Registration Date, Visa Type) */}
              <div className="bg-slate-50/90 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] font-black text-[#0F2438] inline-flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#C6A052]" />
                    <span>
                      {t(
                        'شريط الفلترة المتقدم (يدمج تلقائياً مع الفلاتر التفاعلية)',
                        'Advanced Multi-Criteria Filter Bar (Combined with Interactive Filters)'
                      )}
                    </span>
                    {activeAdvancedFiltersCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#0F2438] text-[#E5C887] text-[10px] font-black tabular-nums">
                        {activeAdvancedFiltersCount}
                      </span>
                    )}
                  </span>

                  {activeAdvancedFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCityFilter('');
                        setRegDatePreset('all');
                        setRegDateFrom('');
                        setRegDateTo('');
                        setVisaTypeFilter('');
                      }}
                      className="text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                    >
                      {t('مسح المعايير المتقدمة', 'Clear Advanced Criteria')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {/* City Filter */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0284C7]" />
                      <span>{t('المدينة / المحافظة', 'City / Governorate')}</span>
                    </label>
                    <select
                      value={cityFilter}
                      onChange={(e) => setCityFilter(e.target.value)}
                      aria-label={t('تصفية حسب المدينة', 'Filter by City')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    >
                      <option value="">{t('جميع المدن', 'All Cities')}</option>
                      {advancedFilterOptions.cityOptions.map((cOpt) => (
                        <option key={cOpt} value={cOpt}>
                          {cOpt}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Registration Date Filter */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#9E7B33]" />
                      <span>{t('تاريخ التسجيل', 'Registration Date')}</span>
                    </label>
                    <select
                      value={regDatePreset}
                      onChange={(e) => setRegDatePreset(e.target.value as RegistrationDatePreset)}
                      aria-label={t('تصفية حسب تاريخ التسجيل', 'Filter by Registration Date')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    >
                      <option value="all">{t('جميع تواريخ التسجيل', 'All Dates')}</option>
                      <option value="today">{t('مسجل اليوم', 'Registered Today')}</option>
                      <option value="last_7_days">{t('آخر 7 أيام', 'Last 7 Days')}</option>
                      <option value="last_30_days">{t('آخر 30 يوماً', 'Last 30 Days')}</option>
                      <option value="older_than_30_days">{t('أقدم من 30 يوماً', 'Older than 30 Days')}</option>
                      <option value="custom">{t('نطاق تاريخ مخصص...', 'Custom Date Range...')}</option>
                    </select>
                  </div>

                  {/* Visa Type Filter */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                      <FileText className="w-3 h-3 text-emerald-700" />
                      <span>{t('نوع التأشيرة / الخدمة', 'Visa / Service Type')}</span>
                    </label>
                    <select
                      value={visaTypeFilter}
                      onChange={(e) => setVisaTypeFilter(e.target.value)}
                      aria-label={t('تصفية حسب نوع التأشيرة', 'Filter by Visa Type')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    >
                      <option value="">{t('جميع أنواع التأشيرات', 'All Visa Types')}</option>
                      {advancedFilterOptions.visaTypeOptions.map((vOpt) => (
                        <option key={vOpt} value={vOpt}>
                          {vOpt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {regDatePreset === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                        {t('من تاريخ', 'From Date')}
                      </label>
                      <input
                        type="date"
                        value={regDateFrom}
                        onChange={(e) => setRegDateFrom(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                        {t('إلى تاريخ', 'To Date')}
                      </label>
                      <input
                        type="date"
                        value={regDateTo}
                        onChange={(e) => setRegDateTo(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'all',
                      label: t(`الكل (${individualTravelers.length})`, `All (${individualTravelers.length})`),
                    },
                    {
                      id: 'eng_highly_likely',
                      label: t(
                        `🔥 محتمل جداً (${highlyLikelyClientsCount})`,
                        `🔥 Highly Likely (${highlyLikelyClientsCount})`
                      ),
                    },
                    {
                      id: 'eng_dormant',
                      label: t(
                        `💤 خامل (${dormantClientsCount})`,
                        `💤 Dormant (${dormantClientsCount})`
                      ),
                    },
                    {
                      id: 'stale_docs',
                      label: t(
                        `⏰ مستندات متوقفة +7 أيام (${staleDocClientsCount})`,
                        `⏰ Stale Docs +7d (${staleDocClientsCount})`
                      ),
                    },
                    {
                      id: 'tier_vip',
                      label: t(`👑 VIP (${vipClientsCount})`, `👑 VIP (${vipClientsCount})`),
                    },
                    {
                      id: 'tier_new',
                      label: t(`🆕 جديد (${newTierClientsCount})`, `🆕 New (${newTierClientsCount})`),
                    },
                    {
                      id: 'tier_delayed',
                      label: t(`⏳ متأخر (${delayedClientsCount})`, `⏳ Delayed (${delayedClientsCount})`),
                    },
                    {
                      id: 'verified',
                      label: t(`موثق (${verifiedClientsCount})`, `Verified (${verifiedClientsCount})`),
                    },
                    {
                      id: 'unverified',
                      label: t(`غير موثق (${unverifiedClientsCount})`, `Unverified (${unverifiedClientsCount})`),
                    },
                    {
                      id: 'active',
                      label: t(`طلبات نشطة (${activeOrdersCount})`, `Active Orders (${activeOrdersCount})`),
                    },
                    {
                      id: 'no_orders',
                      label: t(`بدون طلبات (${noOrdersClientsCount})`, `No Orders (${noOrdersClientsCount})`),
                    },
                    {
                      id: 'b2c',
                      label: t(`🕋 B2C (${b2cIndividualCount})`, `🕋 B2C (${b2cIndividualCount})`),
                    },
                    {
                      id: 'online',
                      label: t(`متصلون الآن (${individualsOnlineCount})`, `Online (${individualsOnlineCount})`),
                    },
                    {
                      id: 'with_files',
                      label: t(`بها مرفقات (${withFilesCount})`, `With Files (${withFilesCount})`),
                    },
                    {
                      id: 'completed',
                      label: t(`مكتملة (${completedCount})`, `Completed (${completedCount})`),
                    },
                    {
                      id: 'expiring_passports',
                      label: t(
                        `جوازات تنتهي قريباً (${expiringPassportCount})`,
                        `Expiring Soon Passports (${expiringPassportCount})`
                      ),
                    },
                  ] as { id: OrderFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11.5px] font-black transition cursor-pointer tabular-nums flex items-center gap-1 ${
                      orderFilter === f.id
                        ? f.id === 'expiring_passports' || f.id === 'tier_delayed'
                          ? 'bg-red-700 text-white'
                          : f.id === 'eng_highly_likely'
                          ? 'bg-emerald-700 text-white'
                          : f.id === 'eng_dormant'
                          ? 'bg-slate-700 text-white'
                          : f.id === 'stale_docs'
                          ? 'bg-rose-600 text-white'
                          : f.id === 'tier_vip'
                          ? 'bg-gradient-to-l from-[#C6A052] to-[#9E7B33] text-[#0A1926]'
                          : f.id === 'tier_new'
                          ? 'bg-sky-600 text-white'
                          : 'bg-[#0F2438] text-[#E5C887]'
                        : f.id === 'eng_highly_likely' && highlyLikelyClientsCount > 0
                        ? 'bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                        : f.id === 'eng_dormant' && dormantClientsCount > 0
                        ? 'bg-slate-100 border border-slate-300 text-slate-800 hover:bg-slate-200'
                        : f.id === 'stale_docs' && staleDocClientsCount > 0
                        ? 'bg-rose-50 border border-rose-300 text-rose-900 hover:bg-rose-100'
                        : f.id === 'tier_vip' && vipClientsCount > 0
                        ? 'bg-[#FAF0D7] border border-[#C6A052] text-[#7A5611] hover:bg-[#F5E1AC]'
                        : f.id === 'tier_new' && newTierClientsCount > 0
                        ? 'bg-sky-50 border border-sky-300 text-sky-900 hover:bg-sky-100'
                        : f.id === 'tier_delayed' && delayedClientsCount > 0
                        ? 'bg-red-50 border border-red-300 text-red-800 hover:bg-red-100'
                        : f.id === 'expiring_passports' && expiringPassportCount > 0
                        ? 'bg-red-50 border border-red-200 text-red-800 hover:bg-red-100'
                        : f.id === 'b2c' && b2cIndividualCount > 0
                        ? 'bg-[#FAF8F2] border border-[#C6A052]/50 text-[#0F2438] hover:bg-[#F3ECE0]'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.id === 'expiring_passports' && (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Client Order Cards (Sorted Online First, then Latest Last Seen) */}
            {orderedRequests.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500">
                {t('لا توجد طلبات أو ملفات عملاء تطابق البحث حالياً.', 'No client requests match your filter.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {orderedRequests.map((client) => {
                  const docsCount = client.documents?.length || 0;
                  const receiptsCount = (client.documents || []).filter((d) => d.docType === 'receipt').length;
                  const clientDisplayName = getTravelerDisplayNames(client).fullDisplayName;
                  const isOnline = isUserCurrentlyOnline(client);
                  const unreadChat = chatThreads[client.phone]?.unreadAdminCount || 0;
                  const clientPassportEval = evaluatePassportValidity(client.passportExpiryDate);
                  const clientHasActiveOrder = hasClientActiveOrder(client);
                  const clientIsCompleted = isClientOrderCompleted(client);
                  const clientStageIdx = getOrderStatusStageIndex(client.orderStatus);
                  const isExpanded = Boolean(expandedClientPhones[client.phone]);
                  const waCopyKey = `card-wa-${client.phone}`;
                  const formattedPhone = formatPhoneForDisplay(client.phone);
                  const tierCfg = getClientTierConfig(client.clientTier, lang);
                  const docStaleness = evaluateClientDocumentStaleness(client);
                  const eng =
                    engagementByPhone[client.phone] ||
                    analyzeClientEngagement({ profile: client, lang });
                  return (
                    <div
                      key={client.phone}
                      className={`bg-white border rounded-2xl p-4 space-y-3 shadow-xs hover:shadow-md transition flex flex-col justify-between ${
                        isOnline
                          ? 'border-emerald-300 ring-1 ring-emerald-200/70'
                          : docStaleness.isStale
                          ? 'border-rose-300 ring-1 ring-rose-200/70 bg-gradient-to-l from-rose-50/35 via-white to-white hover:border-rose-400'
                          : `${tierCfg.cardAccentClass} hover:border-[#C6A052]/80`
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div
                              onClick={() => setSelectedClientPhone(client.phone)}
                              className="relative shrink-0 cursor-pointer"
                              title={tierCfg.label}
                            >
                              {client.avatarUrl ? (
                                <img
                                  src={getDisplayableDriveImageUrl(client.avatarUrl)}
                                  alt={clientDisplayName}
                                  loading="lazy"
                                  decoding="async"
                                  className={`w-11 h-11 rounded-full object-cover bg-slate-100 ${tierCfg.avatarRingClass}`}
                                />
                              ) : (
                                <div
                                  className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-black ${tierCfg.avatarFallbackClass}`}
                                >
                                  {clientDisplayName.slice(0, 1) || 'م'}
                                </div>
                              )}
                              {tierCfg.isClassified && (
                                <span
                                  className={`absolute -top-1 -start-1 w-4.5 h-4.5 rounded-full border flex items-center justify-center shadow-xs ${tierCfg.cornerBadgeClass}`}
                                >
                                  {tierCfg.tier === 'vip' ? (
                                    <Crown className="w-2.5 h-2.5" />
                                  ) : tierCfg.tier === 'new' ? (
                                    <Sparkles className="w-2.5 h-2.5" />
                                  ) : (
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                  )}
                                </span>
                              )}
                              <span
                                className={`absolute -bottom-0.5 -end-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                  isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                }`}
                              />
                            </div>

                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedClientPhone(client.phone)}
                                  className="text-sm sm:text-base font-black text-[#0F2438] hover:text-[#0284C7] transition cursor-pointer text-start"
                                >
                                  {clientDisplayName}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSendDocReminderWhatsApp(client);
                                  }}
                                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition border ${
                                    docStaleness.isStale
                                      ? 'bg-[#25D366] hover:bg-[#128C7E] text-white border-[#128C7E] shadow-xs'
                                      : 'bg-[#25D366]/12 hover:bg-[#25D366]/25 text-[#128C7E] border-[#25D366]/35'
                                  }`}
                                  title={t('إرسال تذكير واتساب لتحديث المستندات', 'Send WhatsApp Document Reminder')}
                                >
                                  <MessageCircle className="w-3 h-3 shrink-0" />
                                  <span>{t('إرسال تذكير واتساب', 'WhatsApp Reminder')}</span>
                                </button>
                                {docStaleness.isStale && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-900 text-[10px] font-black inline-flex items-center gap-1 tabular-nums">
                                    <Clock className="w-3 h-3 shrink-0 text-rose-600" />
                                    <span>
                                      {docStaleness.hasDocuments
                                        ? t(
                                            `لم يحدّث المستندات منذ ${docStaleness.daysSinceUpdate}ي`,
                                            `Docs stale ${docStaleness.daysSinceUpdate}d`
                                          )
                                        : t(
                                            `بدون مستندات منذ ${docStaleness.daysSinceUpdate}ي`,
                                            `No docs ${docStaleness.daysSinceUpdate}d`
                                          )}
                                    </span>
                                  </span>
                                )}
                                {eng && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1 ${eng.badgeClass}`}
                                    title={`${eng.reasonText} (${eng.score}%)`}
                                  >
                                    <span>{eng.emoji}</span>
                                    <span>{eng.label}</span>
                                  </span>
                                )}
                                {tierCfg.isClassified && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1 ${tierCfg.badgeClass}`}
                                  >
                                    {tierCfg.tier === 'vip' ? (
                                      <Crown className="w-3 h-3 shrink-0" />
                                    ) : tierCfg.tier === 'new' ? (
                                      <Sparkles className="w-3 h-3 shrink-0" />
                                    ) : (
                                      <AlertTriangle className="w-3 h-3 shrink-0" />
                                    )}
                                    <span>{tierCfg.shortLabel}</span>
                                  </span>
                                )}
                                <span
                                  className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10.5px] font-black text-[#0F2438] tabular-nums"
                                  dir="ltr"
                                >
                                  {client.orderCode || buildOrderCodeFromPhone(client.phone)}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1 border ${
                                    isOnline
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                    }`}
                                  />
                                  <span>{formatLastSeenRelative(client.lastSeenAt, isOnline, lang)}</span>
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-black flex items-center gap-1 border ${
                                    isClientAccountVerified(client)
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-orange-50 border-orange-300 text-orange-800'
                                  }`}
                                >
                                  <span>
                                    {isClientAccountVerified(client)
                                      ? t('✅ موثق', '✅ Verified')
                                      : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                                  </span>
                                </span>
                                {client.b2cVisa && (() => {
                                  const b2cEval = evaluateB2cExitCountdown(client.b2cVisa);
                                  const isExited = client.b2cVisa.status === 'exited';
                                  return (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                        isExited
                                          ? 'bg-slate-100 border-slate-300 text-slate-600'
                                          : b2cEval?.alertLevel === 'urgent'
                                          ? 'bg-red-50 border-red-300 text-red-800'
                                          : b2cEval?.alertLevel === 'warning'
                                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                                          : 'bg-[#FAF8F2] border-[#C6A052]/60 text-[#0F2438]'
                                      }`}
                                    >
                                      {client.b2cVisa.visaType === 'umrah_b2c'
                                        ? t('🕋 عمرة B2C', '🕋 Umrah B2C')
                                        : t('🌍 B2C حرة', '🌍 Free B2C')}
                                      {!isExited && b2cEval
                                        ? ` · ${b2cEval.remainingDays}${t('ي', 'd')}`
                                        : isExited
                                        ? ` · ${t('خرج', 'Exited')}`
                                        : ''}
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* Quick WhatsApp Contact Bar + Copy */}
                              <div className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5">
                                  <span>{t('واتساب:', 'WhatsApp:')}</span>
                                  <strong className="text-[#0F2438]" dir="ltr">
                                    {formattedPhone}
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleAdminCopyValue(waCopyKey, formattedPhone);
                                    }}
                                    title={t('نسخ الرقم', 'Copy Number')}
                                    className="p-0.5 rounded hover:bg-slate-200 text-slate-600 hover:text-[#0F2438] cursor-pointer transition"
                                  >
                                    {adminCopiedKey === waCopyKey ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </span>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDirectWhatsAppChat(client);
                                  }}
                                  className="px-2 py-0.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 text-[#128C7E] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>{t('واتساب', 'WhatsApp')}</span>
                                </button>

                                {unreadChat > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenClientChat(client.phone);
                                    }}
                                    className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums cursor-pointer"
                                  >
                                    {t(`رسالة (${unreadChat})`, `Chat (${unreadChat})`)}
                                  </button>
                                )}
                              </div>

                              {/* Concise Status Metadata */}
                              <div className="text-[11px] text-slate-500 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span>
                                  {t('الجواز:', 'Passport:')}{' '}
                                  <strong className="text-[#0F2438] uppercase">
                                    {client.passportNumber || t('غير مسجل', 'Not set')}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span>
                                  {t('المرفقات:', 'Files:')}{' '}
                                  <strong className="text-[#0284C7]">{docsCount}</strong>
                                </span>
                                {receiptsCount > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-black">
                                      {t(`إيصال (${receiptsCount})`, `Receipt (${receiptsCount})`)}
                                    </span>
                                  </>
                                )}
                                {(client.familyMembers?.length || 0) > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="px-1.5 py-0.2 rounded-full bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#0F2438] text-[10px] font-black">
                                      {t(`العائلة: ${client.familyMembers?.length}`, `Family: ${client.familyMembers?.length}`)}
                                    </span>
                                  </>
                                )}
                                {clientPassportEval.isUnderSixMonths && (
                                  <>
                                    <span>·</span>
                                    <span className="px-1.5 py-0.2 rounded-full bg-red-50 border border-red-300 text-red-800 text-[10px] font-black inline-flex items-center gap-1">
                                      <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                                      <span>
                                        {clientPassportEval.isExpired
                                          ? t('جواز منتهي', 'Passport Expired')
                                          : t(`صلاحية ${clientPassportEval.remainingDays}ي`, `${clientPassportEval.remainingDays}d left`)}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedClientPhone(client.phone);
                                        focusAdminPassportEditor();
                                      }}
                                      className="px-1.5 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-black cursor-pointer transition"
                                      title={t('رابط مباشر لتحديث بيانات الجواز في ملف العميل', 'Direct link to update passport data')}
                                    >
                                      {t('تحديث الجواز 🔗', 'Update Passport 🔗')}
                                    </button>
                                  </>
                                )}
                              </div>

                              {/* Automated Data Analysis Bar (Last Interaction & Reply Speed) */}
                              <div
                                className={`mt-1 px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums ${eng.panelClass}`}
                              >
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <span className={`w-1.5 h-1.5 rounded-full ${eng.dotClass}`} />
                                    <span>{eng.emoji}</span>
                                    <strong className="font-black">{eng.label}</strong>
                                  </span>
                                  <span className="opacity-50">|</span>
                                  <span>
                                    {t('آخر تفاعل:', 'Last active:')} <strong>{eng.lastInteractionLabel}</strong>
                                  </span>
                                  <span className="opacity-50">|</span>
                                  <span>
                                    {t('سرعة الاستجابة:', 'Reply speed:')} <strong>{eng.responseSpeedLabel}</strong>
                                  </span>
                                </div>
                                <span className="px-1.5 py-0.2 rounded-md bg-white/80 border border-current/15 text-[10px] font-black">
                                  {t(`مؤشر التفاعل ${eng.score}%`, `Score ${eng.score}%`)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                                !clientHasActiveOrder
                                  ? 'bg-slate-50 border-slate-200 text-slate-500'
                                  : clientIsCompleted
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-[#FAF8F2] border-[#E5C887] text-[#0F2438]'
                              }`}
                            >
                              {clientIsCompleted && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                              <span>
                                {clientHasActiveOrder
                                  ? translateOrderStatus(client.orderStatus, lang)
                                  : t('بدون طلبات نشطة', 'No Active Orders')}
                              </span>
                            </span>

                            {clientHasActiveOrder && clientStageIdx >= 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleNotifyClientStageWhatsApp(client);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition shadow-xs"
                              >
                                <span>{t('📲 إبلاغ العميل واتساب', '📲 Notify via WhatsApp')}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* 1-Click Direct Quick Actions Bar + Expand Toggle */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canActivateOtp && (
                            isClientAccountVerified(client) ? (
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={() => void handleAdminRevertUnverified(client)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-[11px] font-black transition cursor-pointer"
                                title={t('تحويل إلى غير موثق', 'Revert to Unverified')}
                              >
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التحديث...', 'Updating...')
                                  : t('↩️ إلغاء التوثيق', '↩️ Unverify')}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={() => void handleAdminInstantActivate(client)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-black transition cursor-pointer shadow-xs"
                                title={t('توثيق وتفعيل الحساب فوراً', 'Verify & Activate Instantly')}
                              >
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التوثيق...', 'Verifying...')
                                  : t('✅ توثيق الآن', '✅ Verify Now')}
                              </button>
                            )
                          )}

                          {!clientHasActiveOrder ? (
                            <button
                              type="button"
                              onClick={() => handleManualOpenOrder(client)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{t('فتح طلب', 'Open Order')}</span>
                            </button>
                          ) : (
                            <select
                              value={normalizeOrderStatusValue(client.orderStatus)}
                              onChange={(e) =>
                                handleOneClickOrderStageUpdate(
                                  client,
                                  e.target.value as VisaOrderStatus
                                )
                              }
                              aria-label={t('تحديث مرحلة الطلب', 'Update Order Stage')}
                              className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2438] text-[#0F2438] text-[11px] font-bold cursor-pointer max-w-[160px]"
                            >
                              {VISA_ORDER_STATUSES.map((st, idx) => (
                                <option key={st} value={st}>
                                  {idx + 1}. {translateOrderStatus(st, lang)}
                                </option>
                              ))}
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (clientHasActiveOrder && clientStageIdx >= 1) {
                                handleNotifyClientStageWhatsApp(client);
                              } else if (!isClientAccountVerified(client) && canActivateOtp) {
                                void handleSendVerificationWhatsApp(client);
                              } else {
                                handleDirectWhatsAppChat(client);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1 transition cursor-pointer shadow-xs"
                            title={t('إرسال رسالة واتساب جاهزة للعميل', 'Send Ready WhatsApp Message')}
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>{t('واتساب جاهز', 'WhatsApp')}</span>
                          </button>

                          {/* 1-Click Priority Tier Classification Controls */}
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
                            {CLIENT_PRIORITY_TIERS.map((tierOption) => {
                              const optCfg = getClientTierConfig(tierOption, lang);
                              const isSelectedTier = client.clientTier === tierOption;
                              return (
                                <button
                                  key={tierOption}
                                  type="button"
                                  disabled={updatingTierPhone === client.phone}
                                  onClick={() => void handleQuickUpdateClientTier(client, tierOption)}
                                  title={optCfg.label}
                                  className={`px-2 py-1 rounded-md text-[10px] font-black transition cursor-pointer disabled:opacity-50 ${
                                    isSelectedTier
                                      ? tierOption === 'vip'
                                        ? 'bg-[#C6A052] text-[#0A1926] shadow-xs'
                                        : tierOption === 'new'
                                        ? 'bg-sky-600 text-white shadow-xs'
                                        : 'bg-red-600 text-white shadow-xs'
                                      : 'text-slate-600 hover:bg-white'
                                  }`}
                                >
                                  {optCfg.shortLabel}
                                </button>
                              );
                            })}
                          </div>

                          {canDeleteRecords && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPermanentDeleteTarget(client);
                              }}
                              data-testid={`delete-account-collapsed-btn-${client.phone}`}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-black inline-flex items-center gap-1 transition cursor-pointer"
                              title={t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account Permanently')}
                            >
                              <span>{t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account')}</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 ms-auto">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedClientPhones((prev) => ({
                                ...prev,
                                [client.phone]: !prev[client.phone],
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 transition cursor-pointer ${
                              isExpanded
                                ? 'bg-[#0F2438] text-[#E5C887] border-[#0F2438]'
                                : 'bg-slate-50 hover:bg-slate-100 text-[#0F2438] border-slate-200'
                            }`}
                          >
                            <span>{t('المزيد', 'More')}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedClientPhone(client.phone)}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF8F2] hover:bg-[#F3ECE0] border border-[#C6A052]/70 text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-[#9E7B33]" />
                            <span>{t('فتح ملف العميل', 'Open File')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Expanded Controls Section */}
                      {isExpanded && (
                        <div className="space-y-2.5 pt-2.5 border-t border-slate-200/80">
                          {canActivateOtp && !isClientAccountVerified(client) && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="bg-orange-50/85 border border-orange-200 rounded-xl p-2.5 space-y-2"
                            >
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleAdminInstantActivate(client);
                                }}
                                className="w-full px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer transition shadow-xs flex items-center justify-center gap-1.5"
                              >
                                <span>
                                  {togglingVerifyPhone === client.phone
                                    ? t('جاري التوثيق...', 'Verifying...')
                                    : t('✅ توثيق وتفعيل هذا الحساب بيدي', '✅ Verify & Activate This Account')}
                                </span>
                              </button>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleSendVerificationWhatsApp(client);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black cursor-pointer transition shadow-xs"
                                >
                                  {t('📲 إرسال الكود واتساب', '📲 WhatsApp Code')}
                                </button>
                                <button
                                  type="button"
                                  disabled={sendingVerifyNotifPhone === client.phone}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleSendVerificationAppPush(client);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-black cursor-pointer transition shadow-xs"
                                >
                                  {sendingVerifyNotifPhone === client.phone
                                    ? t('جاري الإرسال...', 'Sending...')
                                    : t('🔔 إشعار التطبيق', '🔔 App Push')}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleSendVerificationSms(client);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer transition shadow-xs"
                                >
                                  {t('📱 SMS', '📱 SMS')}
                                </button>
                              </div>

                              {verifyActionFeedback?.phone === client.phone && (
                                <p
                                  className={`text-[11px] font-bold px-1 ${
                                    verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                                  }`}
                                >
                                  {verifyActionFeedback.text}
                                </p>
                              )}
                            </div>
                          )}

                          {canActivateOtp && isClientAccountVerified(client) && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2 space-y-1.5"
                            >
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleAdminRevertUnverified(client);
                                }}
                                className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-[11px] font-black cursor-pointer transition flex items-center justify-center gap-1.5"
                              >
                                <span>
                                  {togglingVerifyPhone === client.phone
                                    ? t('جاري التحديث...', 'Updating...')
                                    : t('↩️ تحويل هذا الحساب إلى غير موثق', '↩️ Revert Account to Unverified')}
                                </span>
                              </button>

                              {verifyActionFeedback?.phone === client.phone && (
                                <p
                                  className={`text-[11px] font-bold px-1 ${
                                    verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                                  }`}
                                >
                                  {verifyActionFeedback.text}
                                </p>
                              )}
                            </div>
                          )}

                          {!clientHasActiveOrder ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <span className="text-[11px] font-bold text-slate-600">
                                {t('لم يبدأ العميل طلباً فعلياً بعد.', 'No active order submitted yet.')}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleManualOpenOrder(client);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition shadow-xs"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{t('+ فتح طلب يدوياً للعميل', '+ Open Order Manually')}</span>
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="bg-slate-50 border border-slate-200/90 rounded-xl p-2 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                <span className="text-[10.5px] font-black text-slate-600">
                                  {t('تحديث حالة الطلب بضغطة واحدة:', '1-Click Stage Update:')}
                                </span>
                                <div className="flex items-center gap-2">
                                  {stageUpdatedPhone === client.phone && (
                                    <span className="text-[10.5px] font-black text-emerald-700">
                                      {t('تم التحديث ✓', 'Updated ✓')}
                                    </span>
                                  )}
                                  {clientStageIdx >= 1 && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleNotifyClientStageWhatsApp(client);
                                      }}
                                      className="px-2 py-0.5 rounded-md bg-[#25D366] hover:bg-[#128C7E] text-white text-[10px] font-black cursor-pointer transition"
                                    >
                                      {t('📲 إبلاغ العميل واتساب', '📲 Notify WhatsApp')}
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {VISA_ORDER_STATUSES.map((st, idx) => {
                                  const activeIdx = getOrderStatusStageIndex(client.orderStatus);
                                  const isCurrent = idx === activeIdx;
                                  const isPast = idx < activeIdx;
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOneClickOrderStageUpdate(client, st);
                                      }}
                                      className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold border transition cursor-pointer text-center leading-tight min-h-[34px] ${
                                        isCurrent
                                          ? 'bg-[#0F2438] text-[#E5C887] border-[#0F2438] shadow-xs'
                                          : isPast
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                          : 'bg-white text-slate-600 border-slate-200 hover:border-[#C6A052] hover:text-[#0F2438]'
                                      }`}
                                    >
                                      <span className="block tabular-nums">
                                        {idx + 1}. {translateOrderStatus(st, lang)}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenClientChat(client.phone);
                              }}
                              className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0284C7] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{t('محادثة فورية', 'Live Chat')}</span>
                              {unreadChat > 0 && (
                                <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums">
                                  {unreadChat}
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedClientPhone(client.phone);
                              }}
                              className="flex-1 px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>{t('فتح ملف العميل والمستندات', 'Open Client Folder')}</span>
                            </button>

                            {canDeleteRecords && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPermanentDeleteTarget(client);
                                }}
                                data-testid={`delete-account-card-btn-${client.phone}`}
                                className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0"
                              >
                                <span>{t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account')}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: B2B PARTNERS (TRAVEL COMPANIES & AGENCIES) DIRECTORY + CREATE  */}
        {/* ===================================================================== */}
        {activeTab === 'b2b_partners' && canManageClients && (
          <div className="space-y-5">
            {/* B2B Header & KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
              <div className="bg-gradient-to-br from-[#FAF8F2] to-white border-2 border-[#C6A052]/60 rounded-2xl p-3.5 shadow-xs">
                <span className="text-[11px] text-[#0F2438] block font-black">
                  {t('إجمالي الشركات الشريكة (B2B)', 'Total B2B Partners')}
                </span>
                <span className="text-xl sm:text-2xl font-black text-[#0F2438]">
                  {b2bPartners.length}
                </span>
              </div>
              <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 shadow-xs">
                <span className="text-[11px] text-emerald-900 block font-bold flex items-center justify-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t('شركات متصلة الآن', 'Partners Online')}</span>
                </span>
                <span className="text-xl sm:text-2xl font-black text-emerald-800">
                  {b2bOnlineCount}
                </span>
              </div>
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3.5 shadow-xs">
                <span className="text-[11px] text-sky-900 block font-bold">
                  {t('طلبات شركات جارية', 'Active Partner Orders')}
                </span>
                <span className="text-xl sm:text-2xl font-black text-sky-900">
                  {b2bPartners.filter((p) => hasClientActiveOrder(p) && !isClientOrderCompleted(p)).length}
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 shadow-xs">
                <span className="text-[11px] text-amber-900 block font-bold">
                  {t('رسائل غير مقروءة', 'Unread B2B Chats')}
                </span>
                <span className="text-xl sm:text-2xl font-black text-amber-900">
                  {b2bPartners.reduce((acc, p) => acc + (chatThreads[p.phone]?.unreadAdminCount || 0), 0)}
                </span>
              </div>
            </div>

            {/* Dedicated Add & Activate B2B Partner Form */}
            <form
              onSubmit={handleCreateB2BPartner}
              className="bg-gradient-to-br from-[#FAF8F2] via-white to-[#FAF8F2] border-2 border-[#C6A052]/70 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                      {t(
                        'إضافة وتفعيل حساب شركة شريكة جديدة (B2B Partner)',
                        'Create & Activate New B2B Partner Account'
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      {t(
                        'تُسجّل الشركة وتُفعّل تلقائياً برقم الهاتف والرمز السري (PIN) للدخول الفوري بدون انتظار OTP',
                        'Partner account is instantly activated so they can log in directly using phone + PIN'
                      )}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#C6A052] text-[#0A1926] text-[10.5px] font-black">
                  {t('تفعيل فوري للشركات', 'Instant B2B Activation')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={b2bCompanyName}
                  onChange={(e) => setB2bCompanyName(e.target.value)}
                  placeholder={t('اسم الشركة / الوكالة السياحية *', 'Company / Agency Name *')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold"
                />
                <input
                  type="text"
                  required
                  value={b2bContactName}
                  onChange={(e) => setB2bContactName(e.target.value)}
                  placeholder={t('اسم مسؤول التواصل *', 'Contact Person Name *')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  dir="ltr"
                  value={b2bPhone}
                  onChange={(e) => setB2bPhone(digitsOnly(e.target.value, 20))}
                  placeholder={t('رقم الواتساب / الهاتف (0-9) *', 'Partner Phone (0-9) *')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  dir="ltr"
                  value={b2bPin}
                  onChange={(e) => setB2bPin(digitsOnly(e.target.value, 6))}
                  placeholder={t('الرمز السري (6 أرقام 0-9)', '6-Digit PIN (Optional)')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums tracking-widest"
                />
                <button
                  type="submit"
                  disabled={isCreatingB2B}
                  className="min-h-[42px] px-4 py-2.5 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {isCreatingB2B ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>{t('إنشاء وتفعيل الشركة', 'Create B2B Account')}</span>
                </button>
              </div>

              {b2bCreateFeedback && (
                <div
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                    b2bCreateFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {b2bCreateFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{b2bCreateFeedback.text}</span>
                </div>
              )}
            </form>

            {/* B2B Search & Online Filter */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 shadow-xs">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={b2bSearchQuery}
                  onChange={(e) => setB2bSearchQuery(e.target.value)}
                  placeholder={t(
                    'ابحث باسم الشركة، مسؤول التواصل، رقم الهاتف أو رقم الملف...',
                    'Search B2B partners by company name, contact person, phone or order code...'
                  )}
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#C6A052]"
                />
              </div>
              <button
                type="button"
                onClick={() => setB2bOnlineOnly((v) => !v)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-black border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  b2bOnlineOnly
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${b2bOnlineOnly ? 'bg-white' : 'bg-emerald-500'}`} />
                <span>{t(`المتصلون الآن فقط (${b2bOnlineCount})`, `Online Only (${b2bOnlineCount})`)}</span>
              </button>
            </div>

            {/* B2B Partners List */}
            {filteredB2BPartners.length === 0 ? (
              <div className="bg-white border border-dashed border-[#C6A052]/60 rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-500">
                {t(
                  'لا توجد شركات شريكة مسجلة تطابق البحث حالياً. يمكنك إضافة شركة جديدة من النموذج أعلاه أو ترقية أي عميل حالي.',
                  'No matching B2B Partners found yet. Create a partner above or upgrade an existing client.'
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredB2BPartners.map((partner) => {
                  const docsCount = partner.documents?.length || 0;
                  const isOnline = isUserCurrentlyOnline(partner);
                  const unreadChat = chatThreads[partner.phone]?.unreadAdminCount || 0;
                  const companyTitle = partner.companyName || getTravelerDisplayNames(partner).fullDisplayName;
                  const partnerTierCfg = getClientTierConfig(partner.clientTier, lang);
                  return (
                    <div
                      key={partner.phone}
                      onClick={() => setSelectedClientPhone(partner.phone)}
                      className={`bg-white border-2 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col justify-between ${
                        isOnline
                          ? 'border-emerald-400 ring-1 ring-emerald-200'
                          : partnerTierCfg.isClassified
                          ? `${partnerTierCfg.cardAccentClass} hover:border-[#C6A052]`
                          : 'border-[#C6A052]/60 hover:border-[#C6A052]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {partner.avatarUrl ? (
                              <img
                                src={getDisplayableDriveImageUrl(partner.avatarUrl)}
                                alt={companyTitle}
                                loading="lazy"
                                className={`w-11 h-11 rounded-full object-cover ${partnerTierCfg.avatarRingClass}`}
                              />
                            ) : (
                              <div
                                className={`w-11 h-11 rounded-full flex items-center justify-center ${partnerTierCfg.avatarFallbackClass}`}
                              >
                                <Building2 className="w-5 h-5" />
                              </div>
                            )}
                            {partnerTierCfg.isClassified && (
                              <span
                                className={`absolute -top-1 -start-1 w-4.5 h-4.5 rounded-full border flex items-center justify-center shadow-xs ${partnerTierCfg.cornerBadgeClass}`}
                              >
                                {partnerTierCfg.tier === 'vip' ? (
                                  <Crown className="w-2.5 h-2.5" />
                                ) : partnerTierCfg.tier === 'new' ? (
                                  <Sparkles className="w-2.5 h-2.5" />
                                ) : (
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                )}
                              </span>
                            )}
                            <span
                              className={`absolute -bottom-0.5 -end-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                              }`}
                            />
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm sm:text-base font-black text-[#0F2438]">
                                {companyTitle}
                              </span>
                              {partnerTierCfg.isClassified && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1 ${partnerTierCfg.badgeClass}`}
                                >
                                  <span>{partnerTierCfg.shortLabel}</span>
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C6A052] text-[#0A1926] text-[10px] font-black">
                                <Building2 className="w-3 h-3" />
                                <span>{t('شركة شريكة B2B', 'B2B Partner')}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                  isOnline
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                {formatLastSeenRelative(partner.lastSeenAt, isOnline, lang)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-black border ${
                                  isClientAccountVerified(partner)
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-orange-50 border-orange-300 text-orange-800'
                                }`}
                              >
                                {isClientAccountVerified(partner)
                                  ? t('✅ موثق', '✅ Verified')
                                  : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                              </span>
                            </div>

                            <div className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              {partner.contactPersonName && (
                                <span>
                                  {t('المسؤول:', 'Contact:')}{' '}
                                  <strong className="text-[#0F2438]">{partner.contactPersonName}</strong>
                                </span>
                              )}
                              <span>·</span>
                              <span dir="ltr" className="font-bold text-[#0F2438]">
                                {formatPhoneForDisplay(partner.phone)}
                              </span>
                              <span>·</span>
                              <span>
                                {t('الملفات:', 'Files:')} <strong className="text-[#0284C7]">{docsCount}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg bg-[#FAF8F2] border border-[#E5C887] text-[11px] font-black text-[#0F2438]">
                          {translateOrderStatus(partner.orderStatus, lang)}
                        </span>
                      </div>

                      {canActivateOtp && !isClientAccountVerified(partner) && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="bg-orange-50/85 border border-orange-200 rounded-xl p-2.5 space-y-2"
                        >
                          <button
                            type="button"
                            disabled={togglingVerifyPhone === partner.phone}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleAdminInstantActivate(partner);
                            }}
                            className="w-full px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer transition shadow-xs flex items-center justify-center gap-1.5"
                          >
                            <span>
                              {togglingVerifyPhone === partner.phone
                                ? t('جاري التوثيق...', 'Verifying...')
                                : t('✅ توثيق وتفعيل هذا الحساب بيدي', '✅ Verify & Activate This Account')}
                            </span>
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSendVerificationWhatsApp(partner);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black cursor-pointer transition"
                            >
                              {t('📲 إرسال الكود واتساب', '📲 WhatsApp Code')}
                            </button>
                            <button
                              type="button"
                              disabled={sendingVerifyNotifPhone === partner.phone}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSendVerificationAppPush(partner);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-black cursor-pointer transition"
                            >
                              {sendingVerifyNotifPhone === partner.phone
                                ? t('جاري الإرسال...', 'Sending...')
                                : t('🔔 إشعار التطبيق', '🔔 App Push')}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSendVerificationSms(partner);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer transition"
                            >
                              {t('📱 SMS', '📱 SMS')}
                            </button>
                          </div>

                          {verifyActionFeedback?.phone === partner.phone && (
                            <p
                              className={`text-[11px] font-bold px-1 ${
                                verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                              }`}
                            >
                              {verifyActionFeedback.text}
                            </p>
                          )}
                        </div>
                      )}

                      {canActivateOtp && isClientAccountVerified(partner) && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2 space-y-1.5"
                        >
                          <button
                            type="button"
                            disabled={togglingVerifyPhone === partner.phone}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleAdminRevertUnverified(partner);
                            }}
                            className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-[11px] font-black cursor-pointer transition"
                          >
                            {togglingVerifyPhone === partner.phone
                              ? t('جاري التحديث...', 'Updating...')
                              : t('↩️ تحويل هذا الحساب إلى غير موثق', '↩️ Revert Account to Unverified')}
                          </button>

                          {verifyActionFeedback?.phone === partner.phone && (
                            <p
                              className={`text-[11px] font-bold px-1 ${
                                verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                              }`}
                            >
                              {verifyActionFeedback.text}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenClientChat(partner.phone);
                          }}
                          className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0284C7] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{t('المحادثة المباشرة', 'Direct Chat')}</span>
                          {unreadChat > 0 && (
                            <span className="px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums">
                              {unreadChat}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDirectWhatsAppChat(partner);
                          }}
                          className="px-3 py-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#128C7E] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{t('واتساب', 'WhatsApp')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClientPhone(partner.phone);
                          }}
                          className="flex-1 px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>{t('فتح ملف الشركة والمستندات', 'Open Partner Folder')}</span>
                        </button>

                        {canDeleteRecords && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPermanentDeleteTarget(partner);
                            }}
                            data-testid={`delete-account-b2b-btn-${partner.phone}`}
                            className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0"
                          >
                            <span>{t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 1.5: B2C VISAS (UMRAH & FREE B2C STAY TRACKER + EXIT ALERTS)       */}
        {/* ===================================================================== */}
        {activeTab === 'b2c_visas' && canManageClients && (
          <B2cVisasPanel
            travelers={travelers}
            canManageClients={canManageClients}
            onRefreshTravelers={loadTravelers}
            onOpenClientFolder={handleOpenClientFromAnyTab}
            onCopyValue={(key, val) => void handleAdminCopyValue(key, val)}
            copiedKey={adminCopiedKey}
          />
        )}

        {/* ===================================================================== */}
        {/* TAB 3: LIVE REAL-TIME CHAT INBOX (SPLIT-PANE CRM MESSAGING)          */}
        {/* ===================================================================== */}
        {activeTab === 'live_chat' && canManageClients && (
          <div className="space-y-3.5">
            {/* Sub-mode switcher: Real Live Conversations vs Isolated Chat Simulation Sandbox */}
            <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setLiveChatViewMode('live')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    liveChatViewMode === 'live'
                      ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438]'
                  }`}
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>{t('المحادثات المباشرة الفعلية', 'Live Client Conversations')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLiveChatViewMode('simulator')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    liveChatViewMode === 'simulator'
                      ? 'bg-[#0F2438] text-[#E5C887] ring-1 ring-[#C6A052] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2438]'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#C6A052]" />
                  <span>{t('محاكي المحادثات (بيئة معزولة)', 'Chat Simulation Sandbox')}</span>
                </button>
              </div>
              <span className="text-[11px] font-bold text-slate-500 px-2">
                {liveChatViewMode === 'simulator'
                  ? t(
                      'وضع اختبار القوالب المعزول — لا يتم إرسال أي رسائل حقيقية للعملاء',
                      'Isolated template sandbox — no real client messages are dispatched'
                    )
                  : t(
                      'محادثات حية ومشفرة مباشرة مع العملاء والشركات',
                      'Real-time live chat threads with clients & partners'
                    )}
              </span>
            </div>

            {liveChatViewMode === 'simulator' ? (
              <ChatSimulationWorkspace
                travelers={travelers}
                adminName={session?.name || 'المدير العام'}
                onExitSimulation={() => setLiveChatViewMode('live')}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Conversations Thread List */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col max-h-[620px]">
              <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={chatSearchQuery}
                    onChange={(e) => setChatSearchQuery(e.target.value)}
                    placeholder={t('بحث في المحادثات...', 'Search chats...')}
                    className="w-full ps-8 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'all', label: t('الكل', 'All') },
                      { id: 'individual', label: t('الأفراد', 'Individuals') },
                      { id: 'b2b_partner', label: t('الشركات B2B', 'B2B') },
                    ] as { id: 'all' | 'individual' | 'b2b_partner'; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setChatInboxFilter(f.id)}
                      className={`flex-1 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition ${
                        chatInboxFilter === f.id
                          ? 'bg-[#0F2438] text-[#E5C887]'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {chatDirectoryClients.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {t('لا توجد محادثات مطابقة.', 'No matching conversations.')}
                  </div>
                ) : (
                  chatDirectoryClients.map((cl) => {
                    const thread = chatThreads[cl.phone];
                    const isOnline = isUserCurrentlyOnline(cl);
                    const isSelected = activeChatClient?.phone === cl.phone;
                    const unread = thread?.unreadAdminCount || 0;
                    const title =
                      cl.accountType === 'b2b_partner' && cl.companyName
                        ? cl.companyName
                        : getTravelerDisplayNames(cl).fullDisplayName;
                    return (
                      <button
                        key={cl.phone}
                        type="button"
                        onClick={() => setActiveChatPhone(cl.phone)}
                        className={`w-full text-start p-3 flex items-center gap-2.5 transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#FAF8F2] border-s-4 border-[#C6A052]'
                            : unread > 0
                            ? 'bg-red-50/40 hover:bg-slate-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="relative shrink-0">
                          {cl.avatarUrl ? (
                            <img
                              src={getDisplayableDriveImageUrl(cl.avatarUrl)}
                              alt={title}
                              className="w-10 h-10 rounded-full object-cover border border-[#C6A052]"
                            />
                          ) : cl.accountType === 'b2b_partner' ? (
                            <div className="w-10 h-10 rounded-full bg-[#0F2438] text-[#E5C887] border border-[#C6A052] flex items-center justify-center">
                              <Building2 className="w-4.5 h-4.5" />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#0F2438] text-[#E5C887] flex items-center justify-center text-xs font-black">
                              {title.slice(0, 1) || 'م'}
                            </div>
                          )}
                          <span
                            className={`absolute -bottom-0.5 -end-0.5 w-3 h-3 rounded-full border-2 border-white ${
                              isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                            }`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-black text-[#0F2438] truncate">
                              {title}
                            </span>
                            {unread > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums shrink-0">
                                {unread}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1">
                            <span
                              className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-black border ${
                                isClientAccountVerified(cl)
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-orange-50 border-orange-300 text-orange-800'
                              }`}
                            >
                              {isClientAccountVerified(cl)
                                ? t('✅ موثق', '✅ Verified')
                                : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 mt-0.5">
                            <span className="text-[11px] text-slate-500 truncate">
                              {(() => {
                                const localClr = getLocalAdminClearedAt(cl.phone);
                                const effectiveClr =
                                  thread?.adminClearedAt && localClr
                                    ? thread.adminClearedAt >= localClr
                                      ? thread.adminClearedAt
                                      : localClr
                                    : thread?.adminClearedAt || localClr;
                                if (
                                  effectiveClr &&
                                  thread?.lastMessageAt &&
                                  thread.lastMessageAt <= effectiveClr
                                ) {
                                  return t('تم مسح السجل من الإدارة', 'Cleared from admin');
                                }
                                return (
                                  thread?.lastMessageText ||
                                  formatLastSeenRelative(cl.lastSeenAt, isOnline, lang)
                                );
                              })()}
                            </span>
                            {cl.accountType === 'b2b_partner' && (
                              <span className="px-1.5 py-0.2 rounded bg-[#C6A052]/25 text-[#0F2438] text-[9px] font-black shrink-0">
                                B2B
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Conversation Stream */}
            <div className="lg:col-span-8 space-y-2.5">
              {activeChatClient ? (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-600 tabular-nums" dir="ltr">
                          +{activeChatClient.phoneNormalized || normalizePhone(activeChatClient.phone)} ·{' '}
                          {activeChatClient.orderCode || buildOrderCodeFromPhone(activeChatClient.phone)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-black border ${
                            isClientAccountVerified(activeChatClient)
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-orange-50 border-orange-300 text-orange-800'
                          }`}
                        >
                          {isClientAccountVerified(activeChatClient)
                            ? t('✅ موثق', '✅ Verified')
                            : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenClientFromAnyTab(activeChatClient.phone)}
                        className="px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>{t('فتح ملف العميل الكامل', 'Open Full Client Folder')}</span>
                      </button>
                    </div>

                    {canActivateOtp && !isClientAccountVerified(activeChatClient) && (
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <button
                          type="button"
                          disabled={togglingVerifyPhone === activeChatClient.phone}
                          onClick={() => void handleAdminInstantActivate(activeChatClient)}
                          className="w-full sm:w-auto px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer transition shadow-xs"
                        >
                          {togglingVerifyPhone === activeChatClient.phone
                            ? t('جاري التوثيق...', 'Verifying...')
                            : t('✅ توثيق وتفعيل هذا الحساب بيدي', '✅ Verify & Activate This Account')}
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleSendVerificationWhatsApp(activeChatClient)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black cursor-pointer transition"
                          >
                            {t('📲 إرسال الكود واتساب', '📲 WhatsApp Code')}
                          </button>
                          <button
                            type="button"
                            disabled={sendingVerifyNotifPhone === activeChatClient.phone}
                            onClick={() => void handleSendVerificationAppPush(activeChatClient)}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-black cursor-pointer transition"
                          >
                            {sendingVerifyNotifPhone === activeChatClient.phone
                              ? t('جاري الإرسال...', 'Sending...')
                              : t('🔔 إشعار التطبيق', '🔔 App Push')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSendVerificationSms(activeChatClient)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer transition"
                          >
                            {t('📱 SMS', '📱 SMS')}
                          </button>
                        </div>
                        {verifyActionFeedback?.phone === activeChatClient.phone && (
                          <p
                            className={`text-[11px] font-bold ${
                              verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {verifyActionFeedback.text}
                          </p>
                        )}
                      </div>
                    )}

                    {canActivateOtp && isClientAccountVerified(activeChatClient) && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <button
                          type="button"
                          disabled={togglingVerifyPhone === activeChatClient.phone}
                          onClick={() => void handleAdminRevertUnverified(activeChatClient)}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-[11px] font-black cursor-pointer transition"
                        >
                          {togglingVerifyPhone === activeChatClient.phone
                            ? t('جاري التحديث...', 'Updating...')
                            : t('↩️ تحويل هذا الحساب إلى غير موثق', '↩️ Revert Account to Unverified')}
                        </button>
                        {verifyActionFeedback?.phone === activeChatClient.phone && (
                          <p
                            className={`text-[11px] font-bold ${
                              verifyActionFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {verifyActionFeedback.text}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <DirectChatPanel
                    phone={activeChatClient.phone}
                    recipientTitle={
                      activeChatClient.accountType === 'b2b_partner' && activeChatClient.companyName
                        ? activeChatClient.companyName
                        : getTravelerDisplayNames(activeChatClient).fullDisplayName
                    }
                    recipientSubtitle={
                      activeChatClient.accountType === 'b2b_partner' &&
                      activeChatClient.contactPersonName
                        ? `${t('مسؤول التواصل:', 'Contact:')} ${activeChatClient.contactPersonName}`
                        : formatPhoneForDisplay(activeChatClient.phone)
                    }
                    avatarUrl={activeChatClient.avatarUrl}
                    accountType={activeChatClient.accountType || 'individual'}
                    recipientVerified={isClientAccountVerified(activeChatClient)}
                    isOnline={isUserCurrentlyOnline(activeChatClient)}
                    lastSeenAt={activeChatClient.lastSeenAt}
                    senderRole="admin"
                    senderName={session?.name || 'المدير العام'}
                    clientName={getTravelerDisplayNames(activeChatClient).fullDisplayName}
                    companyName={activeChatClient.companyName}
                    orderCode={
                      activeChatClient.orderCode || buildOrderCodeFromPhone(activeChatClient.phone)
                    }
                    onInspectImage={(url, title) =>
                      setPreviewDocImage({ label: title, dataUrl: url })
                    }
                    onOpenChatSimulation={() => setLiveChatViewMode('simulator')}
                  />
                </>
              ) : (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center text-sm text-slate-500">
                  {t('اختر عميلاً أو شركة شريكة لبدء المحادثة المباشرة.', 'Select a client or B2B partner to start chatting.')}
                </div>
              )}
            </div>
          </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* UNIFIED CLIENT CONTROL MODAL (CENTERED MODAL WITH 5 INTERNAL TABS)   */}
        {/* ===================================================================== */}
        {canManageClients && selectedClient && (
          <div
            className="fixed inset-0 flex items-center justify-center z-50 bg-[#0A1926]/75 backdrop-blur-xs p-2 sm:p-4"
            onClick={() => setSelectedClientPhone(null)}
            dir={dir}
          >
            <div
              className="bg-white border-2 border-[#C6A052]/75 rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={getTravelerDisplayNames(selectedClient).fullDisplayName}
            >
              {/* Modal Top Header */}
              <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#C6A052]/40 shrink-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {(() => {
                      const modalTierCfg = getClientTierConfig(selectedClient.clientTier, lang);
                      return (
                        <div className="relative shrink-0">
                          {selectedClient.avatarUrl ? (
                            <img
                              src={getDisplayableDriveImageUrl(selectedClient.avatarUrl)}
                              alt={getTravelerDisplayNames(selectedClient).fullDisplayName}
                              loading="lazy"
                              decoding="async"
                              className={`w-11 h-11 rounded-full object-cover bg-slate-100 ${modalTierCfg.avatarRingClass}`}
                            />
                          ) : selectedClient.accountType === 'b2b_partner' ? (
                            <div className={`w-11 h-11 rounded-full flex items-center justify-center ${modalTierCfg.modalAvatarClass}`}>
                              <Building2 className="w-5 h-5" />
                            </div>
                          ) : (
                            <div className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-black ${modalTierCfg.modalAvatarClass}`}>
                              {getTravelerDisplayNames(selectedClient).fullDisplayName.slice(0, 1) || 'م'}
                            </div>
                          )}
                          {modalTierCfg.isClassified && (
                            <span
                              className={`absolute -top-1 -start-1 w-4.5 h-4.5 rounded-full border flex items-center justify-center shadow-xs ${modalTierCfg.cornerBadgeClass}`}
                            >
                              {modalTierCfg.tier === 'vip' ? (
                                <Crown className="w-2.5 h-2.5" />
                              ) : modalTierCfg.tier === 'new' ? (
                                <Sparkles className="w-2.5 h-2.5" />
                              ) : (
                                <AlertTriangle className="w-2.5 h-2.5" />
                              )}
                            </span>
                          )}
                          <span
                            className={`absolute -bottom-0.5 -end-0.5 w-3 h-3 rounded-full border-2 border-[#0F2438] ${
                              isUserCurrentlyOnline(selectedClient)
                                ? 'bg-emerald-400 animate-pulse'
                                : 'bg-slate-400'
                            }`}
                          />
                        </div>
                      );
                    })()}

                    <div className="min-w-0 leading-tight">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm sm:text-base font-black text-white truncate">
                          {selectedClient.accountType === 'b2b_partner' && selectedClient.companyName
                            ? selectedClient.companyName
                            : getTravelerDisplayNames(selectedClient).fullDisplayName}
                        </h3>
                        {selectedClient.clientTier && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1 ${getClientTierConfig(selectedClient.clientTier, lang).badgeClass}`}
                          >
                            <span>{getClientTierConfig(selectedClient.clientTier, lang).label}</span>
                          </span>
                        )}
                        {selectedClient.accountType === 'b2b_partner' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C6A052] text-[#0A1926] text-[10px] font-black">
                            <Building2 className="w-3 h-3" />
                            <span>B2B</span>
                          </span>
                        )}
                        <span
                          className="px-2 py-0.5 rounded-md bg-white/10 border border-[#C6A052]/50 text-[10.5px] font-black text-[#E5C887] tabular-nums"
                          dir="ltr"
                        >
                          {selectedClient.orderCode || buildOrderCodeFromPhone(selectedClient.phone)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                            isClientAccountVerified(selectedClient)
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : 'bg-orange-500/20 border-orange-400/50 text-orange-200'
                          }`}
                        >
                          {isClientAccountVerified(selectedClient)
                            ? t('✅ موثق', '✅ Verified')
                            : t('⚠️ غير موثق', '⚠️ Unverified')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300 mt-1">
                        <span className="tabular-nums" dir="ltr">
                          +{selectedClient.phoneNormalized || normalizePhone(selectedClient.phone)}
                        </span>
                        <span>·</span>
                        <span>
                          {formatLastSeenRelative(
                            selectedClient.lastSeenAt,
                            isUserCurrentlyOnline(selectedClient),
                            lang
                          )}
                        </span>
                        {selectedClient.accountType === 'b2b_partner' &&
                          selectedClient.contactPersonName && (
                            <>
                              <span>·</span>
                              <span>{selectedClient.contactPersonName}</span>
                            </>
                          )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canActivateOtp && isClientAccountVerified(selectedClient) && (
                      <button
                        type="button"
                        disabled={togglingVerifyPhone === selectedClient.phone}
                        onClick={() => void handleAdminRevertUnverified(selectedClient)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer disabled:opacity-60 bg-amber-500/20 border-amber-400/60 text-amber-100 hover:bg-amber-500/30"
                      >
                        {togglingVerifyPhone === selectedClient.phone
                          ? t('جاري التحديث...', 'Updating...')
                          : t('↩️ إلغاء التوثيق', '↩️ Unverify')}
                      </button>
                    )}

                    {canActivateOtp && !isClientAccountVerified(selectedClient) && (
                      <>
                        <button
                          type="button"
                          disabled={togglingVerifyPhone === selectedClient.phone}
                          onClick={() => void handleAdminInstantActivate(selectedClient)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500 disabled:opacity-60"
                        >
                          {togglingVerifyPhone === selectedClient.phone
                            ? t('جاري التوثيق...', 'Verifying...')
                            : t('✅ توثيق وتفعيل بيدي', '✅ Verify Now')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSendVerificationWhatsApp(selectedClient)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-[#25D366] hover:bg-[#128C7E] text-white transition cursor-pointer"
                        >
                          {t('📲 كود واتساب', '📲 WA Code')}
                        </button>
                        <button
                          type="button"
                          disabled={sendingVerifyNotifPhone === selectedClient.phone}
                          onClick={() => void handleSendVerificationAppPush(selectedClient)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition cursor-pointer"
                        >
                          {sendingVerifyNotifPhone === selectedClient.phone
                            ? t('إرسال...', 'Sending...')
                            : t('🔔 إشعار التطبيق', '🔔 Push')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSendVerificationSms(selectedClient)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-sky-600 hover:bg-sky-500 text-white transition cursor-pointer"
                        >
                          SMS
                        </button>
                      </>
                    )}

                    {selectedClient.accountType !== 'b2b_partner' && (
                      <button
                        type="button"
                        onClick={() => {
                          setClientModalTab('basic_passport');
                          setShowUpgradeB2B((v) => !v);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-[#C6A052]/50 text-[#E5C887] text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{t('ترقية B2B', 'To B2B')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenClientChat(selectedClient.phone)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('محادثة', 'Chat')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDirectWhatsAppChat(selectedClient)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('واتساب', 'WhatsApp')}</span>
                    </button>

                    {canDeleteRecords && (
                      <button
                        type="button"
                        onClick={() => setPermanentDeleteTarget(selectedClient)}
                        data-testid="modal-header-delete-account-btn"
                        className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
                      >
                        <span>{t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedClientPhone(null)}
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer ms-1"
                      aria-label={t('إغلاق ملف العميل', 'Close Client Modal')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 5 Smooth Internal Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      {
                        id: 'basic_passport' as ClientModalTab,
                        label: t('1. البيانات الأساسية والجواز', '1. Basic Info & Passport'),
                      },
                      {
                        id: 'documents' as ClientModalTab,
                        label: t(
                          `2. المستندات والمرفقات (${(selectedClient.documents?.length || 0) + (selectedClient.issuedDocuments?.length || 0)})`,
                          `2. Documents (${(selectedClient.documents?.length || 0) + (selectedClient.issuedDocuments?.length || 0)})`
                        ),
                      },
                      {
                        id: 'order_stages' as ClientModalTab,
                        label: t('3. مراحل الطلب والتنفيذ', '3. Order Stages & QR'),
                      },
                      {
                        id: 'appointment_calendar' as ClientModalTab,
                        label: selectedClient.appointmentDetails?.appointmentDate
                          ? t('4. تقويم المواعيد وتذكير 24h 📅', '4. Calendar & 24h 📅')
                          : t('4. تقويم المواعيد (تساهيل/جامكا)', '4. Calendar (Tasheer/GAMCA)'),
                      },
                      {
                        id: 'b2c_visa' as ClientModalTab,
                        label: selectedClient.b2cVisa
                          ? t('5. تأشيرة B2C 🕋', '5. B2C Visa 🕋')
                          : t('5. تأشيرة B2C', '5. B2C Visa'),
                      },
                      {
                        id: 'private_notes' as ClientModalTab,
                        label: t('6. الملاحظات الإدارية الخاصة', '6. Private Notes'),
                      },
                    ]
                  ).map((mt) => (
                    <button
                      key={mt.id}
                      type="button"
                      onClick={() => setClientModalTab(mt.id)}
                      className={`px-3 py-2 rounded-xl text-[11.5px] font-black whitespace-nowrap transition cursor-pointer ${
                        clientModalTab === mt.id
                          ? 'bg-[#C6A052] text-[#0A1926] shadow-xs'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {mt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Modal Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#F8FAFC]">
                {verifyActionFeedback?.phone === selectedClient.phone && (
                  <div
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
                      verifyActionFeedback.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {verifyActionFeedback.text}
                  </div>
                )}

                {showUpgradeB2B && selectedClient.accountType !== 'b2b_partner' && (
                  <form
                    onSubmit={handleUpgradeSelectedToB2B}
                    className="bg-[#FAF8F2] border-2 border-[#C6A052] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-black text-[#0F2438] flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#9E7B33]" />
                        <span>
                          {t(
                            'ترقية هذا الحساب إلى حساب شركة شريكة (B2B Partner)',
                            'Upgrade Account to B2B Travel Company'
                          )}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowUpgradeB2B(false)}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {t('إلغاء', 'Cancel')}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <input
                        type="text"
                        required
                        value={upgradeCompanyName}
                        onChange={(e) => setUpgradeCompanyName(e.target.value)}
                        placeholder={t('اسم الشركة / الوكالة *', 'Company Name *')}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <input
                        type="text"
                        required
                        value={upgradeContactName}
                        onChange={(e) => setUpgradeContactName(e.target.value)}
                        placeholder={t('اسم مسؤول التواصل *', 'Contact Person *')}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                      />
                      <button
                        type="submit"
                        disabled={isUpgradingB2B}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {isUpgradingB2B && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{t('تأكيد الترقية إلى B2B', 'Confirm B2B Upgrade')}</span>
                      </button>
                    </div>
                    {upgradeB2BFeedback && (
                      <p className={`text-xs font-bold ${upgradeB2BFeedback.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                        {upgradeB2BFeedback.text}
                      </p>
                    )}
                  </form>
                )}

                {/* TAB 1: BASIC INFO & PASSPORT */}
                {clientModalTab === 'basic_passport' && (
                  <div className="space-y-4">
                    {/* Quick Actions Bar — Basic Info Tab */}
                    <div className="bg-[#FAF8F2] border border-[#C6A052]/50 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                        <span>{t('إجراءات سريعة — البيانات الأساسية', 'Quick Actions — Basic Info')}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adminPassportInputRef.current?.click()}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{t('رفع وقراءة الجواز بالذكاء ✨', 'AI Scan Passport ✨')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const summary = `${editPassportFullNameEn || getTravelerDisplayNames(selectedClient).fullDisplayName}${editPassportNumber ? ` | ${editPassportNumber}` : ''}`;
                            void handleAdminCopyValue(`qa-basic-${selectedClient.phone}`, summary);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          {adminCopiedKey === `qa-basic-${selectedClient.phone}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{t('نسخ الاسم ورقم الجواز', 'Copy Name & Passport')}</span>
                        </button>
                        {canActivateOtp && !isClientAccountVerified(selectedClient) && (
                          <button
                            type="button"
                            disabled={togglingVerifyPhone === selectedClient.phone}
                            onClick={() => void handleAdminInstantActivate(selectedClient)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t('توثيق الحساب الآن', 'Verify Account')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDirectWhatsAppChat(selectedClient)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{t('مراسلة واتساب', 'WhatsApp')}</span>
                        </button>

                        {/* Priority Tier Selector in Modal */}
                        <div className="inline-flex items-center rounded-lg border border-[#C6A052]/50 bg-white p-0.5 gap-0.5">
                          <span className="px-1.5 text-[10px] font-black text-slate-500">
                            {t('التصنيف:', 'Tier:')}
                          </span>
                          {CLIENT_PRIORITY_TIERS.map((tierOption) => {
                            const optCfg = getClientTierConfig(tierOption, lang);
                            const isSelectedTier = selectedClient.clientTier === tierOption;
                            return (
                              <button
                                key={tierOption}
                                type="button"
                                disabled={updatingTierPhone === selectedClient.phone}
                                onClick={() => void handleQuickUpdateClientTier(selectedClient, tierOption)}
                                className={`px-2 py-1 rounded-md text-[10.5px] font-black transition cursor-pointer disabled:opacity-50 ${
                                  isSelectedTier
                                    ? tierOption === 'vip'
                                      ? 'bg-[#C6A052] text-[#0A1926] shadow-xs'
                                      : tierOption === 'new'
                                      ? 'bg-sky-600 text-white shadow-xs'
                                      : 'bg-red-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {optCfg.shortLabel}
                              </button>
                            );
                          })}
                          {selectedClient.clientTier && (
                            <button
                              type="button"
                              disabled={updatingTierPhone === selectedClient.phone}
                              onClick={() => void handleQuickUpdateClientTier(selectedClient, null)}
                              className="px-1.5 py-1 rounded-md text-[10px] font-bold text-slate-400 hover:text-red-600 cursor-pointer"
                              title={t('إزالة التصنيف', 'Clear Tier')}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveClientFolder}
                      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-black text-[#0F2438]">
                            {t('البيانات الأساسية وجواز السفر', 'Basic Info & Passport Details')}
                          </h4>
                          {adminPassportAiBadge && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10.5px] font-black text-indigo-800">
                              {t('تمت القراءة بالذكاء الاصطناعي ✨', 'Extracted with AI ✨')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            ref={adminPassportInputRef}
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={handleAdminUploadPassportWithAi}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isAdminScanningPassport || isUploadingAdminPassport}
                            onClick={() => adminPassportInputRef.current?.click()}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                          >
                            {isUploadingAdminPassport ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {t('رفع وقراءة جواز / تأشيرة (صورة أو PDF) ✨', 'Upload & Scan Passport / Visa ✨')}
                            </span>
                          </button>

                          {(selectedClient.documents || []).some(
                            (d) =>
                              (d.docType === 'passport' || d.docType === 'visa') &&
                              Boolean(d.dataUrl)
                          ) && (
                            <button
                              type="button"
                              disabled={isAdminScanningPassport}
                              onClick={() => void handleAdminScanExistingPassport()}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                            >
                              {isAdminScanningPassport ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              <span>{t('قراءة المرفق بالذكاء ✨', 'AI Scan Attached ✨')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {adminPassportAiMsg && (
                        <div
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                            adminPassportAiMsg.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span>{adminPassportAiMsg.text}</span>
                        </div>
                      )}

                      {adminClarityWarning && (
                        <div className="p-2.5 rounded-xl border-2 border-amber-300 bg-amber-50 text-xs font-bold text-amber-950 flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>{adminClarityWarning}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAdminClarityWarning(null)}
                            className="text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {evaluatePassportValidity(editPassportExpiry || selectedClient.passportExpiryDate)
                        .isUnderSixMonths && (() => {
                        const ev = evaluatePassportValidity(
                          editPassportExpiry || selectedClient.passportExpiryDate
                        );
                        const clientDirectPassportUrl = buildPassportUpdateDirectUrl(
                          'client',
                          selectedClient.phone
                        );
                        const copyPassportKey = `direct-passport-${selectedClient.phone}`;
                        return (
                          <div className="p-3 rounded-xl bg-red-50 border-2 border-red-300 text-xs font-black text-red-800 flex flex-wrap items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <AlertTriangle className="w-4.5 h-4.5 text-red-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span>
                                  {t(
                                    'تنبيه: صلاحية الجواز أقل من 6 أشهر ولا تصلح للسفر أو إصدار التأشيرات',
                                    'Warning: Passport validity is under 6 months and is not valid for travel or visa issuance'
                                  )}
                                </span>
                                {ev.remainingDays !== null && (
                                  <span className="block text-[11px] font-bold text-red-700 mt-0.5 tabular-nums">
                                    {ev.remainingDays <= 0
                                      ? t('الجواز منتهي الصلاحية حالياً.', 'Passport is currently expired.')
                                      : t(
                                          `المتبقي في الجواز: ${ev.remainingDays} يوماً فقط.`,
                                          `Remaining validity: ${ev.remainingDays} days.`
                                        )}
                                  </span>
                                )}
                                <span
                                  className="block text-[10.5px] font-medium text-red-700/90 mt-1 break-all"
                                  dir="ltr"
                                >
                                  {clientDirectPassportUrl}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdminCopyValue(
                                    copyPassportKey,
                                    clientDirectPassportUrl
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-red-100 border border-red-300 text-red-900 text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                              >
                                {adminCopiedKey === copyPassportKey ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>
                                  {t('نسخ رابط التحديث المباشر', 'Copy Direct Update Link')}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const perm = getBrowserNotificationPermission();
                                  if (perm !== 'granted') {
                                    const res = await requestAndGetFcmToken(
                                      siteDraft.fcmVapidKey
                                    );
                                    setBellPermission(res.permission);
                                    if (!res.ok) return;
                                  }
                                  const clientName =
                                    getTravelerDisplayNames(selectedClient).fullDisplayName ||
                                    selectedClient.phone;
                                  await sendPassportExpiryBrowserNotification({
                                    role: 'admin',
                                    phone: selectedClient.phone,
                                    clientName,
                                    expiryDate: ev.expiryDate,
                                    remainingDays: ev.remainingDays,
                                    lang,
                                    force: true,
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer transition shadow-xs"
                              >
                                <BellRing className="w-3 h-3" />
                                <span>{t('تنبيه متصفح فوري', 'Browser Alert Now')}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('الاسم الأول (حسب الجواز)', 'First Name')}
                          </label>
                          <input
                            type="text"
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('الاسم الأخير (حسب الجواز)', 'Last Name')}
                          </label>
                          <input
                            type="text"
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('رقم جواز السفر', 'Passport Number')}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editPassportNumber}
                              onChange={(e) => setEditPassportNumber(e.target.value.toUpperCase())}
                              placeholder="A12345678"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums uppercase"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAdminCopyValue('passportNumber', editPassportNumber)}
                              disabled={!editPassportNumber.trim()}
                              title={t('نسخ رقم الجواز', 'Copy Passport Number')}
                              className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[#0F2438] shrink-0 cursor-pointer transition"
                            >
                              {adminCopiedKey === 'passportNumber' ? (
                                <Check className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('الاسم الكامل بالإنجليزية (كما في الجواز)', 'Full Name (English)')}
                          </label>
                          <input
                            type="text"
                            value={editPassportFullNameEn}
                            onChange={(e) => {
                              setEditPassportFullNameEn(e.target.value);
                              setEditPassportFullName(e.target.value);
                            }}
                            dir="ltr"
                            placeholder="AHMED MOHAMED ALI"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('الاسم الكامل بالعربية (إن وجد)', 'Full Name (Arabic)')}
                          </label>
                          <input
                            type="text"
                            value={editPassportFullNameAr}
                            onChange={(e) => setEditPassportFullNameAr(e.target.value)}
                            placeholder="أحمد محمد علي"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('الجنسية', 'Nationality')}
                          </label>
                          <input
                            type="text"
                            value={editNationality}
                            onChange={(e) => setEditNationality(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('المدينة / المحافظة', 'City / Governorate')}
                          </label>
                          <input
                            type="text"
                            value={editCity}
                            onChange={(e) => setEditCity(e.target.value)}
                            placeholder={t('القاهرة / الدقهلية / الرياض', 'Cairo / Dakahlia / Riyadh')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('تاريخ الميلاد', 'Date of Birth')}
                          </label>
                          <input
                            type="date"
                            value={editBirthDate}
                            onChange={(e) => setEditBirthDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('تاريخ الإصدار', 'Issue Date')}
                          </label>
                          <input
                            type="date"
                            value={editPassportIssueDate}
                            onChange={(e) => setEditPassportIssueDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>
                        <div
                          className={`rounded-xl transition ${
                            highlightAdminPassport ? 'ring-2 ring-red-500 ring-offset-2 p-1.5 bg-red-50/40' : ''
                          }`}
                        >
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('تاريخ انتهاء الجواز', 'Passport Expiry')}
                          </label>
                          <input
                            ref={adminPassportExpiryInputRef}
                            type="date"
                            value={editPassportExpiry}
                            onChange={(e) => setEditPassportExpiry(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>
                      </div>

                      {/* Extracted Saudi Visa / Visit Invitation Section */}
                      <div className="bg-slate-50 border border-sky-200 rounded-xl p-3 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-sky-100">
                          <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-[#0284C7]" />
                            <span>
                              {t('بيانات التأشيرة والمستند المستخرجة', 'Extracted Visa & Document Details')}
                            </span>
                          </span>
                          <span className="text-[10.5px] font-bold text-sky-700">
                            {t('نسخ بضغطة واحدة لإنجاز وتساهيل', '1-Click Copy for Enjaz & Tasheer')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('رقم المستند', 'Visa / Document Number')}
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editVisaDocumentNumber}
                                onChange={(e) => setEditVisaDocumentNumber(e.target.value)}
                                placeholder="1001234567"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdminCopyValue('visaDocumentNumber', editVisaDocumentNumber)
                                }
                                disabled={!editVisaDocumentNumber.trim()}
                                title={t('نسخ رقم المستند', 'Copy Document Number')}
                                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[#0F2438] shrink-0 cursor-pointer transition"
                              >
                                {adminCopiedKey === 'visaDocumentNumber' ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('رقم الكفيل / الإقامة أو الهوية', 'Sponsor / Iqama ID')}
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editSaudiSponsorId}
                                onChange={(e) => setEditSaudiSponsorId(e.target.value)}
                                placeholder="2012345678"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdminCopyValue('saudiSponsorId', editSaudiSponsorId)
                                }
                                disabled={!editSaudiSponsorId.trim()}
                                title={t('نسخ رقم الكفيل / الإقامة', 'Copy Sponsor ID')}
                                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[#0F2438] shrink-0 cursor-pointer transition"
                              >
                                {adminCopiedKey === 'saudiSponsorId' ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('رقم الجواز المدوّن في المستند', 'Passport No. on Document')}
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editDocumentPassportNumber}
                                onChange={(e) =>
                                  setEditDocumentPassportNumber(e.target.value.toUpperCase())
                                }
                                placeholder="A12345678"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums uppercase"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdminCopyValue(
                                    'documentPassportNumber',
                                    editDocumentPassportNumber
                                  )
                                }
                                disabled={!editDocumentPassportNumber.trim()}
                                title={t('نسخ رقم الجواز', 'Copy Passport Number')}
                                className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[#0F2438] shrink-0 cursor-pointer transition"
                              >
                                {adminCopiedKey === 'documentPassportNumber' ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('اسم صاحب الطلب بالعربية', 'Applicant Name (Arabic)')}
                            </label>
                            <input
                              type="text"
                              value={editApplicantNameAr}
                              onChange={(e) => setEditApplicantNameAr(e.target.value)}
                              placeholder="الاسم بالعربية"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('اسم صاحب الطلب بالإنجليزية', 'Applicant Name (English)')}
                            </label>
                            <input
                              type="text"
                              value={editApplicantNameEn}
                              onChange={(e) => setEditApplicantNameEn(e.target.value)}
                              dir="ltr"
                              placeholder="Applicant Name in English"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-600 mb-1">
                              {t('جهة القدوم', 'Port / Embassy of Entry')}
                            </label>
                            <input
                              type="text"
                              value={editPortOfEntry}
                              onChange={(e) => setEditPortOfEntry(e.target.value)}
                              placeholder={t('مثال: القاهرة / الإسكندرية', 'e.g. Cairo / Alexandria')}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                            />
                          </div>
                        </div>
                      </div>

                      {folderSavedMsg && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                          {folderSavedMsg}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="submit"
                          className="min-h-[40px] px-5 py-2 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                        >
                          <Save className="w-4 h-4" />
                          <span>{t('حفظ البيانات الأساسية والجواز', 'Save Basic Info & Passport')}</span>
                        </button>
                      </div>
                    </form>

                    {/* Family Members & Companions Cloud Section */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                          <Users className="w-5 h-5 text-[#C6A052]" />
                          <h4 className="text-sm font-black text-[#0F2438]">
                            {t(
                              `أفراد العائلة والمرافقون (${selectedClient.familyMembers?.length || 0})`,
                              `Family Members & Companions (${selectedClient.familyMembers?.length || 0})`
                            )}
                          </h4>
                        </div>
                      </div>

                      {selectedClient.familyMembers && selectedClient.familyMembers.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {selectedClient.familyMembers.map((member) => {
                            const memberName = `${member.firstName} ${member.lastName}`.trim();
                            const passportFilename = buildDescriptiveFilename(
                              'Passport',
                              member.firstName,
                              member.lastName
                            );
                            const photoFilename = buildDescriptiveFilename(
                              'Photo',
                              member.firstName,
                              member.lastName
                            );
                            return (
                              <div
                                key={member.id}
                                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3"
                              >
                                <div className="flex items-center gap-3">
                                  {member.personalPhotoUrl ? (
                                    <img
                                      src={getDisplayableDriveImageUrl(member.personalPhotoUrl)}
                                      alt={memberName}
                                      loading="lazy"
                                      decoding="async"
                                      onClick={() =>
                                        setPreviewDocImage({
                                          label: `${memberName} — ${t('الصورة الشخصية', 'Personal Photo')}`,
                                          dataUrl: member.personalPhotoUrl,
                                          downloadName: photoFilename,
                                        })
                                      }
                                      className="w-12 h-12 rounded-full object-cover border-2 border-[#C6A052] shrink-0 bg-white cursor-pointer"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-full bg-[#0F2438] text-[#E5C887] flex items-center justify-center text-sm font-black shrink-0">
                                      {memberName.slice(0, 1) || 'ع'}
                                    </div>
                                  )}

                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-xs sm:text-sm font-black text-[#0F2438] truncate">
                                        {memberName}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-[#C6A052]/20 border border-[#C6A052]/50 text-[10px] font-black text-[#0F2438]">
                                        {getRelationshipLabel(member.relationship, lang)}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-600 tabular-nums uppercase">
                                      {t('رقم الجواز:', 'Passport No:')}{' '}
                                      <strong className="text-[#0F2438]">{member.passportNumber}</strong>
                                      {member.passportExpiryDate && ` · ${member.passportExpiryDate}`}
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-slate-200/80">
                                  {member.passportPhotoUrl && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewDocImage({
                                            label: `${memberName} — ${t('صورة جواز السفر', 'Passport Photo')}`,
                                            dataUrl: member.passportPhotoUrl,
                                            downloadName: passportFilename,
                                          })
                                        }
                                        className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>{t('معاينة الجواز', 'Passport')}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void downloadCloudFile(member.passportPhotoUrl, passportFilename)
                                        }
                                        className="px-2 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        <Download className="w-3 h-3" />
                                        <span>{t('تحميل الجواز', 'DL Passport')}</span>
                                      </button>
                                    </>
                                  )}

                                  {member.personalPhotoUrl && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewDocImage({
                                            label: `${memberName} — ${t('الصورة الشخصية', 'Personal Photo')}`,
                                            dataUrl: member.personalPhotoUrl,
                                            downloadName: photoFilename,
                                          })
                                        }
                                        className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>{t('معاينة الصورة', 'Photo')}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void downloadCloudFile(member.personalPhotoUrl, photoFilename)
                                        }
                                        className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        <Download className="w-3 h-3" />
                                        <span>{t('تحميل الشخصية', 'DL Photo')}</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 text-center text-xs text-slate-500">
                          {t(
                            'لم يقم العميل بإضافة أفراد عائلة أو مرافقين حتى الآن.',
                            'No family members or companions added by this client yet.'
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: DOCUMENTS & ATTACHMENTS + FINAL DELIVERABLE */}
                {clientModalTab === 'documents' && (
                  <div className="space-y-4">
                    {/* Quick Actions Bar — Documents Tab */}
                    <div className="bg-[#FAF8F2] border border-[#C6A052]/50 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                        <span>{t('إجراءات سريعة — المستندات والمرفقات', 'Quick Actions — Documents')}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(selectedClient.documents || []).some((d) => d.status !== 'completed') && (
                          <button
                            type="button"
                            disabled={isBatchApprovingDocs}
                            onClick={() => void handleApproveAllClientDocs()}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            {isBatchApprovingDocs ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            <span>{t('اعتماد جميع المرفقات', 'Approve All Docs')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            deliverableFormRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <FileUp className="w-3 h-3" />
                          <span>{t('إرفاق مستند التنفيذ النهائي', 'Deliver Final File')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestMissingDocsWhatsApp(selectedClient)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{t('طلب استكمال النواقص واتساب', 'Request Docs on WA')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black text-[#0F2438]">
                          {t(
                            `صور الجواز والمستندات وإيصالات الدفع (${selectedClient.documents?.length || 0})`,
                            `Uploaded Passports, Receipts & Docs (${selectedClient.documents?.length || 0})`
                          )}
                        </h4>

                        {selectedClient.avatarUrl && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDocImage({
                                  label: `${getTravelerDisplayNames(selectedClient).fullDisplayName} — ${t('الصورة الشخصية', 'Personal Photo')}`,
                                  dataUrl: selectedClient.avatarUrl || '',
                                  downloadName: buildDescriptiveFilename(
                                    'Photo',
                                    getTravelerDisplayNames(selectedClient).firstName,
                                    getTravelerDisplayNames(selectedClient).lastName
                                  ),
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 hover:bg-slate-200 text-[11px] font-bold text-[#0F2438] flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{t('الصورة الشخصية', 'Avatar')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void downloadCloudFile(
                                  selectedClient.avatarUrl || '',
                                  buildDescriptiveFilename(
                                    'Photo',
                                    getTravelerDisplayNames(selectedClient).firstName,
                                    getTravelerDisplayNames(selectedClient).lastName
                                  )
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>{t('تحميل الشخصية', 'Download Photo')}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {selectedClient.documents && selectedClient.documents.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {selectedClient.documents.map((docItem) => {
                            const clientNames = getTravelerDisplayNames(selectedClient);
                            const isPdf = docItem.fileName?.toLowerCase().endsWith('.pdf');
                            const dlFilename =
                              docItem.docType === 'passport'
                                ? buildDescriptiveFilename(
                                    'Passport',
                                    clientNames.firstName,
                                    clientNames.lastName
                                  )
                                : docItem.docType === 'photo'
                                ? buildDescriptiveFilename(
                                    'Photo',
                                    clientNames.firstName,
                                    clientNames.lastName
                                  )
                                : docItem.docType === 'receipt'
                                ? buildDescriptiveFilename(
                                    'Receipt',
                                    clientNames.firstName,
                                    clientNames.lastName
                                  )
                                : docItem.fileName || `${selectedClient.phone}-${docItem.docType}.jpg`;
                            const docStatus: DocumentReviewStatus = docItem.status || 'received';
                            const isUpdatingThisDoc = updatingDocStatusId === docItem.id;
                            return (
                              <div
                                key={docItem.id}
                                className={`bg-slate-50 border rounded-xl p-3 space-y-2.5 ${
                                  docStatus === 'pending_completion'
                                    ? 'border-amber-300 ring-1 ring-amber-100'
                                    : docStatus === 'completed'
                                    ? 'border-emerald-300'
                                    : 'border-slate-200'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  {isPdf ? (
                                    <div className="w-14 h-14 rounded-lg bg-red-50 border border-red-200 text-red-600 flex flex-col items-center justify-center shrink-0">
                                      <FileText className="w-6 h-6" />
                                      <span className="text-[9px] font-black">PDF</span>
                                    </div>
                                  ) : (
                                    <img
                                      src={getDisplayableDriveImageUrl(docItem.dataUrl)}
                                      alt={docItem.label}
                                      loading="lazy"
                                      decoding="async"
                                      className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <span className="text-xs font-black text-[#0F2438] block truncate">
                                      {docItem.label}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block truncate">
                                      {docItem.fileName}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-[10px] text-slate-400 tabular-nums">
                                        {docItem.uploadedAt?.slice(0, 10)}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border ${
                                          resolveDocumentReviewMeta(docStatus).badgeClass
                                        }`}
                                      >
                                        {lang === 'en'
                                          ? resolveDocumentReviewMeta(docStatus).shortLabelEn
                                          : resolveDocumentReviewMeta(docStatus).shortLabelAr}
                                      </span>
                                      {docItem.lastReviewedBy && (
                                        <span className="text-[9.5px] font-bold text-slate-500">
                                          · {t('المراجع:', 'Reviewer:')} {docItem.lastReviewedBy}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="bg-white border border-slate-200 rounded-lg p-2 space-y-1.5">
                                  <input
                                    type="text"
                                    value={docNoteDrafts[docItem.id] ?? docItem.statusNote ?? ''}
                                    onChange={(e) =>
                                      setDocNoteDrafts((prev) => ({
                                        ...prev,
                                        [docItem.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={t(
                                      'ملاحظة على هذا المستند (مثال: يرجى توضيح الصورة)...',
                                      'Optional note on this document...'
                                    )}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-[#0F2438]"
                                  />
                                  <div className="grid grid-cols-3 gap-1">
                                    {(
                                      [
                                        {
                                          id: 'pending_completion' as DocumentReviewStatus,
                                          label: t('مرفوض / استكمال', 'Reject / Incomplete'),
                                          activeCls: 'bg-red-600 text-white border-red-700',
                                        },
                                        {
                                          id: 'received' as DocumentReviewStatus,
                                          label: t('تم الاستلام', 'Received'),
                                          activeCls: 'bg-[#0284C7] text-white border-[#0284C7]',
                                        },
                                        {
                                          id: 'completed' as DocumentReviewStatus,
                                          label: t('تم القبول ✓', 'Approve ✓'),
                                          activeCls: 'bg-emerald-600 text-white border-emerald-700',
                                        },
                                      ]
                                    ).map((stBtn) => (
                                      <button
                                        key={stBtn.id}
                                        type="button"
                                        disabled={isUpdatingThisDoc}
                                        onClick={() => void handleUpdateDocumentStatus(docItem.id, stBtn.id)}
                                        className={`py-1 px-1.5 rounded-lg text-[10px] font-black border transition cursor-pointer disabled:opacity-50 ${
                                          docStatus === stBtn.id
                                            ? stBtn.activeCls
                                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                                        }`}
                                      >
                                        {stBtn.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                {(() => {
                                  const auditEntries = buildDocumentAuditTimeline(selectedClient, docItem);
                                  const isAuditOpen = Boolean(expandedDocAuditIds[docItem.id]);
                                  return (
                                    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedDocAuditIds((prev) => ({
                                            ...prev,
                                            [docItem.id]: !prev[docItem.id],
                                          }))
                                        }
                                        className="w-full px-2.5 py-1.5 bg-[#FAF8F2]/80 hover:bg-amber-50 flex items-center justify-between text-[10.5px] font-black text-[#0F2438] cursor-pointer"
                                      >
                                        <span className="inline-flex items-center gap-1">
                                          <History className="w-3 h-3 text-[#C6A052]" />
                                          <span>
                                            {t(
                                              `السجل التاريخي للمستند (${auditEntries.length})`,
                                              `Document Audit Log (${auditEntries.length})`
                                            )}
                                          </span>
                                        </span>
                                        {isAuditOpen ? (
                                          <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                        )}
                                      </button>
                                      {isAuditOpen && (
                                        <div className="p-2 space-y-1.5 border-t border-slate-100 max-h-44 overflow-y-auto">
                                          {auditEntries.map((ev) => (
                                            <div
                                              key={ev.id}
                                              className="text-[10px] bg-slate-50 border border-slate-200 rounded-lg p-1.5 space-y-0.5"
                                            >
                                              <div className="flex items-center justify-between gap-1.5">
                                                <span className="font-black text-[#0F2438]">
                                                  {lang === 'en' ? ev.statusLabelEn : ev.statusLabelAr}
                                                </span>
                                                <span className="text-[9.5px] text-slate-400 tabular-nums">
                                                  {ev.timestamp?.replace('T', ' ').slice(0, 16)}
                                                </span>
                                              </div>
                                              <p className="text-slate-600 font-semibold">
                                                {ev.actorRole === 'client'
                                                  ? t('العميل:', 'Client:')
                                                  : t('المراجع:', 'Reviewer:')}{' '}
                                                {ev.actorName}
                                              </p>
                                              {ev.note && (
                                                <p className="text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-100">
                                                  {ev.note}
                                                </p>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}

                                <div className="grid grid-cols-2 gap-2">
                                  {isPdf ? (
                                    <a
                                      href={getDriveViewUrl(
                                        docItem.dataUrl,
                                        docItem.viewUrl,
                                        docItem.storagePath
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                      <span>{t('فتح PDF', 'Open PDF')}</span>
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDocImage({
                                          label: docItem.label,
                                          dataUrl: docItem.dataUrl,
                                          downloadName: dlFilename,
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>{t('معاينة', 'Inspect')}</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => void downloadCloudFile(docItem.dataUrl, dlFilename)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{t('تحميل', 'Download')}</span>
                                  </button>
                                </div>

                                {docItem.dataUrl && (
                                  <button
                                    type="button"
                                    disabled={isAdminScanningPassport}
                                    onClick={() => {
                                      setClientModalTab('basic_passport');
                                      void handleAdminScanExistingPassport(docItem);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 text-indigo-800 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                                  >
                                    {isAdminScanningPassport ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Sparkles className="w-3.5 h-3.5" />
                                    )}
                                    <span>{t('قراءة واستخراج بالذكاء ✨', 'AI Read & Extract ✨')}</span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                          <FileText className="w-6 h-6 text-slate-400" />
                          <span>
                            {t(
                              'لم يقم العميل برفع أي صور أو مستندات بعد.',
                              'No passport photos or documents uploaded yet.'
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* FINAL COMPLETION DOCUMENT DELIVERY PANEL */}
                    <div
                      ref={deliverableFormRef}
                      className="bg-gradient-to-br from-[#FAF8F2] to-white border-2 border-[#C6A052]/70 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs scroll-mt-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#C6A052]/30">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                            <FileUp className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm sm:text-base font-black text-[#0F2438]">
                              {t('إرفاق مستند التنفيذ النهائي', 'Attach Final Execution Document')}
                            </h4>
                            <p className="text-[11px] text-slate-600">
                              {t(
                                'ارفع ملف PDF أو صورة عالية الجودة لإرساله فوراً إلى حساب العميل وتحديث الطلب إلى "تم تنفيذ الطلب"',
                                'Upload a PDF or high-quality image to deliver straight to client account and set status to Completed'
                              )}
                            </p>
                          </div>
                        </div>

                        {(selectedClient.issuedDocuments?.length || 0) > 0 && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-black tabular-nums">
                            {t(
                              `تم تسليم ${selectedClient.issuedDocuments?.length} مستند`,
                              `Delivered: ${selectedClient.issuedDocuments?.length}`
                            )}
                          </span>
                        )}
                      </div>

                      {replacingDeliverable && (
                        <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-black text-amber-950">
                            <RefreshCw className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              {t(
                                `وضع استبدال المستند: "${replacingDeliverable.docTypeLabel}" — اختر الملف الجديد ليحل محل النسخة السابقة تلقائياً.`,
                                `Replacing document "${replacingDeliverable.docTypeLabel}" — select the new file to overwrite cleanly.`
                              )}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReplacingDeliverable(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold cursor-pointer"
                          >
                            {t('إلغاء الاستبدال', 'Cancel Replace')}
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleApproveAndDeliverDocument} className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-bold text-[#0F2438] mb-1.5">
                              {t('نوع المستند', 'Document Type')} <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={deliverableTypeChoice}
                              onChange={(e) => setDeliverableTypeChoice(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                            >
                              <option value="تذكرة طيران">{t('تذكرة طيران', 'Flight Ticket')}</option>
                              <option value="موعد تساهيل">{t('موعد تساهيل', 'Tasheer VFS Appointment')}</option>
                              <option value="كشف طبي جامكا">{t('كشف طبي جامكا', 'GAMCA / Wafid Medical Slip')}</option>
                              <option value="تأشيرة">{t('تأشيرة صادرة', 'Issued Visa')}</option>
                              <option value="شهادة تطعيم">{t('شهادة تطعيم', 'Vaccination Certificate')}</option>
                              <option value="حجز فندق مؤكد">{t('حجز فندق مؤكد', 'Confirmed Hotel Voucher')}</option>
                              <option value="تأمين طبي وإيصال إنجاز">{t('تأمين طبي وإيصال إنجاز', 'Medical Insurance & Enjaz Receipt')}</option>
                              <option value="__custom__">{t('كتابة نوع مستند آخر...', 'Enter Custom Document Type...')}</option>
                            </select>
                          </div>

                          {deliverableTypeChoice === '__custom__' ? (
                            <div>
                              <label className="block font-bold text-[#0F2438] mb-1.5">
                                {t('اكتب اسم / نوع المستند', 'Custom Document Type')}{' '}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={customDeliverableType}
                                onChange={(e) => setCustomDeliverableType(e.target.value)}
                                placeholder={t('مثال: تصديق وزارة الخارجية', 'e.g. MOFA Attested Contract')}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="block font-bold text-[#0F2438] mb-1.5">
                                {t('ملاحظة مرفقة مع المستند (اختياري)', 'Optional Note for Client')}
                              </label>
                              <input
                                type="text"
                                value={deliverableNotes}
                                onChange={(e) => setDeliverableNotes(e.target.value)}
                                placeholder={t('مثال: الحضور قبل الموعد بـ 30 دقيقة', 'e.g. Arrive 30 mins early')}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                              />
                            </div>
                          )}
                        </div>

                        {deliverableTypeChoice === '__custom__' && (
                          <div>
                            <label className="block font-bold text-[#0F2438] mb-1.5">
                              {t('ملاحظة مرفقة مع المستند (اختياري)', 'Optional Note for Client')}
                            </label>
                            <input
                              type="text"
                              value={deliverableNotes}
                              onChange={(e) => setDeliverableNotes(e.target.value)}
                              placeholder={t('مثال: الحضور قبل الموعد بـ 30 دقيقة', 'e.g. Arrive 30 mins early')}
                              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                            />
                          </div>
                        )}

                        <div className="bg-white border border-dashed border-[#C6A052] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {deliverablePreviewUrl ? (
                              <img
                                src={deliverablePreviewUrl}
                                alt={deliverableFile?.name || 'Preview'}
                                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-[#0F2438] shrink-0">
                                <FileText className="w-6 h-6 text-[#0284C7]" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="font-black text-[#0F2438] block truncate">
                                {deliverableFile
                                  ? deliverableFile.name
                                  : t('اختر ملف المستند (PDF حتى 5 ميجا أو صورة)', 'Select Document File (PDF <= 5MB or Image)')}
                              </span>
                              <span className="text-[11px] text-slate-500 block">
                                {deliverableFile
                                  ? `${formatStorageSize(deliverableFile.size)}${
                                      deliverableFile.type.startsWith('image/')
                                        ? t(' · سيتم ضغط الصورة تلقائياً < 500 ك.ب', ' · Auto-compressed < 500 KB')
                                        : ''
                                    }`
                                  : t(
                                      'حد أقصى 5 ميجابايت لملفات PDF، وضغط تلقائي للصور لأقل من 500 كيلوبايت',
                                      'Max 5 MB for PDFs; images are auto-compressed under 500 KB before upload'
                                    )}
                              </span>
                            </div>
                          </div>

                          <label className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition">
                            <FileUp className="w-4 h-4 text-[#0284C7]" />
                            <span>{t('اختيار ملف', 'Choose File')}</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={handleSelectDeliverableFile}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {deliverableFeedback && (
                          <div
                            className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                              deliverableFeedback.ok
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-red-50 border-red-200 text-red-900'
                            }`}
                          >
                            {deliverableFeedback.ok ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                            )}
                            <span>{deliverableFeedback.text}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={isSendingDeliverable}
                          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                        >
                          {isSendingDeliverable ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : replacingDeliverable ? (
                            <RefreshCw className="w-4 h-4" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>
                            {isSendingDeliverable
                              ? t('جاري الضغط والرفع والاعتماد...', 'Compressing & Uploading...')
                              : replacingDeliverable
                              ? t('حفظ واستبدال المستند للعميل', 'Save & Replace Client Document')
                              : t('اعتماد وإرسال المستند للعميل', 'Approve & Send Document to Client')}
                          </span>
                        </button>
                      </form>

                      {selectedClient.issuedDocuments && selectedClient.issuedDocuments.length > 0 && (
                        <div className="pt-3 border-t border-slate-200 space-y-2.5">
                          <h5 className="text-xs font-black text-[#0F2438]">
                            {t('المستندات الصادرة والمسلمة للعميل:', 'Delivered Documents in Client Account:')}
                          </h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {selectedClient.issuedDocuments.map((delDoc) => {
                              const isPdf =
                                delDoc.mimeType === 'application/pdf' ||
                                delDoc.fileName.toLowerCase().endsWith('.pdf');
                              const isBeingReplaced = replacingDeliverable?.id === delDoc.id;
                              return (
                                <div
                                  key={delDoc.id}
                                  className={`bg-white border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                    isBeingReplaced ? 'border-amber-400 ring-2 ring-amber-200' : 'border-emerald-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <span className="text-xs font-black text-[#0F2438] block truncate">
                                        {delDoc.docTypeLabel}
                                      </span>
                                      <span className="text-[10.5px] text-slate-500 block truncate tabular-nums">
                                        {delDoc.fileName} · {delDoc.issuedAt.slice(0, 10)}
                                        {typeof delDoc.fileSizeBytes === 'number'
                                          ? ` · ${formatStorageSize(delDoc.fileSizeBytes)}`
                                          : ''}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <a
                                      href={getDriveViewUrl(
                                        delDoc.downloadUrl,
                                        delDoc.viewUrl,
                                        delDoc.storagePath
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2438]"
                                      title={t('معاينة وفتح في Google Drive', 'Preview & Open in Drive')}
                                    >
                                      {isPdf ? <ExternalLink className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void downloadCloudFile(delDoc.downloadUrl, delDoc.fileName)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>{t('تحميل', 'Download')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStartReplaceDeliverable(delDoc.id, delDoc.docTypeLabel)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                      title={t('استبدال المستند', 'Replace Document')}
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>{t('استبدال', 'Replace')}</span>
                                    </button>
                                    {isEditUnlocked && (
                                      confirmDeleteDeliverableId === delDoc.id ? (
                                        <button
                                          type="button"
                                          onClick={() => void handleRemoveIssuedDeliverable(delDoc.id)}
                                          className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10.5px] font-bold cursor-pointer"
                                        >
                                          {t('تأكيد', 'Confirm')}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteDeliverableId(delDoc.id)}
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                          title={t('حذف', 'Delete')}
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: ORDER STAGES, CLIENT-VISIBLE NOTE & APPOINTMENT QR */}
                {clientModalTab === 'order_stages' && (
                  <div className="space-y-4">
                    {/* Quick Actions Bar — Order Stages Tab */}
                    <div className="bg-[#FAF8F2] border border-[#C6A052]/50 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                        <span>{t('إجراءات سريعة — مراحل الطلب', 'Quick Actions — Order Stages')}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!hasClientActiveOrder(selectedClient) &&
                        normalizeOrderStatusValue(editOrderStatus) === 'none' ? (
                          <button
                            type="button"
                            onClick={() => handleManualOpenOrder(selectedClient)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{t('فتح طلب خدمة الآن', 'Open Order Now')}</span>
                          </button>
                        ) : (
                          normalizeOrderStatusValue(editOrderStatus) !== 'تم تنفيذ الطلب' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleOneClickOrderStageUpdate(selectedClient, 'تم تنفيذ الطلب')
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{t('إنهاء الطلب (تم التنفيذ)', 'Complete Order')}</span>
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleNotifyClientStageWhatsApp({
                              ...selectedClient,
                              orderStatus: editOrderStatus,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{t('إبلاغ العميل بالمرحلة واتساب', 'Notify Stage via WA')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAdminQrPreview(true)}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>{t('معاينة بطاقة QR', 'QR Pass')}</span>
                        </button>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveClientFolder}
                      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs text-xs"
                    >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black text-[#0F2438]">
                          {t('مراحل طلب التأشيرة / تساهيل والتنفيذ', 'Order Execution Stages (1-Click Live Update)')}
                        </h4>
                        {getOrderStatusStageIndex(editOrderStatus) >= 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleNotifyClientStageWhatsApp({
                                ...selectedClient,
                                orderStatus: editOrderStatus,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                          >
                            <span>{t('📲 إبلاغ العميل واتساب', '📲 Notify Client via WhatsApp')}</span>
                          </button>
                        )}
                      </div>

                      {/* WhatsApp Automation & Quick Replies Customization Bar */}
                      <div className="bg-[#FAF8F2] border border-[#C6A052]/40 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleAutoWhatsApp(!isAutoWhatsAppEnabled)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black inline-flex items-center gap-1.5 transition cursor-pointer ${
                              isAutoWhatsAppEnabled
                                ? 'bg-[#25D366] text-white shadow-2xs'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            <span>
                              {isAutoWhatsAppEnabled
                                ? t('✓ إرسال واتساب تلقائي مفعّل', '✓ Auto-WhatsApp Enabled')
                                : t('إرسال واتساب تلقائي معطّل', 'Auto-WhatsApp Disabled')}
                            </span>
                          </button>
                          <span className="text-[10.5px] text-slate-500 hidden sm:inline">
                            {isAutoWhatsAppEnabled
                              ? t('يتم فتح وتجهيز رسالة واتساب المخصصة تلقائياً فور الضغط على أي مرحلة', 'Auto-dispatches WhatsApp template on stage click')
                              : t('يتم تحديث المرحلة داخلياً فقط بدون واتساب تلقائي', 'Updates internally without opening WhatsApp')}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowStageTemplatesModal(true)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#C6A052]/50 hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        >
                          <Settings className="w-3.5 h-3.5 text-[#C6A052]" />
                          <span>{t('تخصيص قوالب رسائل الواتساب ⚙️', 'Customize WhatsApp Templates ⚙️')}</span>
                        </button>
                      </div>

                      {!hasClientActiveOrder(selectedClient) &&
                        normalizeOrderStatusValue(editOrderStatus) === 'none' && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-600">
                              {t(
                                'هذا الحساب مسجل بدون طلب خدمة نشط حالياً.',
                                'This account currently has no active service order.'
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleManualOpenOrder(selectedClient)}
                              className="px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition shadow-xs"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{t('+ فتح طلب يدوياً للعميل', '+ Open Order Manually')}</span>
                            </button>
                          </div>
                        )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {VISA_ORDER_STATUSES.map((st, idx) => {
                          const isActive = normalizeOrderStatusValue(editOrderStatus) === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleOneClickOrderStageUpdate(selectedClient, st)}
                              className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-black transition cursor-pointer text-center min-h-[44px] ${
                                isActive
                                  ? 'bg-[#0F2438] text-[#E5C887] border-[#C6A052] shadow-xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-[#0F2438]'
                              }`}
                            >
                              {idx + 1}. {translateOrderStatus(st, lang)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('ملاحظة الإدارة للعميل (تظهر في محفظة العميل)', 'Client-Visible Admin Note')}
                      </label>
                      <input
                        type="text"
                        value={editAdminNotes}
                        onChange={(e) => setEditAdminNotes(e.target.value)}
                        placeholder={t(
                          'مثال: موعد تساهيل يوم الثلاثاء 10 صباحاً',
                          'e.g. Tasheer appointment Tuesday 10 AM'
                        )}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-[#0F2438]"
                      />
                    </div>

                    {/* Appointment QR Pass Entry Section */}
                    <div className="bg-[#FAF8F2] border border-[#E5C887] rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[#0F2438] font-black">
                          <QrCode className="w-4 h-4 text-[#9E7B33]" />
                          <span>
                            {t('بيانات بطاقة الموعد والباركود (Appointment QR Pass)', 'Appointment QR Pass Details')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setClientModalTab('appointment_calendar')}
                            className="px-3 py-1.5 rounded-lg bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-[11px] font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{t('واجهة التقويم وتذكير 24h 📅', 'Interactive Calendar & 24h Reminder 📅')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAdminQrPreview(true)}
                            className="px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>{t('معاينة بطاقة QR', 'Preview QR Pass')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('نوع الخدمة / الموعد', 'Service / Appointment Type')}
                          </label>
                          <input
                            type="text"
                            value={editApptServiceType}
                            onChange={(e) => setEditApptServiceType(e.target.value)}
                            placeholder={t('موعد تساهيل (VFS) / كشف طبي جامكا / تذكرة طيران', 'Tasheer VFS / GAMCA / Flight Ticket')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('تاريخ الموعد', 'Appointment Date')}
                          </label>
                          <input
                            type="date"
                            value={editApptDate}
                            onChange={(e) => setEditApptDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('وقت الموعد', 'Appointment Time')}
                          </label>
                          <input
                            type="time"
                            value={editApptTime}
                            onChange={(e) => setEditApptTime(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('المركز / المطار / الموقع (اختياري)', 'Location / Branch (Optional)')}
                          </label>
                          <input
                            type="text"
                            value={editApptLocation}
                            onChange={(e) => setEditApptLocation(e.target.value)}
                            placeholder={t('مثال: فرع تساهيل المنصورة / مطار القاهرة', 'e.g. Tasheer Mansoura / Cairo Airport')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('رقم المرجع / الحجز (اختياري)', 'Reference / Booking No. (Optional)')}
                          </label>
                          <input
                            type="text"
                            value={editApptReference}
                            onChange={(e) => setEditApptReference(e.target.value.toUpperCase())}
                            placeholder="VFS-849201"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums uppercase"
                          />
                        </div>
                      </div>
                    </div>

                    {folderSavedMsg && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                        {folderSavedMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="min-h-[40px] px-5 py-2 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <Save className="w-4 h-4" />
                      <span>{t('حفظ المرحلة وبيانات الموعد', 'Save Stage & Appointment')}</span>
                    </button>
                  </form>
                </div>
                )}

                {/* TAB 4: INTERACTIVE APPOINTMENT CALENDAR & 24H WHATSAPP SYNC */}
                {clientModalTab === 'appointment_calendar' && selectedClient && (
                  <AppointmentCalendarWidget
                    client={selectedClient}
                    allTravelers={travelers}
                    canManageClients={canManageClients}
                    onOpenQrPassModal={() => setShowAdminQrPreview(true)}
                    onSaveAppointment={handleSaveAppointmentFromWidget}
                  />
                )}

                {/* TAB 5: B2C VISA MANAGEMENT */}
                {clientModalTab === 'b2c_visa' && (
                  <div className="space-y-4 text-xs">
                    {/* Quick Actions Bar — B2C Visa Tab */}
                    <div className="bg-[#FAF8F2] border border-[#C6A052]/50 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                        <span>{t('إجراءات سريعة — تأشيرة B2C', 'Quick Actions — B2C Visa')}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setB2cDraftVisaType('umrah_b2c');
                            setB2cDraftStayDays(30);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black cursor-pointer transition"
                        >
                          {t('عمرة B2C · 30 يوم', 'Umrah 30d Preset')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setB2cDraftVisaType('free_b2c');
                            setB2cDraftStayDays(90);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black cursor-pointer transition"
                        >
                          {t('B2C حرة · 90 يوم', 'Free B2C 90d Preset')}
                        </button>
                        {selectedClient.b2cVisa && selectedClient.b2cVisa.status !== 'exited' && (
                          <button
                            type="button"
                            onClick={() => {
                              const b2c = selectedClient.b2cVisa!;
                              const countdown = evaluateB2cExitCountdown(b2c);
                              const displayName = getTravelerDisplayNames(selectedClient).fullDisplayName;
                              const phoneDigits =
                                selectedClient.phoneNormalized || normalizePhone(selectedClient.phone);
                              const msg = buildB2cExitReminderWhatsAppMessage({
                                clientName: displayName,
                                passportNumber: selectedClient.passportNumber,
                                visaType: b2c.visaType,
                                expectedExitDate: countdown?.expectedExitDate || b2c.expectedExitDate,
                                remainingDays: countdown?.remainingDays ?? 0,
                                lang,
                              });
                              openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>{t('تذكير موعد الخروج واتساب', 'WA Exit Reminder')}</span>
                          </button>
                        )}
                        {selectedClient.b2cVisa && (
                          <button
                            type="button"
                            disabled={isSavingB2cModal}
                            onClick={() =>
                              void handleToggleB2cExitFromModal(selectedClient.b2cVisa?.status !== 'exited')
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] text-[11px] font-black cursor-pointer transition"
                          >
                            {selectedClient.b2cVisa.status === 'exited'
                              ? t('إعادة فتح كنشط', 'Reopen Active')
                              : t('تسجيل مغادرة نهائية ✓', 'Mark Departed ✓')}
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedClient.b2cVisa && (() => {
                      const b2c = selectedClient.b2cVisa;
                      const countdown = evaluateB2cExitCountdown(b2c);
                      const isExited = b2c.status === 'exited';
                      const isUrgent = countdown?.alertLevel === 'urgent';
                      const isWarn = countdown?.alertLevel === 'warning';
                      return (
                        <div
                          className={`rounded-2xl border-2 p-4 space-y-3 shadow-xs ${
                            isExited
                              ? 'bg-slate-50 border-slate-300'
                              : isUrgent
                              ? 'bg-red-50 border-red-400'
                              : isWarn
                              ? 'bg-amber-50 border-amber-400'
                              : 'bg-emerald-50/75 border-emerald-300'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-1 rounded-full bg-[#0F2438] text-[#E5C887] font-black text-[11px]">
                                🕋 {formatB2cVisaTypeLabel(b2c.visaType, lang)}
                              </span>
                              <span
                                className={`px-2.5 py-1 rounded-full font-black text-[11px] border ${
                                  isExited
                                    ? 'bg-slate-200 text-slate-700 border-slate-300'
                                    : isUrgent
                                    ? 'bg-red-600 text-white border-red-700'
                                    : isWarn
                                    ? 'bg-amber-500 text-white border-amber-600'
                                    : 'bg-emerald-600 text-white border-emerald-700'
                                }`}
                              >
                                {isExited
                                  ? t('تم تسجيل المغادرة ✓', 'Departed ✓')
                                  : countdown
                                  ? countdown.remainingDays < 0
                                    ? t(`متجاوز منذ ${Math.abs(countdown.remainingDays)} يوم`, `Overdue by ${Math.abs(countdown.remainingDays)}d`)
                                    : countdown.remainingDays === 0
                                    ? t('أقصى موعد خروج اليوم!', 'Max Exit Today!')
                                    : t(`متبقي ${countdown.remainingDays} يوم`, `${countdown.remainingDays} days left`)
                                  : t('نشط', 'Active')}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {countdown && !isExited && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const displayName = getTravelerDisplayNames(selectedClient).fullDisplayName;
                                    const phoneDigits =
                                      selectedClient.phoneNormalized || normalizePhone(selectedClient.phone);
                                    const msg = buildB2cExitReminderWhatsAppMessage({
                                      clientName: displayName,
                                      passportNumber: selectedClient.passportNumber,
                                      visaType: b2c.visaType,
                                      expectedExitDate: countdown.expectedExitDate,
                                      remainingDays: countdown.remainingDays,
                                      lang,
                                    });
                                    openWhatsApp(buildWhatsAppSendUrl(phoneDigits, msg));
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black cursor-pointer transition"
                                >
                                  {t('📲 تذكير الخروج واتساب', '📲 WA Exit Reminder')}
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isSavingB2cModal}
                                onClick={() => void handleToggleB2cExitFromModal(!isExited)}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition ${
                                  isExited
                                    ? 'bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887]'
                                    : 'bg-white border border-slate-300 hover:bg-slate-100 text-[#0F2438]'
                                }`}
                              >
                                {isExited
                                  ? t('إعادة فتح كنشط', 'Reopen Active')
                                  : t('تسجيل مغادرة نهائية ✓', 'Mark Departed ✓')}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center bg-white/80 rounded-xl p-2.5 border border-black/5 tabular-nums">
                            <div>
                              <span className="text-[10px] text-slate-500 block font-bold">
                                {t('تاريخ الدخول', 'Entry Date')}
                              </span>
                              <strong className="text-[#0F2438]">{b2c.entryDate}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 block font-bold">
                                {t('مدة الإقامة', 'Stay Days')}
                              </span>
                              <strong className="text-[#0F2438]">
                                {b2c.stayDays} {t('يوم', 'days')}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 block font-bold">
                                {t('أقصى موعد خروج', 'Expected Exit')}
                              </span>
                              <strong className="text-[#0F2438]">
                                {countdown?.expectedExitDate || b2c.expectedExitDate}
                              </strong>
                            </div>
                          </div>

                          {countdown && !isExited && (
                            <div className="w-full h-2 rounded-full bg-white/90 overflow-hidden border border-slate-200">
                              <div
                                className={`h-full transition-all ${
                                  isUrgent ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${countdown.progressPercent}%` }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <form
                      onSubmit={handleSaveB2cFromModal}
                      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs"
                    >
                      <h4 className="text-sm font-black text-[#0F2438]">
                        {selectedClient.b2cVisa
                          ? t('تحديث بيانات تأشيرة B2C وموعد المغادرة', 'Update B2C Visa & Exit Tracking')
                          : t('تسجيل وتفعيل تأشيرة B2C لهذا المسافر', 'Assign B2C Visa Tracking to Client')}
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('نوع تأشيرة B2C', 'B2C Visa Type')}
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'umrah_b2c' as B2cVisaType, label: t('عمرة B2C', 'Umrah B2C') },
                                { id: 'free_b2c' as B2cVisaType, label: t('B2C حرة', 'Free B2C') },
                              ]
                            ).map((vt) => (
                              <button
                                key={vt.id}
                                type="button"
                                onClick={() => setB2cDraftVisaType(vt.id)}
                                className={`py-2 px-3 rounded-xl border font-black transition cursor-pointer ${
                                  b2cDraftVisaType === vt.id
                                    ? 'bg-[#0F2438] text-[#E5C887] border-[#C6A052]'
                                    : 'bg-slate-50 text-slate-700 border-slate-300'
                                }`}
                              >
                                {vt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('تاريخ الدخول للسعودية', 'Saudi Entry Date')}
                          </label>
                          <input
                            type="date"
                            required
                            value={b2cDraftEntryDate}
                            onChange={(e) => setB2cDraftEntryDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('مدة الإقامة المحددة (بالأيام)', 'Authorized Stay Duration (Days)')}
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            {[15, 30, 80, 90].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setB2cDraftStayDays(d)}
                                className={`px-3 py-1.5 rounded-lg border font-black tabular-nums cursor-pointer transition ${
                                  b2cDraftStayDays === d
                                    ? 'bg-[#C6A052] text-[#0A1926] border-[#C6A052]'
                                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                {d} {t('يوم', 'd')}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={1}
                              max={365}
                              value={b2cDraftStayDays}
                              onChange={(e) =>
                                setB2cDraftStayDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))
                              }
                              className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0F2438] font-bold tabular-nums"
                            />
                            <span className="text-[11px] font-bold text-slate-500 tabular-nums ms-auto">
                              {t('تاريخ الخروج المتوقع:', 'Expected Exit:')}{' '}
                              <strong className="text-[#0F2438]">
                                {calculateExpectedExitDate(b2cDraftEntryDate, b2cDraftStayDays) || '—'}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-600 mb-1">
                            {t('ملاحظات تأشيرة B2C (اختياري)', 'B2C Notes (Optional)')}
                          </label>
                          <input
                            type="text"
                            value={b2cDraftNotes}
                            onChange={(e) => setB2cDraftNotes(e.target.value)}
                            placeholder={t('رقم الرحلة / المنفذ / ملاحظات المتابعة...', 'Flight no. / border port / notes...')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                          />
                        </div>
                      </div>

                      {b2cModalFeedback && (
                        <div
                          className={`p-2.5 rounded-xl border text-xs font-bold ${
                            b2cModalFeedback.ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-red-50 border-red-200 text-red-900'
                          }`}
                        >
                          {b2cModalFeedback.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSavingB2cModal}
                        className="min-h-[40px] px-5 py-2 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                      >
                        {isSavingB2cModal ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>{t('حفظ وتفعيل متابعة B2C', 'Save B2C Visa Record')}</span>
                      </button>
                    </form>
                  </div>
                )}

                {/* TAB 5: PRIVATE ADMIN NOTES & RECORD SECURITY */}
                {clientModalTab === 'private_notes' && (
                  <div className="space-y-4 text-xs">
                    {/* Quick Actions Bar — Private Notes Tab */}
                    <div className="bg-[#FAF8F2] border border-[#C6A052]/50 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-[#0F2438] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#C6A052]" />
                        <span>{t('إجراءات سريعة — الملاحظات والمتابعة', 'Quick Actions — Admin Notes')}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const stamp = `[${new Date().toISOString().slice(0, 10)}]: `;
                            setEditAdminPrivateNotes((prev) =>
                              prev.trim() ? `${prev.trimEnd()}\n${stamp}` : stamp
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black cursor-pointer transition"
                        >
                          {t('+ إدراج تاريخ اليوم', '+ Insert Today Date')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const orderCode =
                              selectedClient.orderCode || buildOrderCodeFromPhone(selectedClient.phone);
                            const summary = `${getTravelerDisplayNames(selectedClient).fullDisplayName} | ${orderCode} | ${formatPhoneForDisplay(selectedClient.phone)} | ${translateOrderStatus(normalizeOrderStatusValue(editOrderStatus), lang)}`;
                            void handleAdminCopyValue(`qa-summary-${selectedClient.phone}`, summary);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0F2438] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          {adminCopiedKey === `qa-summary-${selectedClient.phone}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{t('نسخ ملخص العميل', 'Copy Client Summary')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenClientChat(selectedClient.phone)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{t('فتح المحادثة الفورية', 'Open Live Chat')}</span>
                        </button>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveClientFolder}
                      className="bg-white border border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-sm font-black text-amber-950">
                          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>
                            {t(
                              'ملاحظات إدارية خاصة (لا يراها العميل إطلاقاً)',
                              'Private Admin Notes (Strictly Hidden from Client)'
                            )}
                          </span>
                        </label>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-black text-amber-900">
                          {t('سري للإدارة فقط', 'Internal Only')}
                        </span>
                      </div>

                      <textarea
                        rows={5}
                        value={editAdminPrivateNotes}
                        onChange={(e) => setEditAdminPrivateNotes(e.target.value)}
                        placeholder={t(
                          'سجّل هنا أي ملاحظات داخلية أو مدفوعات مالية أو تنبيهات متابعة خاصة بفريق العمل فقط...',
                          'Record internal team notes, payment balances, or reminders (never visible to the client)...'
                        )}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 text-[#0F2438] text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />

                      {folderSavedMsg && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                          {folderSavedMsg}
                        </div>
                      )}

                      <button
                        type="submit"
                        className="min-h-[40px] px-5 py-2 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                      >
                        <Save className="w-4 h-4" />
                        <span>{t('حفظ الملاحظات الخاصة', 'Save Private Notes')}</span>
                      </button>
                    </form>

                    {/* Account Audit & Delete Client Danger Zone */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
                      <h5 className="text-xs font-black text-[#0F2438]">
                        {t('ملخص سجل الحساب وإدارة السجل', 'Account Audit & Record Management')}
                      </h5>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <div>
                          <span className="text-slate-500 block">{t('تاريخ الإنشاء', 'Created')}</span>
                          <strong className="text-[#0F2438] tabular-nums">
                            {selectedClient.createdAt?.slice(0, 10) || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">{t('آخر تحديث', 'Updated')}</span>
                          <strong className="text-[#0F2438] tabular-nums">
                            {selectedClient.updatedAt?.slice(0, 10) || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">{t('الخدمة المطلوبة', 'Service')}</span>
                          <strong className="text-[#0F2438] truncate block">
                            {selectedClient.preferredVisaType || t('لم تُحدد', 'Not specified')}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">{t('الجلسات النشطة', 'Active Sessions')}</span>
                          <strong className="text-[#0F2438] tabular-nums">
                            {selectedClient.activeSessions?.length || 0}
                          </strong>
                        </div>
                      </div>

                      {canDeleteRecords && (
                        <div className="pt-3 border-t border-red-200 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-red-700">
                            {t(
                              'مسح حساب العميل بالكامل ومستنداته وطلباته من السحابة ليعاد تسجيله كعميل جديد عند الدخول القادم',
                              'Permanently wipe client account, docs & orders so re-login creates a brand-new account'
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPermanentDeleteTarget(selectedClient)}
                            data-testid="modal-body-delete-account-btn"
                            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                          >
                            <span>{t('🗑️ حذف الحساب نهائياً', '🗑️ Delete Account')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: MESSAGES, INCOMING RECEIPTS & ACCOUNT OTP ACTIVATIONS          */}
        {/* ===================================================================== */}
        {activeTab === 'messages_otp' && (canActivateOtp || canManageClients) && (
          <div className="space-y-5">
            {/* Section A: Pending OTP Accounts & Quick WhatsApp/Instant Activation */}
            {canActivateOtp && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {t('تفعيل الحسابات وأكواد الـ OTP', 'Account Activations & OTP Queue')}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                          pendingCount > 0
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {t(`${pendingCount} بانتظار التفعيل`, `${pendingCount} pending`)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t(
                        'صلاحية كود OTP 24 ساعة بالأرقام فقط (0-9)، ويمكنك إرساله عبر واتساب أو تفعيل الحساب فوراً بدون كود.',
                        'Numeric 6-digit OTPs valid for 24h. Send via WhatsApp or activate accounts instantaneously.'
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAllOtpClients((prev) => !prev)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-bold cursor-pointer transition"
                  >
                    {showAllOtpClients
                      ? t(`عرض المنتظرين فقط (${pendingCount})`, `Pending Only (${pendingCount})`)
                      : t(`عرض كل العملاء (${travelers.length})`, `Show All Clients (${travelers.length})`)}
                  </button>
                </div>

                {otpQueueClients.length === 0 ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center text-xs font-bold text-emerald-900">
                    {t(
                      'جميع الحسابات المسجلة مفعّلة وموثقة حالياً ✓',
                      'All registered traveler accounts are currently verified ✓'
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {otpQueueClients.map((client) => {
                      const displayName = getTravelerDisplayNames(client).fullDisplayName;
                      const clientVerified = isClientAccountVerified(client);
                      return (
                        <div
                          key={client.phone}
                          className={`rounded-2xl border p-4 space-y-3 ${
                            clientVerified
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-orange-50/60 border-orange-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-sm font-black text-[#0F2438] block">
                                {displayName}
                              </span>
                              <span className="text-xs text-slate-600 tabular-nums" dir="ltr">
                                {formatPhoneForDisplay(client.phone)} · +{client.phoneNormalized || normalizePhone(client.phone)}
                              </span>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-black border shrink-0 ${
                                clientVerified
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                  : 'bg-orange-100 text-orange-900 border-orange-300'
                              }`}
                            >
                              {clientVerified
                                ? t('✅ موثق', '✅ Verified')
                                : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                            </span>
                          </div>

                          <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-600">
                              {t('كود التوثيق:', 'Verification Code:')}
                            </span>
                            <span className="font-black text-[#0284C7] text-sm tracking-widest tabular-nums">
                              {client.otp}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-1.5 truncate" dir="ltr">
                            {buildActivationMagicLink(client.phone, client.otp, displayName)}
                          </div>

                          {!clientVerified ? (
                            <button
                              type="button"
                              disabled={togglingVerifyPhone === client.phone}
                              onClick={() => void handleAdminInstantActivate(client)}
                              className="w-full min-h-[42px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A052] via-emerald-600 to-emerald-700 hover:brightness-105 disabled:opacity-60 text-white border border-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.99] cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التوثيق...', 'Verifying...')
                                  : t('✅ توثيق وتفعيل هذا الحساب بيدي', '✅ Verify & Activate This Account')}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={togglingVerifyPhone === client.phone}
                              onClick={() => void handleAdminRevertUnverified(client)}
                              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <span>
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التحديث...', 'Updating...')
                                  : t('↩️ تحويل هذا الحساب إلى غير موثق', '↩️ Revert Account to Unverified')}
                              </span>
                            </button>
                          )}

                          {(() => {
                            const phoneDigits =
                              client.phoneNormalized || normalizePhone(client.phone);
                            const activationMsg = buildAdminForwardActivationMessage(
                              displayName,
                              client.phone,
                              client.otp,
                              lang
                            );
                            const smsUrl = buildSmsSendUrl(phoneDigits, activationMsg);

                            return (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopyActivationMsg(client)}
                                  className="min-h-[38px] px-3 py-1.5 bg-[#0F2438] hover:bg-[#163B65] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                                >
                                  {copiedPhone === client.phone ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      <span>{t('تم النسخ!', 'Copied!')}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 text-[#E5C887] shrink-0" />
                                      <span>
                                        {t('نسخ رسالة التفعيل 📋', 'Copy Activation Message 📋')}
                                      </span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleSendVerificationWhatsApp(client)}
                                  className="min-h-[38px] px-3 py-1.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                                >
                                  <Send className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t('📲 إرسال الكود واتساب', '📲 WhatsApp Code')}</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={sendingVerifyNotifPhone === client.phone}
                                  onClick={() => void handleSendVerificationAppPush(client)}
                                  className="sm:col-span-2 min-h-[38px] px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                                >
                                  <Bell className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {sendingVerifyNotifPhone === client.phone
                                      ? t('جاري الإرسال...', 'Sending...')
                                      : t('🔔 إرسال الكود أوتوماتيك للتطبيق', '🔔 Push Code to App')}
                                  </span>
                                </button>

                                <a
                                  href={smsUrl}
                                  className="sm:col-span-2 min-h-[38px] px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                                >
                                  <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {t(
                                      'إرسال الكود عبر رسالة نصية (SMS) 📱',
                                      'Send OTP via SMS 📱'
                                    )}
                                  </span>
                                </a>
                              </div>
                            );
                          })()}

                          {verifyActionFeedback?.phone === client.phone && (
                            <div
                              className={`rounded-xl border px-3 py-2 text-[11px] font-bold ${
                                verifyActionFeedback.ok
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-red-50 border-red-200 text-red-900'
                              }`}
                            >
                              {verifyActionFeedback.text}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Section B: Client Notes, Preferred Services & Uploaded Payment Receipts */}
            {canManageClients && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                    {t(
                      `الرسائل، نوع الطلبات، وإيصالات الدفع الواردة (${clientMessagesAndReceipts.length})`,
                      `Client Notes, Visa Requests & Payment Receipts (${clientMessagesAndReceipts.length})`
                    )}
                  </h3>
                </div>

                {clientMessagesAndReceipts.length === 0 ? (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500">
                    {t(
                      'لا توجد ملاحظات أو إيصالات دفع واردة حتى الآن.',
                      'No incoming client messages or payment receipts yet.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {clientMessagesAndReceipts.map((client) => {
                      const receipts = (client.documents || []).filter((d) => d.docType === 'receipt');
                      const displayName = getTravelerDisplayNames(client).fullDisplayName;
                      const clientVerified = isClientAccountVerified(client);
                      return (
                        <div
                          key={client.phone}
                          className={`border rounded-xl p-3.5 space-y-2.5 ${
                            clientVerified
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-orange-50/50 border-orange-200'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs sm:text-sm font-black text-[#0F2438]">
                                  {displayName}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-black border ${
                                    clientVerified
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-orange-100 border-orange-300 text-orange-900'
                                  }`}
                                >
                                  {clientVerified
                                    ? t('✅ موثق', '✅ Verified')
                                    : t('⚠️ غير موثق / غير مفعل', '⚠️ Unverified')}
                                </span>
                                <span className="text-[11px] font-bold text-slate-500 tabular-nums" dir="ltr">
                                  {formatPhoneForDisplay(client.phone)}
                                </span>
                                {client.preferredVisaType && (
                                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10.5px] font-bold text-[#0284C7]">
                                    {client.preferredVisaType}
                                  </span>
                                )}
                                {receipts.length > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-200 text-[10.5px] font-black text-emerald-900">
                                    {t(`إيصال دفع مرفق (${receipts.length})`, `Payment Receipt (${receipts.length})`)}
                                  </span>
                                )}
                              </div>
                              {client.adminNotes && (
                                <p className="text-xs text-slate-700 leading-relaxed">
                                  {client.adminNotes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDirectWhatsAppChat(client)}
                                className="px-3 py-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#128C7E] text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>{t('رد واتساب', 'WhatsApp Reply')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenClientFromAnyTab(client.phone)}
                                className="px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center gap-1 cursor-pointer"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>{t('فتح الملف', 'Open Folder')}</span>
                              </button>
                            </div>
                          </div>

                          {canActivateOtp && !clientVerified && (
                            <div className="pt-2 border-t border-orange-200/80 space-y-2">
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={() => void handleAdminInstantActivate(client)}
                                className="w-full sm:w-auto px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer transition shadow-xs"
                              >
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التوثيق...', 'Verifying...')
                                  : t('✅ توثيق وتفعيل هذا الحساب بيدي', '✅ Verify & Activate This Account')}
                              </button>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleSendVerificationWhatsApp(client)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black cursor-pointer transition"
                                >
                                  {t('📲 إرسال الكود واتساب', '📲 WhatsApp Code')}
                                </button>
                                <button
                                  type="button"
                                  disabled={sendingVerifyNotifPhone === client.phone}
                                  onClick={() => void handleSendVerificationAppPush(client)}
                                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-black cursor-pointer transition"
                                >
                                  {sendingVerifyNotifPhone === client.phone
                                    ? t('جاري الإرسال...', 'Sending...')
                                    : t('🔔 إشعار التطبيق', '🔔 App Push')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSendVerificationSms(client)}
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer transition"
                                >
                                  {t('📱 SMS', '📱 SMS')}
                                </button>
                              </div>
                            </div>
                          )}

                          {canActivateOtp && clientVerified && (
                            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={togglingVerifyPhone === client.phone}
                                onClick={() => void handleAdminRevertUnverified(client)}
                                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-60 border border-amber-300 text-amber-900 text-[11px] font-black cursor-pointer transition"
                              >
                                {togglingVerifyPhone === client.phone
                                  ? t('جاري التحديث...', 'Updating...')
                                  : t('↩️ تحويل هذا الحساب إلى غير موثق', '↩️ Revert Account to Unverified')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Section C: Quick Add Client Form */}
            <form
              onSubmit={handleAdminAddClient}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#0F2438]">
                <UserPlus className="w-4 h-4 text-[#C6A052]" />
                <span>
                  {t(
                    'إضافة عميل جديد وتوليد كود OTP ورابط تفعيل مباشر',
                    'Add Client & Generate OTP + Magic Activation Link'
                  )}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  required
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  placeholder={t('الاسم الأول', 'First Name')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0F2438]"
                />
                <input
                  type="text"
                  required
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  placeholder={t('الاسم الأخير', 'Last Name')}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0F2438]"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  dir="ltr"
                  value={newPhone}
                  onChange={(e) => setNewPhone(digitsOnly(e.target.value, 20))}
                  placeholder="01012345678"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0F2438] tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2.5 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer"
                >
                  {t('إضافة وتوليد OTP', 'Add & Generate OTP')}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: ADS, ANNOUNCEMENTS & OFFERS MANAGER (SAFE LOCK PROTECTED)      */}
        {/* ===================================================================== */}
        {activeTab === 'ads' && canEditContent && (
          <div className="space-y-5">
            <SafeLockBanner
              scopeLabelAr="إدارة الإعلانات والعروض"
              scopeLabelEn="Ads & Offers Manager"
            />

            <fieldset disabled={!isEditUnlocked} className="space-y-5 disabled:opacity-65">
              <div className="bg-gradient-to-l from-[#0F2438] to-[#163B65] text-white rounded-2xl p-4 sm:p-5 border border-[#C6A052]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-white">
                    {t('📢 بطاقات العروض والباقات السياحية بالصفحة الرئيسية', '📢 Homepage Promotional Offers & Packages')}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {t(
                      `عدد العروض المسجلة حالياً: ${liveSiteConfig.promoOffers?.length || 0} — أضف أو عدّل أو أوقف أي عرض لحظياً`,
                      `Currently configured offers: ${liveSiteConfig.promoOffers?.length || 0} — add, edit, or pause live offers anytime`
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openOuterAdsModal}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span>{t('فتح مدير العروض والبانرات', 'Open Offers & Banners Manager')}</span>
                </button>
              </div>

              <form onSubmit={handleSaveAdsAndOffers} className="space-y-5">
                {/* Promotional Announcement Banner Manager */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {t(
                          'شريط الإعلانات والعروض الترويجية أعلى الموقع',
                          'Top Promotional Ads & Urgent Alert Banner'
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {t(
                          'يظهر أعلى شريط التنقل لجميع زوار المنصة عند تفعيله',
                          'Displayed at the top of the platform for all visitors when enabled'
                        )}
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={siteDraft.announcementEnabled}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({
                            ...prev,
                            announcementEnabled: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-[#0F2438] cursor-pointer"
                      />
                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-lg ${
                          siteDraft.announcementEnabled
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {siteDraft.announcementEnabled
                          ? t('مفعّل (ON)', 'Enabled (ON)')
                          : t('متوقف (OFF)', 'Disabled (OFF)')}
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'gold',
                          label: t('عرض ذهبي مميز', 'Gold Promo'),
                          cls: 'bg-[#C6A052] text-[#0A1926]',
                        },
                        {
                          id: 'red',
                          label: t('تنبيه عاجل أحمر', 'Red Urgent Alert'),
                          cls: 'bg-red-700 text-white',
                        },
                        {
                          id: 'green',
                          label: t('إشعار أخضر', 'Green Info'),
                          cls: 'bg-emerald-700 text-white',
                        },
                      ] as { id: AnnouncementStyle; label: string; cls: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setSiteDraft((prev) => ({ ...prev, announcementStyle: opt.id }))
                        }
                        className={`px-3 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${opt.cls} ${
                          siteDraft.announcementStyle === opt.id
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
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('نص الإعلان / العرض (عربي)', 'Ad / Offer Text (Arabic)')}
                      </label>
                      <input
                        type="text"
                        value={siteDraft.announcementTextAr}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({
                            ...prev,
                            announcementTextAr: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('نص الإعلان / العرض (إنجليزي)', 'Ad / Offer Text (English)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={siteDraft.announcementTextEn}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({
                            ...prev,
                            announcementTextEn: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                  </div>

                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-black text-center flex items-center justify-center gap-2 ${
                      siteDraft.announcementStyle === 'red'
                        ? 'bg-red-700 text-white'
                        : siteDraft.announcementStyle === 'green'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#C6A052] text-[#0A1926]'
                    }`}
                  >
                    {siteDraft.announcementStyle === 'red' ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Megaphone className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {lang === 'en'
                        ? siteDraft.announcementTextEn || DEFAULT_SITE_CONFIG.announcementTextEn
                        : siteDraft.announcementTextAr || DEFAULT_SITE_CONFIG.announcementTextAr}
                    </span>
                  </div>
                </div>

                {/* Featured Hero Promotional Headline */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
                  <h4 className="text-sm font-black text-[#0F2438]">
                    {t('العنوان الترويجي البارز في الصفحة الرئيسية', 'Featured Home Hero Subtitle')}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('العنوان الفرعي (عربي)', 'Featured Hero Subtitle (Arabic)')}
                      </label>
                      <input
                        type="text"
                        value={siteDraft.heroHighlightAr}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({ ...prev, heroHighlightAr: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('العنوان الفرعي (إنجليزي)', 'Featured Hero Subtitle (English)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={siteDraft.heroHighlightEn}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({ ...prev, heroHighlightEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {contentSavedMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                      {contentSavedMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      type="submit"
                      className="min-h-[42px] px-5 py-2.5 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{t('حفظ ونشر الإعلانات والعروض', 'Save & Publish Ads & Offers')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetSiteContent}
                      className="min-h-[42px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t('استعادة القيم الافتراضية', 'Reset Defaults')}</span>
                    </button>
                  </div>
                </div>
              </form>
            </fieldset>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3.4: DOCUMENT MONITOR & HISTORICAL AUDIT LOG                      */}
        {/* ===================================================================== */}
        {activeTab === 'doc_monitor' && canManageClients && (
          <DocumentMonitorPanel
            travelers={travelers}
            reviewerName={session?.name || 'المدير العام'}
            onRefreshTravelers={loadTravelers}
            onOpenClientDocs={(phone) => handleOpenClientFromAnyTab(phone, 'documents')}
            onPreviewImage={(label, dataUrl, downloadName) =>
              setPreviewDocImage({ label, dataUrl, downloadName })
            }
          />
        )}

        {/* ===================================================================== */}
        {/* TAB 3.5: EXECUTIVE REPORTS (6-MONTH ORDER TRENDS & COMPLETED VISAS)  */}
        {/* ===================================================================== */}
        {activeTab === 'reports' && canManageClients && (
          <AdminReportsPanel
            travelers={travelers}
            onFilterClientsByTier={(tier) => {
              setActiveTab('individuals');
              setSelectedClientPhone(null);
              handleKpiFilterClick(
                tier === 'vip'
                  ? 'tier_vip'
                  : tier === 'new'
                  ? 'tier_new'
                  : 'tier_delayed'
              );
            }}
          />
        )}

        {/* ===================================================================== */}
        {/* TAB 3.6: EXECUTION STAFF PERFORMANCE & LINKED AUDIT LOG KPIs          */}
        {/* ===================================================================== */}
        {activeTab === 'staff_performance' && canManageClients && (
          <StaffPerformancePanel
            travelers={travelers}
            subAdmins={subAdmins}
            chatMessagesByPhone={chatMessagesByPhone}
            onOpenClientFolder={handleOpenClientFromAnyTab}
            onOpenDocMonitor={() => {
              setSelectedClientPhone(null);
              setActiveTab('doc_monitor');
            }}
          />
        )}

        {/* ===================================================================== */}
        {/* TAB 4: SERVICES, CMS, STORAGE MONITOR & ADMIN SETTINGS                */}
        {/* ===================================================================== */}
        {activeTab === 'settings' && (
          <div className="space-y-5">
            <SafeLockBanner
              scopeLabelAr="الخدمات، الأسعار، والإعدادات"
              scopeLabelEn="Services, Pricing & Settings"
            />

            {/* 1. Live Site Editor & Services/CMS Overrides */}
            {canEditContent && (
              <fieldset disabled={!isEditUnlocked} className="space-y-5 disabled:opacity-65">
                <div className="bg-white border-2 border-[#C6A052]/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                      {t(
                        'تعديل الخدمات والأسعار والمحتوى مباشرة (Live Site Editor)',
                        'Live Services, Pricing & Inline Site Editor'
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {t(
                        'تعديل أي خدمة أو سعر أو وصف أو إضافة عروض جديدة مباشرة على صفحات الموقع.',
                        'Edit service titles, prices, descriptions, or add new items directly in place.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminMode('live_editor')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center gap-2 transition cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{t('فتح وضع التعديل المباشر الآن', 'Open Live Site Editor')}</span>
                  </button>
                </div>

                {/* Contact & Working Hours Form */}
                <form
                  onSubmit={handleSaveSettingsConfig}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                >
                  <h4 className="text-sm font-black text-[#0F2438]">
                    {t('إعدادات الهاتف وساعات العمل الرسمية', 'Official Contact Phone & Working Hours')}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('رقم الهاتف والواتساب الرسمي', 'Contact Phone / WhatsApp')}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        dir="ltr"
                        value={siteDraft.phoneNumber}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({
                            ...prev,
                            phoneNumber: digitsOnly(e.target.value, 20),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('ساعات العمل (عربي)', 'Working Hours (Arabic)')}
                      </label>
                      <input
                        type="text"
                        value={siteDraft.workingHoursAr}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({ ...prev, workingHoursAr: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('ساعات العمل (إنجليزي)', 'Working Hours (English)')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={siteDraft.workingHoursEn}
                        onChange={(e) =>
                          setSiteDraft((prev) => ({ ...prev, workingHoursEn: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438]"
                      />
                    </div>
                  </div>

                  {settingsSavedMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                      {settingsSavedMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{t('حفظ بيانات التواصل', 'Save Contact Info')}</span>
                  </button>
                </form>

                {/* Flexible Multi-Account Google Drive Web App Cloud Storage Settings */}
                <form
                  onSubmit={handleSaveDriveStorageConfig}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4.5 h-4.5 text-[#0284C7] shrink-0" />
                      <div>
                        <h4 className="text-sm font-black text-[#0F2438]">
                          {t(
                            'إعدادات التخزين السحابي المرن (Google Drive Web App)',
                            'Flexible Cloud Storage Endpoints (Google Drive Web App)'
                          )}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          {t(
                            'أدر رابط Google Drive الأساسي أو أضف حسابات Drive إضافية للتوزيع والنسخ الاحتياطي وتفادي امتلاء المساحة.',
                            'Configure your primary Google Drive Web App endpoint and add secondary Drive accounts for capacity scaling & automatic failover.'
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft((prev) => ({
                          ...prev,
                          primaryDriveWebAppUrl: DEFAULT_PRIMARY_DRIVE_WEBAPP_URL,
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('استعادة الرابط الأساسي الافتراضي', 'Restore Default URL')}</span>
                    </button>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <label className="block font-bold text-slate-700">
                      {t(
                        'رابط Google Drive Web App الأساسي (Primary Endpoint)',
                        'Primary Google Drive Web App URL'
                      )}
                    </label>
                    <input
                      type="url"
                      required
                      dir="ltr"
                      value={siteDraft.primaryDriveWebAppUrl}
                      onChange={(e) =>
                        setSiteDraft((prev) => ({
                          ...prev,
                          primaryDriveWebAppUrl: e.target.value,
                        }))
                      }
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-[#0F2438] text-xs font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  {/* Secondary / Multi-Account Google Drive Endpoints */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#0F2438]">
                        {t(
                          `حسابات Drive الإضافية / الاحتياطية (${siteDraft.additionalDriveWebApps?.length || 0})`,
                          `Secondary / Backup Drive Endpoints (${siteDraft.additionalDriveWebApps?.length || 0})`
                        )}
                      </span>
                    </div>

                    {(siteDraft.additionalDriveWebApps?.length || 0) > 0 && (
                      <div className="space-y-2">
                        {(siteDraft.additionalDriveWebApps || []).map((ep) => (
                          <div
                            key={ep.id}
                            className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-black text-[#0F2438]">{ep.label}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                    ep.enabled
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-slate-100 border-slate-200 text-slate-500'
                                  }`}
                                >
                                  {ep.enabled ? t('نشط', 'Active') : t('معطل', 'Disabled')}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-slate-500 truncate" dir="ltr">
                                {ep.url}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <select
                                value={ep.scope}
                                onChange={(e) =>
                                  handleChangeDriveEndpointScope(
                                    ep.id,
                                    e.target.value as DriveEndpointScope
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-[#0F2438]"
                              >
                                <option value="all">
                                  {t('الكل (تخزين احتياطي وتوزيع)', 'All Files (Failover)')}
                                </option>
                                <option value="client_docs">
                                  {t('مستندات العملاء فقط', 'Client Docs Only')}
                                </option>
                                <option value="admin_deliverables">
                                  {t('مستندات التنفيذ فقط (PDF)', 'Admin Deliverables Only')}
                                </option>
                              </select>

                              <button
                                type="button"
                                onClick={() => handleToggleDriveEndpoint(ep.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  ep.enabled
                                    ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                {ep.enabled ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable')}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteDriveEndpoint(ep.id)}
                                aria-label={t('حذف الحساب', 'Remove Endpoint')}
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Form to Add New Google Drive Account */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                      <input
                        type="text"
                        value={newDriveLabel}
                        onChange={(e) => setNewDriveLabel(e.target.value)}
                        placeholder={t('اسم الحساب (مثل: Drive 2)', 'Label (e.g. Drive 2)')}
                        className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
                      />
                      <input
                        type="url"
                        dir="ltr"
                        value={newDriveUrl}
                        onChange={(e) => setNewDriveUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0F2438]"
                      />
                      <select
                        value={newDriveScope}
                        onChange={(e) => setNewDriveScope(e.target.value as DriveEndpointScope)}
                        className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0F2438]"
                      >
                        <option value="all">{t('الكل (احتياطي وتوزيع)', 'All Files')}</option>
                        <option value="client_docs">{t('مستندات العملاء فقط', 'Client Docs')}</option>
                        <option value="admin_deliverables">
                          {t('مستندات التنفيذ (PDF)', 'Admin Deliverables')}
                        </option>
                      </select>
                      <button
                        type="button"
                        onClick={handleAddSecondaryDriveEndpoint}
                        className="sm:col-span-2 min-h-[38px] px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('إضافة', 'Add')}</span>
                      </button>
                    </div>
                  </div>

                  {driveErrorMsg && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800">
                      {driveErrorMsg}
                    </div>
                  )}

                  {driveSavedMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                      {driveSavedMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{t('حفظ روابط التخزين السحابي', 'Save Cloud Storage Settings')}</span>
                  </button>
                </form>

                {/* Persistent Gemini AI API Key Settings (Firestore site_config/general) */}
                <form
                  onSubmit={handleSaveGeminiApiKey}
                  className="bg-white border-2 border-indigo-200/90 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4.5 h-4.5 text-indigo-600 shrink-0" />
                      <div>
                        <h4 className="text-sm font-black text-[#0F2438]">
                          {t(
                            'مفتاح الذكاء الاصطناعي (Gemini API Key) ✨',
                            'Gemini AI API Key (Gemini API Key) ✨'
                          )}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          {t(
                            'يُحفظ هذا المفتاح بشكل دائم في قاعدة البيانات (Firestore) لقراءة جوازات السفر وفحص جودة المستندات بـ gemini-3.8-flash تلقائياً عبر الموقع وتطبيق الأندرويد.',
                            'Permanently stored in Firestore (site_config/general) so Smart Passport Reader & clarity checks (gemini-3.8-flash) stay active across Web, GitHub Pages, and Android.'
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${
                        liveSiteConfig.geminiApiKey
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {liveSiteConfig.geminiApiKey
                        ? t('مفعّل ومحفوظ سحابياً ✅', 'Active in Cloud ✅')
                        : t('غير مهيأ بعد', 'Not Configured')}
                    </span>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <label className="block font-bold text-slate-700">
                      {t(
                        'مفتاح الذكاء الاصطناعي (Gemini API Key) ✨',
                        'Gemini API Key ✨'
                      )}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type={showGeminiKeyPlain ? 'text' : 'password'}
                        dir="ltr"
                        value={geminiKeyInput}
                        onChange={(e) => {
                          geminiKeyDirtyRef.current = true;
                          setGeminiKeyInput(e.target.value);
                        }}
                        placeholder="AIzaSy..."
                        className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-[#0F2438] text-xs font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGeminiKeyPlain((v) => !v)}
                        className="px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        aria-label={showGeminiKeyPlain ? t('إخفاء المفتاح', 'Hide key') : t('إظهار المفتاح', 'Show key')}
                      >
                        {showGeminiKeyPlain ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {geminiKeyFeedback && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-bold ${
                        geminiKeyFeedback.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {geminiKeyFeedback.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSavingGeminiKey}
                    className="min-h-[42px] px-4 py-2 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {isSavingGeminiKey ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      {isSavingGeminiKey
                        ? t('جاري الحفظ والتفعيل...', 'Saving & Activating...')
                        : t(
                            'حفظ المفتاح وتفعيل الذكاء الاصطناعي',
                            'Save Key & Activate AI'
                          )}
                    </span>
                  </button>
                </form>

                {/* Firebase Cloud Messaging (FCM) Web Push VAPID Key & Diagnostics */}
                <form
                  onSubmit={handleSaveFcmSettings}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BellRing className="w-4.5 h-4.5 text-[#C6A052] shrink-0" />
                      <div>
                        <h4 className="text-sm font-black text-[#0F2438]">
                          {t(
                            'إعدادات إشعارات الدفع الفورية (Firebase Cloud Messaging - FCM)',
                            'Push Notifications Configuration (Firebase Cloud Messaging - FCM)'
                          )}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          {t(
                            'أضف مفتاح Web Push VAPID Key (اختياري) من لوحة Firebase Project Settings → Cloud Messaging، واختبر الإشعارات على جهازك.',
                            'Optionally configure your Web Push VAPID Key from Firebase Cloud Messaging and send a test alert.'
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <label className="block font-bold text-slate-700">
                      {t('مفتاح Web Push VAPID Key (اختياري)', 'FCM Web Push VAPID Key (Optional)')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={siteDraft.fcmVapidKey || ''}
                      onChange={(e) =>
                        setSiteDraft((prev) => ({
                          ...prev,
                          fcmVapidKey: e.target.value,
                        }))
                      }
                      placeholder="B..."
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-[#0F2438] text-xs font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  {fcmSavedMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                      {fcmSavedMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-2 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{t('حفظ مفتاح الإشعارات', 'Save Push Key')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isTestingPush}
                      onClick={() => void handleTestAdminPush()}
                      className="min-h-[40px] px-4 py-2 bg-[#C6A052] hover:bg-[#d4b063] disabled:opacity-60 text-[#0A1926] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {isTestingPush ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <BellRing className="w-4 h-4" />
                      )}
                      <span>{t('اختبار الإشعار والصوت 🔊', 'Test Alert & Sound 🔊')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isTestingWorkerPush}
                      onClick={() => void handleTestCloudflareWorkerPush()}
                      className="min-h-[40px] px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                    >
                      {isTestingWorkerPush ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>
                        {t(
                          'اختبار إرسال الخلفية عبر Cloudflare Worker 🚀',
                          'Test Background Worker Push 🚀'
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Push Diagnostic Panel (Push Log) */}
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#0284C7] shrink-0" />
                        <h5 className="text-xs font-black text-[#0F2438]">
                          {t(
                            'سجل تشخيص الإشعارات الفورية (Push Diagnostic Log)',
                            'Push Notifications Diagnostic Log'
                          )}
                        </h5>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleRefreshNativeBridgeToken()}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-[#0F2438] flex items-center gap-1 cursor-pointer transition"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{t('تحديث ومزامنة التوكن', 'Refresh & Sync Token')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {/* Android Native Bridge Token Status */}
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-600">
                            {t('حالة Android FCM Token:', 'Android FCM Token Status:')}
                          </span>
                          {nativeBridgeToken ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-black">
                              {t('متصل ✅', 'Connected ✅')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-black">
                              {isRunningInApp()
                                ? t('بانتظار الجسر ⏳', 'Waiting Bridge ⏳')
                                : t('غير متصل (متصفح ويب)', 'Not in Android App')}
                            </span>
                          )}
                        </div>
                        <div
                          dir="ltr"
                          className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 truncate"
                        >
                          {nativeBridgeToken
                            ? `${nativeBridgeToken.slice(0, 18)}...${nativeBridgeToken.slice(-12)}`
                            : t('لا يوجد توكن جسر أندرويد نشط', 'No active AndroidBridge token')}
                        </div>
                      </div>

                      {/* Firestore settings/notifications -> adminFcmTokens Status */}
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-600">
                            {t('سجل الإدارة (settings/notifications):', 'Firestore adminFcmTokens:')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                              adminCloudTokens.length > 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {adminCloudTokens.length > 0
                              ? t(`${adminCloudTokens.length} توكن محفوظ ✅`, `${adminCloudTokens.length} Saved ✅`)
                              : t('0 توكن ⚠️', '0 Tokens ⚠️')}
                          </span>
                        </div>
                        <div
                          dir="ltr"
                          className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 truncate"
                        >
                          {adminCloudTokens.length > 0
                            ? `${adminCloudTokens[0].slice(0, 18)}...${adminCloudTokens[0].slice(-12)}`
                            : t('سيُحفظ تلقائياً عند دخول الإدارة من التطبيق', 'Auto-saved on Admin launch')}
                        </div>
                      </div>
                    </div>

                    {/* Latest Cloudflare Worker Dispatch Response */}
                    <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black text-[#0F2438]">
                          {t(
                            'نتيجة آخر محاولة إرسال (Cloudflare Worker Response):',
                            'Latest Server Dispatch (Cloudflare Worker Response):'
                          )}
                        </span>
                        {lastPushLog ? (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                              lastPushLog.outcome === 'sent'
                                ? 'bg-emerald-100 text-emerald-800'
                                : lastPushLog.outcome === 'partial'
                                ? 'bg-amber-100 text-amber-800'
                                : lastPushLog.outcome === 'no_tokens'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {lastPushLog.outcome === 'sent'
                              ? t(`تم الإرسال ✅ (${lastPushLog.okCount}/${lastPushLog.tokenCount})`, `Sent ✅ (${lastPushLog.okCount}/${lastPushLog.tokenCount})`)
                              : lastPushLog.outcome === 'partial'
                              ? t(`إرسال جزئي ⚠️ (${lastPushLog.okCount}/${lastPushLog.tokenCount})`, `Partial ⚠️ (${lastPushLog.okCount}/${lastPushLog.tokenCount})`)
                              : lastPushLog.outcome === 'no_tokens'
                              ? t('لا يوجد توكن مستلم ⚠️', 'No Recipient Tokens ⚠️')
                              : t(`فشل الإرسال ❌ (${lastPushLog.failCount})`, `Failed ❌ (${lastPushLog.failCount})`)}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
                            {t('بانتظار أول عملية إرسال', 'No push dispatched yet')}
                          </span>
                        )}
                      </div>

                      {lastPushLog ? (
                        <div className="space-y-1.5 text-[11px]">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                            <span>
                              <strong>{t('المستلم:', 'Target:')}</strong>{' '}
                              {lastPushLog.targetRole === 'admin'
                                ? t('الإدارة', 'Admin')
                                : `${t('عميل', 'Client')} (${lastPushLog.targetPhone || '-'})`}
                            </span>
                            <span>
                              <strong>{t('الحالة:', 'HTTP:')}</strong>{' '}
                              <span dir="ltr" className="font-mono">
                                {lastPushLog.lastStatus ?? lastPushLog.statusText}
                              </span>
                            </span>
                            <span>
                              <strong>{t('الوقت:', 'Time:')}</strong>{' '}
                              {new Date(lastPushLog.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                            </span>
                          </div>
                          <div className="text-slate-700 font-bold truncate">
                            {lastPushLog.title}
                          </div>
                          <pre
                            dir="ltr"
                            className="p-2 rounded-lg bg-slate-900 text-emerald-300 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all"
                          >
                            {lastPushLog.responseBody}
                          </pre>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          {t(
                            'أرسل رسالة محادثة أو ارفع مستنداً أو اضغط زر «اختبار إرسال الخلفية عبر Cloudflare Worker» لعرض استجابة السيرفر هنا.',
                            'Send a chat message, upload a file, or click "Test Background Worker Push" to inspect the server response.'
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </form>

                {/* Saved Live CMS Overrides, Custom Items & Deleted Blocks */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-black text-[#0F2438]">
                        {t('سجل تعديلات الخدمات والنصوص والبنود المضافة', 'Services & Live CMS Overrides')}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {t(
                          `النصوص المعدلة: ${overrideTextCount} • البنود المضافة: ${cmsState.customItems.length} • العناصر المحذوفة: ${cmsState.deletedKeys.length}`,
                          `Edited texts: ${overrideTextCount} · Added items: ${cmsState.customItems.length} · Deleted blocks: ${cmsState.deletedKeys.length}`
                        )}
                      </p>
                    </div>

                    {(overrideTextCount > 0 ||
                      cmsState.customItems.length > 0 ||
                      cmsState.deletedKeys.length > 0) &&
                      (confirmResetCms ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              resetAllCmsOverrides();
                              setConfirmResetCms(false);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {t('تأكيد تصفير كل التعديلات', 'Confirm Reset All')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetCms(false)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            {t('إلغاء', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmResetCms(true)}
                          className="px-3 py-1.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('استعادة كل المحتوى الأصلي', 'Reset All Inline Edits')}</span>
                        </button>
                      ))}
                  </div>

                  {cmsState.deletedKeys.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                      <span className="text-xs font-bold text-amber-900 block">
                        {t('عناصر محذوفة من الموقع (يمكنك استرجاعها):', 'Deleted Site Elements (Restore Anytime):')}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {cmsState.deletedKeys.map((dk) => (
                          <button
                            key={dk}
                            type="button"
                            onClick={() => restoreCmsElement(dk)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-[#0F2438] hover:bg-amber-100 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t(`استرجاع (${dk})`, `Restore (${dk})`)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {cmsState.customItems.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-600 block">
                        {t('الخدمات والعروض المضافة:', 'Custom Added Services & Offers:')}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {cmsState.customItems.map((it) => (
                          <div
                            key={it.id}
                            className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-black text-[#0F2438] block truncate">
                                {lang === 'en' ? it.titleEn : it.titleAr}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {it.priceOfferAr || it.badgeAr || it.gridId}
                              </span>
                            </div>
                            {canDeleteRecords && (
                              <button
                                type="button"
                                onClick={() => deleteCmsCustomItem(it.id)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                                aria-label={t('حذف البند', 'Delete Item')}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </fieldset>
            )}

            {/* 2. Storage Monitor & Smart Cleanup Card (15 GB Google Drive Free Quota) */}
            {(isSuperAdmin || canManageClients) && (
              <div
                className={`bg-white rounded-2xl p-4 sm:p-5 border-2 shadow-xs space-y-4 ${
                  storageStats.isNearLimit ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        storageStats.isNearLimit
                          ? 'bg-red-600 text-white'
                          : 'bg-[#0F2438] text-[#E5C887]'
                      }`}
                    >
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                          {t(
                            'مراقبة مساحة الملفات (من أصل 15 جيجابايت - Google Drive)',
                            'Storage Monitor (15 GB Google Drive Free Limit)'
                          )}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                            storageStats.isNearLimit
                              ? 'bg-red-100 text-red-800 border border-red-300'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {storageStats.usagePercent}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                        {t(
                          `المساحة المستخدمة حالياً: ${formatStorageSize(storageStats.usedBytes)} من أصل 15 جيجابايت · إجمالي الملفات: ${storageStats.totalFilesCount} (${storageStats.deliverablesCount} مستند تنفيذ + ${storageStats.vaultFilesCount} ملف عميل)`,
                          `Used: ${formatStorageSize(storageStats.usedBytes)} / 15 GB · Total files: ${storageStats.totalFilesCount} (${storageStats.deliverablesCount} deliverables + ${storageStats.vaultFilesCount} client vault files)`
                        )}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl shrink-0">
                    {t(
                      'Google Drive المجاني · PDF <= 5 ميجا · ضغط الصور < 500 ك.ب',
                      'Google Drive Free · PDF <= 5 MB · Images < 500 KB'
                    )}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        storageStats.usagePercent >= 80
                          ? 'bg-red-600'
                          : storageStats.usagePercent >= 60
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.max(storageStats.usedBytes > 0 ? 2 : 0, storageStats.usagePercent)}%` }}
                    />
                  </div>
                </div>

                {/* >= 80% Auto Warning Banner */}
                {storageStats.isNearLimit && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-black text-red-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>
                      {t(
                        'تنبيه تحذيري: مساحة التخزين السحابي تجاوزت 80% من الحد المجاني (15 GB على Google Drive). يُنصح بتنظيف مرفقات الطلبات القديمة المكتملة الآن.',
                        'Warning: Cloud storage usage exceeded 80% of the 15 GB Google Drive free quota. Clean up old completed order attachments below.'
                      )}
                    </span>
                  </div>
                )}

                {/* Smart 1-Click Cleanup Tool (Locked unless isEditUnlocked) */}
                <fieldset disabled={!isEditUnlocked} className="disabled:opacity-65 space-y-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-[#0F2438]">
                          {t('تنظيف مرفقات الطلبات القديمة المكتملة', 'Clean Up Old Completed Order Attachments')}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10.5px] font-bold text-slate-600 tabular-nums">
                          {t(
                            `المحفوظ: ${liveSiteConfig.retentionDays} يوم`,
                            `Saved: ${liveSiteConfig.retentionDays} days`
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed tabular-nums">
                        {t(
                          `العناصر المؤهلة (أقدم من ${cleanupAgeDays} يوماً): ${cleanupPreview.eligibleOrdersCount} طلب مكتمل (${cleanupPreview.eligibleFilesCount} ملف · ~${formatStorageSize(cleanupPreview.estimatedFreedBytes)}) — تُحذف المرفقات فقط مع الاحتفاظ الكامل ببيانات وسجلات العملاء.`,
                          `Eligible (> ${cleanupAgeDays} days): ${cleanupPreview.eligibleOrdersCount} completed orders (${cleanupPreview.eligibleFilesCount} files · ~${formatStorageSize(cleanupPreview.estimatedFreedBytes)}) — removes attachments only while keeping all client records.`
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 shrink-0">
                      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-white p-1 text-[11px] font-black">
                        {([30, 60, 90] as RetentionDaysOption[]).map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => {
                              retentionDirtyRef.current = true;
                              setCleanupAgeDays(days);
                              setConfirmCleanupStep(false);
                              setRetentionFeedback(null);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition text-center whitespace-nowrap tabular-nums ${
                              cleanupAgeDays === days
                                ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {t(`${days} يوم`, `${days} Days`)}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={isSavingRetention}
                        onClick={() => void handleSaveRetentionDays()}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                      >
                        {isSavingRetention && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{t('حفظ الإعدادات ✅', 'Save Settings ✅')}</span>
                      </button>

                      {confirmCleanupStep ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isCleaningStorage}
                            onClick={() => void handleRunStorageCleanup()}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                          >
                            {isCleaningStorage && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>{t('تأكيد حذف المرفقات القديمة', 'Confirm Cleanup')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCleanupStep(false)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            {t('إلغاء', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCleanupStep(true)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('تنظيف المرفقات القديمة الآن', 'Clean Up Now')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </fieldset>

                {retentionFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                      retentionFeedback.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {retentionFeedback.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                    <span>{retentionFeedback.text}</span>
                  </div>
                )}

                {cleanupFeedback && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{cleanupFeedback}</span>
                  </div>
                )}
              </div>
            )}

            {/* 3. SUB-ADMINS & GRANULAR PERMISSIONS MANAGER (GENERAL MANAGER EXCLUSIVE) */}
            {isSuperAdmin ? (
              <fieldset disabled={!isEditUnlocked} className="space-y-5 disabled:opacity-65">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                      <UserCog className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {t('إدارة المديرين المساعدين والصلاحيات', 'Sub-Admins & Granular Role Permissions')}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        {t(
                          'أضف مديرين مساعدين برمز PIN مخصص وحدد الصلاحيات الدقيقة لكل مدير مساعد',
                          'Create secondary sub-admins with custom PINs and granular permissions'
                        )}
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddSubAdmin}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-bold text-[#0F2438] mb-1">
                          {t('اسم المدير المساعد *', 'Sub-Admin Name *')}
                        </label>
                        <input
                          type="text"
                          required
                          value={subName}
                          onChange={(e) => setSubName(e.target.value)}
                          placeholder={t('مثال: كريم - موظف تساهيل', 'e.g. Kareem - Visa Desk')}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F2438] mb-1">
                          {t('الرمز السري الخاص (PIN) *', 'Custom PIN / Password *')}
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          required
                          dir="ltr"
                          value={subPin}
                          onChange={(e) => setSubPin(digitsOnly(e.target.value, 20))}
                          placeholder="e.g. 4455"
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-black text-[#0F2438] block">
                        {t('تحديد الصلاحيات المسموحة:', 'Assign Allowed Permissions:')}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ALL_ADMIN_PERMISSIONS.map((perm) => {
                          const checked = subPerms.includes(perm);
                          const meta = PERMISSION_LABELS[perm];
                          return (
                            <label
                              key={perm}
                              className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                                checked
                                  ? 'bg-white border-[#0F2438] ring-1 ring-[#C6A052]'
                                  : 'bg-white/70 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleNewSubPerm(perm)}
                                className="w-4 h-4 mt-0.5 accent-[#0F2438] cursor-pointer shrink-0"
                              />
                              <div className="text-xs">
                                <span className="font-black text-[#0F2438] block">
                                  {lang === 'en' ? meta.en : meta.ar}{' '}
                                  <span className="text-[10px] font-mono text-slate-400">
                                    ({perm})
                                  </span>
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {lang === 'en' ? meta.descEn : meta.descAr}
                                </span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {subAdminMsg && (
                      <div
                        className={`p-2.5 rounded-xl border text-xs font-bold ${
                          subAdminMsg.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        {subAdminMsg.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="min-h-[42px] px-5 py-2.5 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{t('إضافة المدير المساعد وحفظ الصلاحيات', 'Create Sub-Admin')}</span>
                    </button>
                  </form>

                  <div className="space-y-3">
                    <h4 className="text-xs sm:text-sm font-black text-[#0F2438]">
                      {t(
                        `المديرون المساعدون المسجلون (${subAdmins.length})`,
                        `Active Sub-Admins (${subAdmins.length})`
                      )}
                    </h4>

                    {subAdmins.length === 0 ? (
                      <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 text-center text-xs text-slate-500">
                        {t(
                          'لم تتم إضافة أي مدير مساعد بعد.',
                          'No sub-admins created yet.'
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {subAdmins.map((sa) => (
                          <div
                            key={sa.id}
                            className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-sm font-black text-[#0F2438]">{sa.name}</span>
                                <span className="ms-2 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-600 tabular-nums">
                                  PIN: {sa.pin}
                                </span>
                              </div>

                              {confirmDeleteSubId === sa.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteSubAdmin(sa.id);
                                      setSubAdmins(getSubAdmins());
                                      setConfirmDeleteSubId(null);
                                    }}
                                    className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                                  >
                                    {t('تأكيد الحذف', 'Confirm')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSubId(null)}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                                  >
                                    {t('إلغاء', 'Cancel')}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSubId(sa.id)}
                                  className="px-2.5 py-1.5 rounded-xl bg-white border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t('إزالة', 'Remove')}</span>
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {ALL_ADMIN_PERMISSIONS.map((perm) => {
                                const active = sa.permissions.includes(perm);
                                const meta = PERMISSION_LABELS[perm];
                                return (
                                  <button
                                    key={perm}
                                    type="button"
                                    onClick={() => handleToggleExistingSubPerm(sa, perm)}
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                                      active
                                        ? 'bg-[#0F2438] text-[#E5C887] border-[#0F2438]'
                                        : 'bg-white text-slate-500 border-slate-300 hover:border-slate-400'
                                    }`}
                                  >
                                    {active && <Check className="w-3 h-3 shrink-0" />}
                                    <span>{lang === 'en' ? meta.en : meta.ar}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Change General Manager PIN */}
                <form
                  onSubmit={handleChangePinSubmit}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
                >
                  <div className="flex items-center gap-2 text-sm font-black text-[#0F2438]">
                    <KeyRound className="w-4 h-4 text-[#C6A052]" />
                    <span>
                      {t('تغيير الرمز السري للمدير العام (PIN)', 'Change General Manager PIN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('الرمز الحالي', 'Current PIN')}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        dir="ltr"
                        required
                        value={currentPinDraft}
                        onChange={(e) => setCurrentPinDraft(digitsOnly(e.target.value, 20))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums [-webkit-text-security:disc]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('الرمز الجديد', 'New PIN')}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        dir="ltr"
                        required
                        value={newPinDraft}
                        onChange={(e) => setNewPinDraft(digitsOnly(e.target.value, 20))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums [-webkit-text-security:disc]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 mb-1">
                        {t('تأكيد الرمز الجديد', 'Confirm New PIN')}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        dir="ltr"
                        required
                        value={confirmPinDraft}
                        onChange={(e) => setConfirmPinDraft(digitsOnly(e.target.value, 20))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums [-webkit-text-security:disc]"
                      />
                    </div>
                  </div>

                  {pinChangeFeedback && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-bold ${
                        pinChangeFeedback.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {pinChangeFeedback.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs font-black transition cursor-pointer"
                  >
                    {t('تحديث الرمز السري', 'Update PIN')}
                  </button>
                </form>
              </fieldset>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-950 font-bold">
                <Lock className="w-5 h-5 text-amber-700 shrink-0" />
                <span>
                  {t(
                    'إدارة المديرين المساعدين وتغيير الرمز السري الرئيسي متاحة للمدير العام فقط.',
                    'Sub-Admin management and Master PIN settings are restricted to the General Manager.'
                  )}
                </span>
              </div>
            )}

            {/* 5. Full Backup / Export JSON (Read-Only Safe Export) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
              <h4 className="text-sm font-black text-[#0F2438]">
                {t(
                  'نسخ احتياطي وتصدير بيانات العملاء والموقع (JSON)',
                  'Export & Backup All Clients & Live Site Data (JSON)'
                )}
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  'تنزيل نسخة احتياطية شاملة تتضمن ملفات العملاء، أرقام الجوازات، المستندات، إعدادات الموقع، وكل تعديلات المحرر المباشر.',
                  'Download a complete JSON backup including all clients, passport scans, site configuration, and live inline CMS edits.'
                )}
              </p>

              {backupMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                  {backupMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[42px] px-5 py-2.5 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t(
                    `تصدير النسخة الاحتياطية (${travelers.length} عميل)`,
                    `Download Full Backup (${travelers.length} clients)`
                  )}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Full-Size Passport / Document Lightbox */}
      {previewDocImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewDocImage(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F2438] text-white px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">{previewDocImage.label}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void downloadCloudFile(
                      previewDocImage.dataUrl,
                      previewDocImage.downloadName || 'Masarik_Client_Document.jpg'
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('تحميل', 'Download')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDocImage(null)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={getDisplayableDriveImageUrl(previewDocImage.dataUrl)}
                alt={previewDocImage.label}
                loading="lazy"
                decoding="async"
                className="max-h-[68vh] rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {selectedClient && (
        <AppointmentQrPassModal
          isOpen={showAdminQrPreview}
          onClose={() => setShowAdminQrPreview(false)}
          traveler={{
            ...selectedClient,
            firstName: editFirstName.trim() || selectedClient.firstName,
            lastName: editLastName.trim() || selectedClient.lastName,
            passportNumber: editPassportNumber.trim() || selectedClient.passportNumber,
            appointmentDetails:
              editApptDate || editApptTime || editApptServiceType || editApptLocation || editApptReference
                ? {
                    serviceType:
                      editApptServiceType.trim() ||
                      selectedClient.preferredVisaType ||
                      'موعد خدمة سياحية',
                    appointmentDate: editApptDate.trim(),
                    appointmentTime: editApptTime.trim(),
                    location: editApptLocation.trim() || undefined,
                    referenceNumber: editApptReference.trim() || undefined,
                  }
                : selectedClient.appointmentDetails,
          }}
        />
      )}

      {/* Order Stages WhatsApp Templates Customization Modal */}
      <StageWhatsAppTemplatesModal
        isOpen={showStageTemplatesModal}
        onClose={() => setShowStageTemplatesModal(false)}
        adminName={session?.name || 'المدير العام'}
        isAutoWhatsAppEnabled={isAutoWhatsAppEnabled}
        onToggleAutoWhatsApp={handleToggleAutoWhatsApp}
      />

      {/* Permanent Account Deletion Confirmation Modal */}
      {permanentDeleteTarget && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeletingAccount && setPermanentDeleteTarget(null)}
        >
          <div
            dir={dir}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t('تأكيد حذف الحساب نهائياً', 'Confirm Permanent Account Deletion')}
            data-testid="permanent-delete-confirm-modal"
            className="bg-white rounded-3xl w-full max-w-md max-w-[calc(100vw-1rem)] border-2 border-red-500 shadow-2xl overflow-hidden text-start"
          >
            <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-sm sm:text-base font-black break-words">
                  {t('تأكيد حذف الحساب نهائياً', 'Confirm Permanent Deletion')}
                </h3>
              </div>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setPermanentDeleteTarget(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                aria-label={t('إغلاق', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
              <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 space-y-1.5">
                <p className="font-black text-red-950 break-words">
                  {getTravelerDisplayNames(permanentDeleteTarget).fullDisplayName ||
                    permanentDeleteTarget.companyName ||
                    permanentDeleteTarget.name}
                </p>
                <p className="text-xs font-mono text-red-800" dir="ltr">
                  +{permanentDeleteTarget.phoneNormalized || normalizePhone(permanentDeleteTarget.phone)}
                </p>
              </div>

              <p className="text-slate-700 leading-relaxed break-words">
                {t(
                  'سيؤدي هذا الإجراء إلى مسح ملف العميل وجميع مستنداته وطلباته وسجل محادثاته نهائياً من قاعدة البيانات السحابية Firestore وإنهاء جلسته النشطة فوراً. عند تسجيل دخوله مستقبلاً بنفس رقم الهاتف سيتم التعامل معه كحساب جديد تماماً.',
                  'This permanently erases the client record, uploaded documents, orders, and chat history from Firestore and terminates any active session immediately. Future sign-ins with this phone number will start from scratch as a brand-new user.'
                )}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setPermanentDeleteTarget(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {t('إلغاء', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => void handlePermanentDeleteAccount(permanentDeleteTarget)}
                  data-testid="confirm-permanent-delete-btn"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {isDeletingAccount ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Trash2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isDeletingAccount
                      ? t('جاري الحذف النهائي...', 'Deleting Permanently...')
                      : t('نعم، حذف الحساب نهائياً', 'Yes, Delete Permanently')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
