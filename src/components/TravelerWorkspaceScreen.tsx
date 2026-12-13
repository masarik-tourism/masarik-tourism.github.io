import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  KeyRound,
  LogOut,
  Upload,
  Trash2,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  Save,
  ScanLine,
  Loader2,
  Sparkles,
  Camera,
  RotateCcw,
  Eye,
  EyeOff,
  X,
  ArrowRight,
  ArrowLeft,
  Download,
  Users,
  Plus,
  Edit3,
  Lock,
  Smartphone,
  ShieldAlert,
  CalendarCheck2,
  Check,
  Bell,
  BellRing,
  FileCheck2,
  ExternalLink,
  QrCode,
  MapPin,
  Building2,
  Volume2,
  AlertTriangle,
  Copy,
  Crown,
  Mail,
  MessageCircle,
  Inbox,
  LayoutDashboard,
  Settings,
  Shield,
  Phone,
  ArrowLeftRight,
} from 'lucide-react';
import { AppointmentQrPassModal } from './AppointmentQrPassModal';
import { DirectChatPanel } from './DirectChatPanel';
import {
  AccountType,
  ChatThreadSummary,
  DocumentReviewStatus,
  FamilyMember,
  FamilyRelationship,
  TravelerDocument,
  TravelerProfile,
  TravelerSessionMeta,
} from '../types/travel';
import {
  FAMILY_RELATIONSHIPS,
  TravelerProfileDraft,
  VISA_ORDER_STATUSES,
  buildClientOtpWhatsAppUrl,
  buildOrderCodeFromPhone,
  checkClientAccountAndDeviceCloud,
  commitTravelerProfileDraftCloud,
  compressImageToDataUrl,
  deleteFamilyMemberCloud,
  digitsOnly,
  formatPhoneForDisplay,
  getOrderStatusStageIndex,
  getRelationshipLabel,
  getTravelerDisplayNames,
  initiateTravelerOtpLoginCloud,
  loginClientInstantCloud,
  loginWithClientPinCloud,
  logoutTravelerSession,
  markClientNotificationsReadCloud,
  normalizeArabicDigits,
  normalizePhone,
  readFileAsAiDataUrl,
  registerClientInstantCloud,
  requestAccountSecurityOtpCloud,
  saveClientFcmTokenCloud,
  saveFamilyMemberCloud,
  setClientPinCloud,
  completePinSetupSessionCloud,
  splitPassportName,
  startTravelerSession,
  subscribePendingClientCloud,
  updateTravelerProfileDetails,
  uploadAndSaveAvatarImmediateCloud,
  uploadBatchFilesToTravelerCloud,
  verifyAccountSecurityOtpCloud,
  verifyClientOptionalCodeCloud,
  verifyLoginOtpCloud,
} from '../utils/travelerStore';
import {
  hasClientActiveOrder,
  isClientAccountVerified,
  isClientOrderCompleted,
} from '../utils/whatsappHelpers';
import {
  clearSavedClientPhone,
  getSavedClientPhone,
  setSavedClientPhone,
} from '../utils/deviceTrust';
import {
  buildPassportUpdateDirectUrl,
  getBrowserNotificationPermission,
  requestAndGetFcmToken,
  sendPassportExpiryBrowserNotification,
  showBrowserPushNotification,
} from '../utils/fcmPushService';
import { playChatNotificationChime } from '../utils/chatStore';
import {
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  useSiteConfig,
} from '../utils/siteConfigStore';
import { useAdmin } from '../contexts/AdminContext';
import { isRunningInApp } from '../utils/appEnvironment';
import {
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
import { translateOrderStatus } from '../data/travelData';
import { openWhatsApp } from '../utils/communication';
import { WhatsAppIcon } from './WhatsAppIcon';
import { useLanguage } from '../contexts/LanguageContext';

export type TravelerSubTab = 'account' | 'orders' | 'documents' | 'chat';

export interface PendingPostAuthFlow {
  phone: string;
  stage: 'pin_setup';
  isPinReset?: boolean;
}

type LoggedOutAuthStage =
  | 'phone_entry'
  | 'register_details'
  | 'pin_login'
  | 'otp_verify'
  | 'pin_setup';

type OtpPurpose = 'first_login' | 'forgot_pin';

interface TravelerWorkspaceScreenProps {
  activeTraveler: TravelerProfile | null;
  sessionMeta?: TravelerSessionMeta | null;
  subTab: TravelerSubTab;
  onChangeSubTab: (tab: TravelerSubTab) => void;
  passportFocusNonce?: number;
  draft: TravelerProfileDraft;
  onUpdateDraft: (updater: (prev: TravelerProfileDraft) => TravelerProfileDraft) => void;
  onResetDraft: () => void;
  pendingOtpPhone: string | null;
  onSetPendingOtpPhone: (phone: string | null) => void;
  pendingPostAuthFlow?: PendingPostAuthFlow | null;
  onSetPendingPostAuthFlow?: (flow: PendingPostAuthFlow | null) => void;
  magicLinkFeedback?: string | null;
  onClearMagicLinkFeedback?: () => void;
  sessionExpiredAlert?: string | null;
  onClearSessionExpiredAlert?: () => void;
  chatUnreadCount?: number;
  onNavigateToAiScanner?: () => void;
  onNavigateToServices?: () => void;
  onGoHome?: () => void;
  adminTravelers?: TravelerProfile[];
  adminChatThreads?: Record<string, ChatThreadSummary>;
  onOpenAdminDashboardTab?: (
    tab: 'individuals' | 'b2c_visas' | 'live_chat' | 'messages_otp'
  ) => void;
  onOpenAdminChat?: (phone?: string) => void;
}

export const TravelerWorkspaceScreen: React.FC<TravelerWorkspaceScreenProps> = ({
  activeTraveler,
  subTab,
  onChangeSubTab,
  passportFocusNonce,
  draft,
  onUpdateDraft,
  onResetDraft,
  pendingOtpPhone,
  onSetPendingOtpPhone,
  pendingPostAuthFlow,
  onSetPendingPostAuthFlow,
  magicLinkFeedback,
  onClearMagicLinkFeedback,
  sessionExpiredAlert,
  onClearSessionExpiredAlert,
  onNavigateToAiScanner,
  onNavigateToServices,
  onGoHome,
  adminTravelers = [],
  adminChatThreads = {},
  onOpenAdminDashboardTab,
  onOpenAdminChat,
}) => {
  const { lang, isAr, dir, t } = useLanguage();
  const siteConfig = useSiteConfig();
  const {
    isSuperAdmin,
    isPersonalMode,
    setAdminMode,
    togglePersonalAccountMode,
    openControlCenter,
  } = useAdmin();
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const initialSavedPhone = !activeTraveler && !pendingOtpPhone && !pendingPostAuthFlow ? getSavedClientPhone() : '';
  const passportExpiryInputRef = useRef<HTMLInputElement>(null);
  const [highlightPassportUpdate, setHighlightPassportUpdate] = useState(false);

  const focusPassportUpdateFields = () => {
    if (subTab !== 'account') {
      onChangeSubTab('account');
    }
    setHighlightPassportUpdate(true);
    window.setTimeout(() => {
      passportExpiryInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      passportExpiryInputRef.current?.focus();
    }, 120);
    window.setTimeout(() => setHighlightPassportUpdate(false), 3200);
  };

  useEffect(() => {
    if (!passportFocusNonce || !activeTraveler) return;
    focusPassportUpdateFields();
  }, [passportFocusNonce, activeTraveler?.phone]);

  // Simple Auth Flow (1-Time Activation via OTP / Link / Admin -> Personal 6-Digit PIN + 12h Auto-Lock)
  const [authStage, setAuthStage] = useState<LoggedOutAuthStage>(() =>
    initialSavedPhone ? 'pin_login' : 'phone_entry'
  );
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>('first_login');
  const [trustedPhone, setTrustedPhone] = useState(() => initialSavedPhone);
  const [detectedClientName, setDetectedClientName] = useState('');
  const [detectedAccountType, setDetectedAccountType] = useState<AccountType>('individual');
  const [detectedCompanyName, setDetectedCompanyName] = useState('');
  const [loginFirstName, setLoginFirstName] = useState('');
  const [loginLastName, setLoginLastName] = useState('');
  const [loginPhone, setLoginPhone] = useState(() => initialSavedPhone);
  const [authError, setAuthError] = useState('');
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [isInitiatingOtp, setIsInitiatingOtp] = useState(false);

  // Fast 6-digit PIN Login
  const [pinLoginInput, setPinLoginInput] = useState('');
  const [showPinLogin, setShowPinLogin] = useState(false);
  const [pinLoginError, setPinLoginError] = useState('');
  const [isLoggingInWithPin, setIsLoggingInWithPin] = useState(false);

  // Logged-out Step 2 OTP unlock (with 24h validity countdown & Admin real-time instant activation)
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpInfoBanner, setOtpInfoBanner] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState<string | null>(null);
  const [otpRemainingMs, setOtpRemainingMs] = useState<number | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Create / Reset Personal 6-digit PIN
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showSetupPins, setShowSetupPins] = useState(false);
  const [pinSetupError, setPinSetupError] = useState('');
  const [isSavingPin, setIsSavingPin] = useState(false);

  // Client Header Notification Bell Modal State
  const [showClientBellModal, setShowClientBellModal] = useState(false);
  const [clientBellPermission, setClientBellPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [isActivatingClientPush, setIsActivatingClientPush] = useState(false);
  const [isTestingClientPush, setIsTestingClientPush] = useState(false);
  const [clientBellFeedback, setClientBellFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Logged-in Account Security (6-Digit PIN) State
  const [securityFeedback, setSecurityFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [changePinStep, setChangePinStep] = useState<'idle' | 'otp' | 'new_pin'>('idle');
  const [changePinOtpInput, setChangePinOtpInput] = useState('');
  const [changePinNewInput, setChangePinNewInput] = useState('');
  const [changePinConfirmInput, setChangePinConfirmInput] = useState('');
  const [showChangePins, setShowChangePins] = useState(false);
  const [changePinError, setChangePinError] = useState('');
  const [isProcessingChangePin, setIsProcessingChangePin] = useState(false);

  // Wallet & Account Form controls
  const [docLabel, setDocLabel] = useState(t('صورة جواز السفر', 'Passport Copy'));
  const [docType, setDocType] = useState<TravelerDocument['docType']>('passport');
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isExtractingPassport, setIsExtractingPassport] = useState(false);
  const [passportExtractFeedback, setPassportExtractFeedback] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);
  const [previewLightbox, setPreviewLightbox] = useState<{
    label: string;
    dataUrl: string;
    downloadName?: string;
  } | null>(null);

  // Family Member & Companions Form Controls
  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberRelationship, setMemberRelationship] = useState<FamilyRelationship>('spouse');
  const [memberFirstName, setMemberFirstName] = useState('');
  const [memberLastName, setMemberLastName] = useState('');
  const [memberPassportFullName, setMemberPassportFullName] = useState('');
  const [memberPassportFullNameAr, setMemberPassportFullNameAr] = useState('');
  const [memberPassportNumber, setMemberPassportNumber] = useState('');
  const [memberBirthDate, setMemberBirthDate] = useState('');
  const [memberPassportIssueDate, setMemberPassportIssueDate] = useState('');
  const [memberPassportExpiry, setMemberPassportExpiry] = useState('');
  const [memberNationality, setMemberNationality] = useState('');
  const [memberPassportPhotoUrl, setMemberPassportPhotoUrl] = useState('');
  const [memberPersonalPhotoUrl, setMemberPersonalPhotoUrl] = useState('');
  const [isExtractingMemberPassport, setIsExtractingMemberPassport] = useState(false);
  const [memberOcrFeedback, setMemberOcrFeedback] = useState<string | null>(null);
  const [memberFormError, setMemberFormError] = useState<string | null>(null);
  const [isSavingMember, setIsSavingMember] = useState(false);
  const [familySectionFeedback, setFamilySectionFeedback] = useState<string | null>(null);
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [showQrPassModal, setShowQrPassModal] = useState(false);

  // Live Camera Capture & Immediate Avatar / Batch Document Upload State
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedSnapshotDataUrl, setCapturedSnapshotDataUrl] = useState<string | null>(null);
  const [isUploadingAvatarImmediate, setIsUploadingAvatarImmediate] = useState(false);
  const [isUploadingBatchDocs, setIsUploadingBatchDocs] = useState(false);
  const [aiExtractedBadge, setAiExtractedBadge] = useState(false);
  const [uploadClarityWarning, setUploadClarityWarning] = useState<string | null>(null);
  const [memberAiExtractedBadge, setMemberAiExtractedBadge] = useState(false);
  const [memberClarityWarning, setMemberClarityWarning] = useState<string | null>(null);
  const [copiedFieldKey, setCopiedFieldKey] = useState<string | null>(null);
  const [optionalVerifyCode, setOptionalVerifyCode] = useState('');
  const [isVerifyingOptionalCode, setIsVerifyingOptionalCode] = useState(false);
  const [optionalVerifyFeedback, setOptionalVerifyFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleOptionalCodeVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTraveler || isVerifyingOptionalCode) return;
    setOptionalVerifyFeedback(null);
    setIsVerifyingOptionalCode(true);
    try {
      const res = await verifyClientOptionalCodeCloud(
        activeTraveler.phone,
        optionalVerifyCode,
        lang
      );
      if (!res.ok) {
        setOptionalVerifyFeedback({
          type: 'error',
          text:
            res.error ||
            t('تعذر التحقق من الكود المدخل.', 'Could not verify the entered code.'),
        });
        return;
      }
      setOptionalVerifyCode('');
      setOptionalVerifyFeedback({
        type: 'success',
        text: t('تم توثيق حسابك بنجاح ✅', 'Your account has been verified ✅'),
      });
    } finally {
      setIsVerifyingOptionalCode(false);
    }
  };

  const handleCopyFieldValue = async (key: string, value: string) => {
    const clean = (value || '').trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedFieldKey(key);
      setTimeout(() => setCopiedFieldKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const accountPassportInputRef = useRef<HTMLInputElement>(null);
  const walletFileInputRef = useRef<HTMLInputElement>(null);
  const memberPassportInputRef = useRef<HTMLInputElement>(null);
  const memberPersonalPhotoInputRef = useRef<HTMLInputElement>(null);
  const otpBoxRefs = useRef<Array<HTMLInputElement | null>>([]);
  const pinBoxRefs = useRef<Array<HTMLInputElement | null>>([]);
  const hydratedPendingPhoneRef = useRef<string | null>(null);
  const hydratedSavedPhoneRef = useRef<string | null>(null);

  // Refresh browser notification permission whenever client bell modal opens
  useEffect(() => {
    setClientBellPermission(getBrowserNotificationPermission());
  }, [showClientBellModal, activeTraveler?.fcmToken, activeTraveler?.pushNotificationsEnabled]);

  // Sync Magic Link / external pending post-auth stage cleanly
  useEffect(() => {
    if (activeTraveler) {
      hydratedPendingPhoneRef.current = null;
      hydratedSavedPhoneRef.current = null;
      return;
    }
    if (pendingPostAuthFlow) {
      setTrustedPhone(pendingPostAuthFlow.phone);
      setAuthStage(pendingPostAuthFlow.stage);
      if (pendingPostAuthFlow.isPinReset) {
        setOtpPurpose('forgot_pin');
      }
      setPinSetupError('');
      setNewPinInput('');
      setConfirmPinInput('');
      return;
    }
    if (
      pendingOtpPhone &&
      authStage !== 'otp_verify' &&
      authStage !== 'pin_setup' &&
      authStage !== 'pin_login'
    ) {
      setTrustedPhone(pendingOtpPhone);
      setAuthStage('otp_verify');
    }
  }, [pendingPostAuthFlow, pendingOtpPhone, activeTraveler, authStage]);

  // Re-hydrate pending_verification state from Firestore when page reloads mid-verification
  useEffect(() => {
    if (activeTraveler || pendingPostAuthFlow || !pendingOtpPhone) return;
    if (hydratedPendingPhoneRef.current === pendingOtpPhone) return;
    hydratedPendingPhoneRef.current = pendingOtpPhone;

    let cancelled = false;
    void checkClientAccountAndDeviceCloud(pendingOtpPhone).then((check) => {
      if (cancelled) return;
      if (!check.exists || !check.profile) {
        onSetPendingOtpPhone(null);
        setAuthStage('phone_entry');
        return;
      }

      const profile = check.profile;
      setTrustedPhone(profile.phone);
      setSavedClientPhone(profile.phone);
      if (profile.name) setDetectedClientName(profile.name);
      setDetectedAccountType(check.accountType);
      setDetectedCompanyName(check.companyName || profile.companyName || '');
      if (profile.otpExpiresAt && !profile.otpConsumed) {
        setOtpExpiresAt(profile.otpExpiresAt);
      }

      if (otpPurpose === 'forgot_pin') {
        setAuthStage('otp_verify');
        return;
      }

      if (!check.hasPin) {
        onSetPendingOtpPhone(null);
        void loginClientInstantCloud(profile.phone);
        return;
      }

      onSetPendingOtpPhone(null);
      setAuthStage('pin_login');
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeTraveler,
    pendingPostAuthFlow,
    pendingOtpPhone,
    otpPurpose,
    onSetPendingOtpPhone,
    onSetPendingPostAuthFlow,
  ]);

  // Auto-hydrate saved client phone into instant 6-digit PIN screen or instant session (no OTP hold)
  useEffect(() => {
    if (activeTraveler || pendingPostAuthFlow || pendingOtpPhone) return;
    const saved = getSavedClientPhone();
    if (!saved) return;
    if (hydratedSavedPhoneRef.current === saved && authStage === 'pin_login' && trustedPhone === saved) {
      return;
    }
    hydratedSavedPhoneRef.current = saved;
    setTrustedPhone(saved);
    setLoginPhone(saved);
    setAuthStage('pin_login');

    let cancelled = false;
    void checkClientAccountAndDeviceCloud(saved).then((check) => {
      if (cancelled) return;
      if (!check.exists || !check.profile) {
        clearSavedClientPhone();
        setTrustedPhone('');
        setLoginPhone('');
        setAuthStage('phone_entry');
        return;
      }

      const profile = check.profile;
      setTrustedPhone(profile.phone);
      setSavedClientPhone(profile.phone);
      if (profile.name) setDetectedClientName(profile.name);
      setDetectedAccountType(check.accountType);
      setDetectedCompanyName(check.companyName || profile.companyName || '');

      if (!check.hasPin) {
        onSetPendingOtpPhone(null);
        onSetPendingPostAuthFlow?.(null);
        void loginClientInstantCloud(profile.phone);
        return;
      }

      setAuthStage('pin_login');
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeTraveler,
    pendingPostAuthFlow,
    pendingOtpPhone,
    authStage,
    trustedPhone,
    onSetPendingOtpPhone,
    onSetPendingPostAuthFlow,
  ]);

  // Live 1-second countdown ticker for 24-hour OTP validity window
  useEffect(() => {
    if (activeTraveler || authStage !== 'otp_verify' || !otpExpiresAt) {
      setOtpRemainingMs(null);
      return;
    }
    const updateRemaining = () => {
      const exp = Date.parse(otpExpiresAt);
      if (!Number.isFinite(exp)) {
        setOtpRemainingMs(null);
        return;
      }
      setOtpRemainingMs(Math.max(0, exp - Date.now()));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [activeTraveler, authStage, otpExpiresAt]);

  // Real-time Firestore listener while waiting on OTP screen:
  // If Admin taps "تفعيل وتأكيد الحساب فوراً (بدون كود) ✅", immediately move client to PIN setup (or unlock)
  useEffect(() => {
    if (activeTraveler || authStage !== 'otp_verify') return;
    const waitPhone = pendingOtpPhone || trustedPhone;
    if (!waitPhone) return;

    return subscribePendingClientCloud(waitPhone, (cloudProfile) => {
      if (cloudProfile.otpExpiresAt && !cloudProfile.otpConsumed) {
        setOtpExpiresAt(cloudProfile.otpExpiresAt);
      }

      if (
        cloudProfile.verified === true &&
        cloudProfile.accountStatus !== 'pending_verification' &&
        (cloudProfile.activatedByAdmin || cloudProfile.adminBypassOtpAt) &&
        otpPurpose !== 'forgot_pin'
      ) {
        const verifiedPhone = cloudProfile.phone;
        setTrustedPhone(verifiedPhone);
        setSavedClientPhone(verifiedPhone);
        if (cloudProfile.name) setDetectedClientName(cloudProfile.name);
        setOtpInput('');
        setOtpError('');

        const hasPin = Boolean(
          cloudProfile.pinHash && /^[a-f0-9]{64}$/.test(cloudProfile.pinHash)
        );

        if (!hasPin) {
          onSetPendingPostAuthFlow?.({
            phone: verifiedPhone,
            stage: 'pin_setup',
            isPinReset: false,
          });
          setNewPinInput('');
          setConfirmPinInput('');
          setPinSetupError('');
          setOtpInfoBanner(
            t(
              'تم تفعيل حسابك فوراً من قبل الإدارة! أنشئ الرقم السري الخاص بك (6 أرقام PIN) الآن.',
              'Your account has been instantly activated by Admin! Create your 6-digit PIN now.'
            )
          );
          setAuthStage('pin_setup');
          return;
        }

        // Verified client with an existing PIN -> unlock 12-hour session directly
        startTravelerSession(verifiedPhone, 'trusted', {
          persistInLocalStorage: true,
          cloudRegistered: true,
        });
        onSetPendingOtpPhone(null);
        onSetPendingPostAuthFlow?.(null);
        setAuthStage('phone_entry');
        onChangeSubTab('account');
      }
    });
  }, [
    activeTraveler,
    authStage,
    pendingOtpPhone,
    trustedPhone,
    otpPurpose,
    onSetPendingPostAuthFlow,
    onSetPendingOtpPhone,
    onChangeSubTab,
    t,
  ]);

  const handleDirectDownload = async (key: string, url: string, filename: string) => {
    if (!url) return;
    setDownloadingKey(key);
    try {
      await downloadCloudFile(url, filename);
    } finally {
      setDownloadingKey((curr) => (curr === key ? null : curr));
    }
  };

  const resetFamilyForm = () => {
    setShowFamilyForm(false);
    setEditingMemberId(null);
    setMemberRelationship('spouse');
    setMemberFirstName('');
    setMemberLastName('');
    setMemberPassportFullName('');
    setMemberPassportFullNameAr('');
    setMemberPassportNumber('');
    setMemberBirthDate('');
    setMemberPassportIssueDate('');
    setMemberPassportExpiry('');
    setMemberNationality('');
    setMemberPassportPhotoUrl('');
    setMemberPersonalPhotoUrl('');
    setMemberOcrFeedback(null);
    setMemberFormError(null);
    setMemberAiExtractedBadge(false);
    setMemberClarityWarning(null);
  };

  const handleOpenAddFamilyMember = () => {
    resetFamilyForm();
    setShowFamilyForm(true);
    setFamilySectionFeedback(null);
  };

  const handleOpenEditFamilyMember = (member: FamilyMember) => {
    setEditingMemberId(member.id);
    setMemberRelationship(member.relationship);
    setMemberFirstName(member.firstName);
    setMemberLastName(member.lastName);
    setMemberPassportFullName(member.passportFullNameEn || member.passportFullName || '');
    setMemberPassportFullNameAr(member.passportFullNameAr || '');
    setMemberPassportNumber(member.passportNumber);
    setMemberBirthDate(member.birthDate || '');
    setMemberPassportIssueDate(member.passportIssueDate || '');
    setMemberPassportExpiry(member.passportExpiryDate || '');
    setMemberNationality(member.nationality || '');
    setMemberPassportPhotoUrl(member.passportPhotoUrl);
    setMemberPersonalPhotoUrl(member.personalPhotoUrl);
    setMemberOcrFeedback(null);
    setMemberFormError(null);
    setFamilySectionFeedback(null);
    setShowFamilyForm(true);
  };

  const runMemberPassportOcr = async (base64: string, mimeType: string) => {
    setIsExtractingMemberPassport(true);
    setMemberOcrFeedback(null);
    setMemberClarityWarning(null);
    try {
      const res = await analyzePassportWithGemini({
        imageBase64: base64,
        mimeType,
        visaType: draft.preferredVisaType,
        lang,
      });
      if (!res.ok || !res.result) return;
      const extracted = res.result;

      if (extracted.isReadable === false || (extracted.clarityStatus && extracted.clarityStatus !== 'clear')) {
        setMemberClarityWarning(
          (isAr ? extracted.clarityIssueAr : extracted.clarityIssueEn) ||
            t(
              'الملف المرفق للجواز غير واضح أو مقصوص، يرجى إعادة رفعه بوضوح.',
              'The passport file looks blurry or cropped. Please upload a clearer scan.'
            )
        );
      }

      const cleanNo = (extracted.passportNumber || '').trim().toUpperCase();
      const extractedFullEn = (extracted.passportFullNameEn || extracted.fullName || '').trim();
      const extractedFullAr = (extracted.passportFullNameAr || '').trim();
      const parts = extractedFullEn ? splitPassportName(extractedFullEn) : null;

      if (cleanNo) setMemberPassportNumber(cleanNo);
      if (extractedFullEn) setMemberPassportFullName(extractedFullEn);
      if (extractedFullAr) setMemberPassportFullNameAr(extractedFullAr);
      if (parts?.firstName) setMemberFirstName(parts.firstName);
      if (parts?.lastName) setMemberLastName(parts.lastName);
      if (extracted.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.birthDate)) {
        setMemberBirthDate(extracted.birthDate);
      }
      if (extracted.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.issueDate)) {
        setMemberPassportIssueDate(extracted.issueDate);
      }
      if (extracted.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.expiryDate)) {
        setMemberPassportExpiry(extracted.expiryDate);
      }
      if (extracted.nationality && extracted.nationality.trim()) {
        setMemberNationality(extracted.nationality.trim());
      }

      if (cleanNo || extractedFullEn || extractedFullAr) {
        setMemberAiExtractedBadge(true);
        setMemberOcrFeedback(
          t(
            `تم قراءة بيانات الجواز وتعبئتها تلقائياً (${cleanNo || extractedFullEn || extractedFullAr}).`,
            `Passport data auto-filled via AI OCR (${cleanNo || extractedFullEn || extractedFullAr}).`
          )
        );
      }
    } catch {
      // Allow manual typing seamlessly
    } finally {
      setIsExtractingMemberPassport(false);
    }
  };

  const handlePickMemberPassportPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMemberFormError(null);
    setMemberClarityWarning(null);
    try {
      const payload = await readFileAsAiDataUrl(file, 1100, 0.76);
      setMemberPassportPhotoUrl(payload.dataUrl);
      void runMemberPassportOcr(payload.base64, payload.mimeType);
    } catch {
      setMemberFormError(
        t(
          'تعذر معالجة ملف جواز السفر المختار (صورة أو PDF).',
          'Could not process selected passport file (image or PDF).'
        )
      );
    }
    if (memberPassportInputRef.current) memberPassportInputRef.current.value = '';
  };

  const handlePickMemberPersonalPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMemberFormError(null);
    setMemberClarityWarning(null);
    try {
      const compressed = await compressImageToDataUrl(file, 520, 0.8);
      setMemberPersonalPhotoUrl(compressed.dataUrl);
      void checkDocumentClarityWithGemini({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        docCategory: 'photo',
        lang,
      }).then((clarity) => {
        if (clarity.ok && clarity.result && !clarity.result.isClear) {
          setMemberClarityWarning(
            (isAr ? clarity.result.issueAr : clarity.result.issueEn) ||
              t(
                'الصورة الشخصية غير واضحة أو الوجه غير مكتمل. يرجى رفع صورة أوضح.',
                'The personal photo looks blurry or cropped. Please upload a clearer photo.'
              )
          );
        }
      });
    } catch {
      setMemberFormError(
        t('تعذر معالجة الصورة الشخصية المختارة.', 'Could not process selected personal photo.')
      );
    }
    if (memberPersonalPhotoInputRef.current) memberPersonalPhotoInputRef.current.value = '';
  };

  const handleSaveMemberSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeTraveler) return;
    setMemberFormError(null);

    const missing: string[] = [];
    if (!memberFirstName.trim()) missing.push(t('الاسم الأول', 'First Name'));
    if (!memberLastName.trim()) missing.push(t('الاسم الأخير', 'Last Name'));
    if (!memberPassportNumber.trim()) missing.push(t('رقم جواز السفر', 'Passport Number'));
    if (!memberPassportPhotoUrl) missing.push(t('صورة جواز السفر', 'Passport Photo'));
    if (!memberPersonalPhotoUrl) missing.push(t('الصورة الشخصية', 'Personal Photo'));

    if (missing.length > 0) {
      setMemberFormError(
        t(
          `يرجى استكمال البيانات والصور الإلزامية: ${missing.join('، ')}.`,
          `Please complete all required fields & photos: ${missing.join(', ')}.`
        )
      );
      return;
    }

    setIsSavingMember(true);
    try {
      await saveFamilyMemberCloud(activeTraveler.phone, {
        ...(editingMemberId ? { id: editingMemberId } : {}),
        relationship: memberRelationship,
        firstName: memberFirstName.trim(),
        lastName: memberLastName.trim(),
        passportFullName:
          memberPassportFullName.trim() ||
          `${memberFirstName.trim()} ${memberLastName.trim()}`.trim(),
        passportFullNameEn:
          memberPassportFullName.trim() ||
          `${memberFirstName.trim()} ${memberLastName.trim()}`.trim(),
        ...(memberPassportFullNameAr.trim()
          ? { passportFullNameAr: memberPassportFullNameAr.trim() }
          : {}),
        passportNumber: memberPassportNumber.trim().toUpperCase(),
        ...(memberBirthDate ? { birthDate: memberBirthDate } : {}),
        ...(memberPassportIssueDate ? { passportIssueDate: memberPassportIssueDate } : {}),
        passportExpiryDate: memberPassportExpiry,
        nationality: memberNationality.trim(),
        passportPhotoUrl: memberPassportPhotoUrl,
        personalPhotoUrl: memberPersonalPhotoUrl,
      });
      const wasEdit = Boolean(editingMemberId);
      resetFamilyForm();
      setFamilySectionFeedback(
        wasEdit
          ? t('تم تحديث بيانات المرافق ومزامنتها سحابياً بنجاح.', 'Family member updated & synced to cloud.')
          : t('تمت إضافة المرافق وحفظ ملفاته في محفظتك السحابية.', 'Family member added & saved to cloud vault.')
      );
      setTimeout(() => setFamilySectionFeedback(null), 4000);
    } catch {
      setMemberFormError(
        t(
          'حدث خطأ أثناء رفع وحفظ بيانات المرافق. يرجى المحاولة مرة أخرى.',
          'Failed to upload and save family member. Please try again.'
        )
      );
    } finally {
      setIsSavingMember(false);
    }
  };

  const handleConfirmDeleteMember = async (memberId: string) => {
    if (!activeTraveler) return;
    await deleteFamilyMemberCloud(activeTraveler.phone, memberId);
    setConfirmDeleteMemberId(null);
    if (editingMemberId === memberId) {
      resetFamilyForm();
    }
    setFamilySectionFeedback(
      t('تم حذف ملف المرافق من محفظتك السحابية.', 'Family member removed from cloud vault.')
    );
    setTimeout(() => setFamilySectionFeedback(null), 3500);
  };

  // Step 1A: Smart Phone Lookup (Verified + PIN -> PIN Login | Verified no PIN -> PIN Setup | Pending -> OTP | New -> Register)
  const handleCheckPhoneContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setOtpError('');
    setPinLoginError('');
    onClearMagicLinkFeedback?.();
    onClearSessionExpiredAlert?.();

    const normalized = normalizePhone(loginPhone);
    if (normalized.length < 8) {
      setAuthError(
        t(
          'يرجى إدخال رقم واتساب صحيح (مثل: 01012345678).',
          'Please enter a valid WhatsApp number (e.g. 01012345678).'
        )
      );
      return;
    }

    setIsCheckingPhone(true);
    try {
      const check = await checkClientAccountAndDeviceCloud(loginPhone);
      if (!check.validPhone || !check.phone) {
        setAuthError(t('رقم الواتساب غير صالح.', 'Invalid WhatsApp number.'));
        return;
      }

      setTrustedPhone(check.phone);

      if (check.exists && check.profile) {
        setDetectedClientName(check.profile.name || '');
        setDetectedAccountType(check.accountType);
        setDetectedCompanyName(check.companyName || check.profile.companyName || '');

        setSavedClientPhone(check.phone);

        // If client already created a 6-digit PIN -> fast PIN login
        if (check.hasPin) {
          setPinLoginInput('');
          setPinLoginError('');
          onSetPendingOtpPhone(null);
          onSetPendingPostAuthFlow?.(null);
          setAuthStage('pin_login');
          return;
        }

        // Instant entry without OTP hold (whether verified or unverified)
        const instantLoginRes = await loginClientInstantCloud(check.phone);
        if (!instantLoginRes.ok) {
          setAuthError(
            instantLoginRes.error || t('تعذر الدخول حالياً.', 'Could not sign in right now.')
          );
          return;
        }
        onSetPendingOtpPhone(null);
        onSetPendingPostAuthFlow?.(null);
        setAuthStage('phone_entry');
        onChangeSubTab('account');
        return;
      }

      // Brand new client -> gather First & Last Name then enter immediately (verified: false)
      setDetectedClientName('');
      setAuthStage('register_details');
    } catch (err) {
      console.error('Phone lookup error:', err);
      setAuthError(
        t(
          'تعذر التحقق من رقم الواتساب حالياً بسبب ضعف الاتصال. يرجى المحاولة مرة أخرى.',
          'Unable to verify your WhatsApp number right now due to a connection issue. Please try again.'
        )
      );
    } finally {
      setIsCheckingPhone(false);
    }
  };

  // Step 1B: Instant Client Registration (verified: false) -> Immediate Entry Without OTP Gate
  const handleInitiateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setOtpError('');
    setOtpInfoBanner('');
    onClearMagicLinkFeedback?.();
    onClearSessionExpiredAlert?.();

    const cleanFirst = loginFirstName.trim();
    const cleanLast = loginLastName.trim();
    const targetPhone = trustedPhone || loginPhone;
    const normalized = normalizePhone(targetPhone);

    if (!cleanFirst || !cleanLast || normalized.length < 8) {
      setAuthError(
        t(
          'يرجى إدخال الاسم الأول والاسم الأخير (حسب الجواز) ورقم واتساب صحيح.',
          'Please enter your First Name, Last Name (as on passport), and a valid WhatsApp number.'
        )
      );
      return;
    }

    setIsInitiatingOtp(true);
    try {
      const res = await registerClientInstantCloud(cleanFirst, cleanLast, targetPhone);
      if (!res.ok || !res.phone) {
        setAuthError(res.error || t('تعذر إنشاء الحساب حالياً.', 'Could not create account.'));
        return;
      }
      setTrustedPhone(res.phone);
      setSavedClientPhone(res.phone);
      setDetectedClientName(`${cleanFirst} ${cleanLast}`.trim());
      onSetPendingOtpPhone(null);
      onSetPendingPostAuthFlow?.(null);
      setOtpInput('');
      setAuthStage('phone_entry');
      onChangeSubTab('account');
    } finally {
      setIsInitiatingOtp(false);
    }
  };

  // Trusted Device Fast PIN Entry Helpers
  const pinLoginDigits = Array.from({ length: 6 }, (_, i) => {
    const clean = normalizeArabicDigits(pinLoginInput).replace(/\D/g, '');
    return clean[i] || '';
  });

  const handlePinBoxChange = (index: number, rawValue: string) => {
    setPinLoginError('');
    const digits = normalizeArabicDigits(rawValue).replace(/\D/g, '');

    if (!digits) {
      const next = [...pinLoginDigits];
      next[index] = '';
      setPinLoginInput(next.join(''));
      return;
    }

    if (digits.length > 1) {
      const pasted = digits.slice(0, 6);
      setPinLoginInput(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      pinBoxRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...pinLoginDigits];
    next[index] = digits;
    setPinLoginInput(next.join(''));
    if (index < 5) {
      pinBoxRefs.current[index + 1]?.focus();
    }
  };

  const handlePinBoxKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!pinLoginDigits[index] && index > 0) {
        e.preventDefault();
        const next = [...pinLoginDigits];
        next[index - 1] = '';
        setPinLoginInput(next.join(''));
        pinBoxRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      pinBoxRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      pinBoxRefs.current[index + 1]?.focus();
    }
  };

  const handlePinBoxPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setPinLoginError('');
    const raw = e.clipboardData.getData('text') || '';
    const digits = normalizeArabicDigits(raw).replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    setPinLoginInput(digits);
    const focusIdx = Math.min(5, digits.length - 1);
    pinBoxRefs.current[focusIdx]?.focus();
  };

  const handlePinLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = trustedPhone || normalizePhone(loginPhone);
    if (!targetPhone) return;
    setPinLoginError('');

    const cleanPin = normalizeArabicDigits(pinLoginInput).replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setPinLoginError(
        t('يرجى إدخال رمز الـ PIN المكون من 6 أرقام.', 'Please enter your 6-digit PIN.')
      );
      return;
    }

    setIsLoggingInWithPin(true);
    try {
      const res = await loginWithClientPinCloud(targetPhone, cleanPin, lang);
      if (!res.ok) {
        if (res.needsPinSetup) {
          onSetPendingPostAuthFlow?.({
            phone: targetPhone,
            stage: 'pin_setup',
            isPinReset: false,
          });
          setNewPinInput('');
          setConfirmPinInput('');
          setPinSetupError('');
          setAuthStage('pin_setup');
          return;
        }
        if (res.fallbackToOtp) {
          const sec = await requestAccountSecurityOtpCloud(targetPhone, { forceNew: true });
          onSetPendingOtpPhone(targetPhone);
          setOtpExpiresAt(sec.otpExpiresAt || null);
          setOtpPurpose('first_login');
          setOtpInput('');
          setOtpError(res.error || '');
          setAuthStage('otp_verify');
          return;
        }
        setPinLoginError(
          res.error || t('الرقم السري (PIN) غير صحيح.', 'Incorrect 6-digit PIN.')
        );
        return;
      }

      setSavedClientPhone(targetPhone);
      setPinLoginInput('');
      setAuthStage('phone_entry');
      onSetPendingOtpPhone(null);
      onSetPendingPostAuthFlow?.(null);
      onClearSessionExpiredAlert?.();
      onChangeSubTab('account');
    } finally {
      setIsLoggingInWithPin(false);
    }
  };

  const handleSwitchPinLoginToForgotOtp = async () => {
    const targetPhone = trustedPhone || normalizePhone(loginPhone);
    if (!targetPhone) return;
    setPinLoginError('');
    setIsLoggingInWithPin(true);
    try {
      const res = await requestAccountSecurityOtpCloud(targetPhone, { forceNew: true });
      if (!res.ok) {
        setPinLoginError(
          res.error || t('تعذر إرسال طلب استعادة الرقم السري.', 'Could not start PIN recovery.')
        );
        return;
      }
      setOtpPurpose('forgot_pin');
      setOtpExpiresAt(res.otpExpiresAt || null);
      setOtpInfoBanner(
        t(
          'تم توليد كود تفعيل جديد (OTP) وإرسال إشعار فوري للإدارة. اطلبه عبر واتساب أو أدخل الكود لإعادة تعيين الرقم السري (PIN) الخاص بك.',
          'A fresh OTP was generated and an instant alert was sent to Management. Request it via WhatsApp or enter it below to reset your PIN.'
        )
      );
      onSetPendingOtpPhone(targetPhone);
      setOtpInput('');
      setOtpError('');
      setAuthStage('otp_verify');
    } finally {
      setIsLoggingInWithPin(false);
    }
  };

  const handleIssueFreshOtpCode = async () => {
    const targetPhone = pendingOtpPhone || trustedPhone || normalizePhone(loginPhone);
    if (!targetPhone) return;
    setOtpError('');
    setIsInitiatingOtp(true);
    try {
      if (otpPurpose === 'forgot_pin') {
        const res = await requestAccountSecurityOtpCloud(targetPhone, { forceNew: true });
        if (res.ok) {
          setOtpExpiresAt(res.otpExpiresAt || null);
          setOtpInput('');
          setOtpInfoBanner(
            t(
              'تم إصدار كود تفعيل جديد (6 أرقام) صالح لمدة 24 ساعة. اطلبه عبر واتساب الآن.',
              'A new 6-digit OTP valid for 24 hours has been issued. Request it via WhatsApp now.'
            )
          );
        }
      } else {
        const res = await initiateTravelerOtpLoginCloud('', '', targetPhone, { forceNew: true });
        if (res.ok) {
          setOtpExpiresAt(res.otpExpiresAt || null);
          setOtpInput('');
          setOtpInfoBanner(
            t(
              'تم إصدار كود تفعيل جديد (6 أرقام) صالح لمدة 24 ساعة. اطلبه عبر واتساب الآن.',
              'A new 6-digit OTP valid for 24 hours has been issued. Request it via WhatsApp now.'
            )
          );
        }
      }
    } finally {
      setIsInitiatingOtp(false);
    }
  };

  const otpDigits = Array.from({ length: 6 }, (_, i) => {
    const clean = normalizeArabicDigits(otpInput).replace(/\D/g, '');
    return clean[i] || '';
  });

  const handleOtpBoxChange = (index: number, rawValue: string) => {
    setOtpError('');
    const digits = normalizeArabicDigits(rawValue).replace(/\D/g, '');

    if (!digits) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpInput(next.join(''));
      return;
    }

    if (digits.length > 1) {
      const pasted = digits.slice(0, 6);
      setOtpInput(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      otpBoxRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digits;
    setOtpInput(next.join(''));
    if (index < 5) {
      otpBoxRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpBoxKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!otpDigits[index] && index > 0) {
        e.preventDefault();
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpInput(next.join(''));
        otpBoxRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpBoxRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpBoxRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setOtpError('');
    const raw = e.clipboardData.getData('text') || '';
    const digits = normalizeArabicDigits(raw).replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    setOtpInput(digits);
    const focusIdx = Math.min(5, digits.length - 1);
    otpBoxRefs.current[focusIdx]?.focus();
  };

  // Step 2: Submit 6-digit OTP -> Routes directly to PIN Setup (if missing/forgot) OR immediate 12h session
  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = pendingOtpPhone || trustedPhone;
    if (!targetPhone) return;
    setOtpError('');

    const cleanOtp = normalizeArabicDigits(otpInput).replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setOtpError(
        t('يرجى إدخال كود الدخول المكون من 6 أرقام.', 'Please enter the 6-digit login code.')
      );
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const res = await verifyLoginOtpCloud(targetPhone, cleanOtp, lang);
      if (!res.ok) {
        setOtpError(res.error || t('كود الدخول غير صحيح.', 'Invalid login code.'));
        return;
      }

      const verifiedPhone = res.profile?.phone || targetPhone;
      setTrustedPhone(verifiedPhone);
      setSavedClientPhone(verifiedPhone);
      if (res.profile?.name) setDetectedClientName(res.profile.name);
      setOtpInput('');

      if (res.needsPinSetup || otpPurpose === 'forgot_pin') {
        const flow: PendingPostAuthFlow = {
          phone: verifiedPhone,
          stage: 'pin_setup',
          isPinReset: otpPurpose === 'forgot_pin',
        };
        onSetPendingPostAuthFlow?.(flow);
        setNewPinInput('');
        setConfirmPinInput('');
        setPinSetupError('');
        setAuthStage('pin_setup');
        return;
      }

      // Already has PIN -> save phone permanently in localStorage & unlock 12-hour session immediately
      startTravelerSession(verifiedPhone, 'trusted', {
        persistInLocalStorage: true,
        cloudRegistered: true,
      });
      onSetPendingOtpPhone(null);
      onSetPendingPostAuthFlow?.(null);
      onClearSessionExpiredAlert?.();
      setAuthStage('phone_entry');
      onChangeSubTab('account');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Step 3: Save New / Reset 6-Digit Personal PIN -> Save phone permanently & open 12h session immediately
  const handleSaveNewPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = pendingPostAuthFlow?.phone || pendingOtpPhone || trustedPhone;
    if (!targetPhone) return;
    setPinSetupError('');

    const cleanNew = normalizeArabicDigits(newPinInput).replace(/\D/g, '');
    const cleanConfirm = normalizeArabicDigits(confirmPinInput).replace(/\D/g, '');

    if (cleanNew.length !== 6) {
      setPinSetupError(
        t(
          'يجب أن يتكون الرقم السري (PIN) من 6 أرقام بالضبط.',
          'Your personal PIN must be exactly 6 digits.'
        )
      );
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setPinSetupError(
        t(
          'رمزا الـ PIN غير متطابقين. يرجى التأكد وإدخال نفس الـ 6 أرقام.',
          'The two PIN entries do not match. Please enter the same 6 digits.'
        )
      );
      return;
    }

    setIsSavingPin(true);
    try {
      const updated = await completePinSetupSessionCloud(targetPhone, cleanNew);
      if (!updated) {
        setPinSetupError(
          t('تعذر حفظ الرقم السري. يرجى المحاولة مرة أخرى.', 'Could not save PIN. Please try again.')
        );
        return;
      }

      setNewPinInput('');
      setConfirmPinInput('');
      setOtpPurpose('first_login');
      onSetPendingOtpPhone(null);
      onSetPendingPostAuthFlow?.(null);
      onClearSessionExpiredAlert?.();
      setAuthStage('phone_entry');
      onChangeSubTab('account');
    } finally {
      setIsSavingPin(false);
    }
  };

  // Client Header Notification Bell Modal Handlers
  const handleEnableClientBellPush = async () => {
    if (isActivatingClientPush || !activeTraveler) return;
    setIsActivatingClientPush(true);
    setClientBellFeedback(null);
    playChatNotificationChime(true);
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([220, 100, 220]);
      }
    } catch {}

    try {
      const res = await requestAndGetFcmToken(siteConfig.fcmVapidKey);
      setClientBellPermission(res.permission);
      if (!res.ok) {
        if (res.permission === 'unsupported' && isRunningInApp()) {
          await saveClientFcmTokenCloud(activeTraveler.phone, res.token || '', true);
          setClientBellFeedback({
            type: 'info',
            text: t(
              'تم تشغيل نغمة التنبيه داخل التطبيق ✅ — اسمح بإشعارات التطبيق من إعدادات الهاتف لشريط التنبيهات.',
              'In-app chime active ✅ — allow notifications in Android settings for top-bar alerts.'
            ),
          });
          return;
        }
        setClientBellFeedback({
          type: 'error',
          text:
            res.permission === 'denied'
              ? t(
                  'حالة الإذن: مرفوضة من إعدادات المتصفح أو الهاتف ❌ — يرجى السماح بالإشعارات من الإعدادات.',
                  'Permission blocked in browser/phone settings ❌ — enable Notifications in settings.'
                )
              : res.error || t('تعذر تفعيل الإشعارات حالياً.', 'Could not enable notifications.'),
        });
        return;
      }

      await saveClientFcmTokenCloud(activeTraveler.phone, res.token, true);
      await showBrowserPushNotification({
        title: 'مسارك للإنجاز السياحي',
        body: t(
          'تم تفعيل إشعاراتك الفورية بنجاح ✅ ستصلك تنبيهات عند أي رسالة أو تحديث لطلبك.',
          'Instant notifications enabled ✅ You will receive alerts for messages and order updates.'
        ),
        tag: `masarik-client-welcome-${Date.now()}`,
        data: { role: 'client', action: 'chat', phone: activeTraveler.phone },
      });
      setClientBellFeedback({
        type: 'success',
        text: t('تم تفعيل إشعارات الهاتف بنجاح ✅', 'Phone push notifications enabled successfully ✅'),
      });
    } catch {
      setClientBellFeedback({
        type: 'error',
        text: t('حدث خطأ أثناء حفظ إعدادات الإشعارات.', 'Failed to save notification settings.'),
      });
    } finally {
      setIsActivatingClientPush(false);
    }
  };

  const handleTestClientBellPush = async () => {
    if (isTestingClientPush || !activeTraveler) return;
    setIsTestingClientPush(true);
    setClientBellFeedback(null);
    try {
      playChatNotificationChime(true);
      try {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate([240, 110, 240]);
        }
      } catch {}

      let currentPerm = getBrowserNotificationPermission();
      if (currentPerm === 'default') {
        const res = await requestAndGetFcmToken(siteConfig.fcmVapidKey);
        currentPerm = res.permission;
        setClientBellPermission(res.permission);
        if (res.ok && res.token) {
          await saveClientFcmTokenCloud(activeTraveler.phone, res.token, true);
        }
      }

      const shown = await showBrowserPushNotification({
        title: t('مسارك للإنجاز السياحي — اختبار الإشعار 🔔', 'Masarik Tourism — Test Alert 🔔'),
        body: t('صوت وتنبيه الإشعارات يعمل بنجاح على جهازك! 🎉', 'Notifications and chime are working properly! 🎉'),
        tag: `masarik-client-test-${Date.now()}`,
        data: { role: 'client', action: 'chat', phone: activeTraveler.phone },
      });

      setClientBellFeedback({
        type: 'success',
        text: shown
          ? t('تم إطلاق إشعار ونغمة الاختبار بنجاح 🔔', 'Test alert & chime sent successfully 🔔')
          : t('تم تشغيل نغمة التنبيه بنجاح 🔔', 'Test chime played successfully 🔔'),
      });
    } catch {
      setClientBellFeedback({
        type: 'error',
        text: t('تعذر إطلاق إشعار الاختبار.', 'Failed to send test alert.'),
      });
    } finally {
      setIsTestingClientPush(false);
    }
  };

  const handleStartChangePinOtp = async () => {
    if (!activeTraveler) return;
    setChangePinError('');
    setSecurityFeedback(null);
    setIsProcessingChangePin(true);
    try {
      const res = await requestAccountSecurityOtpCloud(activeTraveler.phone);
      if (!res.ok) {
        setSecurityFeedback({
          type: 'error',
          text: res.error || t('تعذر بدء التحقق لتغيير رمز الـ PIN.', 'Failed to initiate PIN change OTP.'),
        });
        return;
      }
      setChangePinOtpInput('');
      setChangePinNewInput('');
      setChangePinConfirmInput('');
      setChangePinStep('otp');
    } finally {
      setIsProcessingChangePin(false);
    }
  };

  const handleVerifyChangePinOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTraveler) return;
    setChangePinError('');
    const cleanOtp = normalizeArabicDigits(changePinOtpInput).replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setChangePinError(
        t('يرجى إدخال كود التحقق المكون من 6 أرقام.', 'Please enter the 6-digit verification code.')
      );
      return;
    }

    setIsProcessingChangePin(true);
    try {
      const res = await verifyAccountSecurityOtpCloud(activeTraveler.phone, cleanOtp, lang);
      if (!res.ok) {
        setChangePinError(res.error || t('كود التحقق غير صحيح.', 'Invalid verification code.'));
        return;
      }
      setChangePinOtpInput('');
      setChangePinStep('new_pin');
    } finally {
      setIsProcessingChangePin(false);
    }
  };

  const handleSubmitNewAccountPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTraveler) return;
    setChangePinError('');

    const cleanNew = normalizeArabicDigits(changePinNewInput).replace(/\D/g, '');
    const cleanConfirm = normalizeArabicDigits(changePinConfirmInput).replace(/\D/g, '');

    if (cleanNew.length !== 6) {
      setChangePinError(
        t('يجب أن يتكون رمز الـ PIN من 6 أرقام بالضبط.', 'PIN must be exactly 6 digits.')
      );
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setChangePinError(
        t('رمزا الـ PIN غير متطابقين.', 'The two PINs do not match.')
      );
      return;
    }

    setIsProcessingChangePin(true);
    try {
      const updated = await setClientPinCloud(activeTraveler.phone, cleanNew);
      if (!updated) {
        setChangePinError(
          t('تعذر تحديث رمز الـ PIN حالياً.', 'Failed to update PIN.')
        );
        return;
      }
      setChangePinStep('idle');
      setChangePinNewInput('');
      setChangePinConfirmInput('');
      setSecurityFeedback({
        type: 'success',
        text: t(
          'تم تحديث رمز الدخول السريع (PIN) بنجاح ومزامنته مع حسابك.',
          'Your 6-digit Quick Login PIN has been updated and synced to your account.'
        ),
      });
    } finally {
      setIsProcessingChangePin(false);
    }
  };

  const handleLogout = () => {
    logoutTravelerSession('manual');
    onSetPendingOtpPhone(null);
    onSetPendingPostAuthFlow?.(null);
    setAuthStage('phone_entry');
    setTrustedPhone('');
    setDetectedClientName('');
    setDetectedAccountType('individual');
    setDetectedCompanyName('');
    setPinLoginInput('');
    onResetDraft();
    setOtpInput('');
    setAuthError('');
    setOtpError('');
    setPinLoginError('');
    setSaveFeedback(null);
    setPassportExtractFeedback(null);
    onGoHome?.();
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const handleCloseCameraModal = () => {
    stopCameraStream();
    setIsCameraModalOpen(false);
    setCapturedSnapshotDataUrl(null);
    setCameraError(null);
  };

  const handleOpenLiveCamera = async () => {
    setCameraError(null);
    setCapturedSnapshotDataUrl(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      cameraFallbackInputRef.current?.click();
      return;
    }

    setIsCameraModalOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setTimeout(() => {
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = stream;
          void cameraVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      stopCameraStream();
      setIsCameraModalOpen(false);
      cameraFallbackInputRef.current?.click();
    }
  };

  const handleCaptureCameraSnapshot = () => {
    const video = cameraVideoRef.current;
    const canvas = cameraCanvasRef.current;
    if (!video || !canvas) return;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 640;
    const size = Math.min(vw, vh);
    const sx = Math.max(0, Math.floor((vw - size) / 2));
    const sy = Math.max(0, Math.floor((vh - size) / 2));
    canvas.width = 520;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 520, 520);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 520, 520);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    setCapturedSnapshotDataUrl(dataUrl);
  };

  const handleConfirmSaveCapturedAvatar = async () => {
    if (!activeTraveler || !capturedSnapshotDataUrl) return;
    setIsUploadingAvatarImmediate(true);
    setSaveFeedback(null);
    setUploadClarityWarning(null);
    try {
      const snapshotDataUrl = capturedSnapshotDataUrl;
      await uploadAndSaveAvatarImmediateCloud(activeTraveler.phone, snapshotDataUrl);
      onUpdateDraft((prev) => ({
        ...prev,
        pendingAvatarPreviewUrl: '',
      }));
      handleCloseCameraModal();
      setSaveFeedback({
        type: 'success',
        text: t(
          'تم التقاط وحفظ صورتك الشخصية بنجاح في السحابة وتحديث حسابك فوراً.',
          'Selfie avatar captured and saved to cloud immediately!'
        ),
      });
      void checkDocumentClarityWithGemini({
        imageBase64: snapshotDataUrl,
        mimeType: 'image/jpeg',
        docCategory: 'avatar',
        lang,
      }).then((clarity) => {
        if (clarity.ok && clarity.result && !clarity.result.isClear) {
          setUploadClarityWarning(
            (isAr ? clarity.result.issueAr : clarity.result.issueEn) ||
              t(
                'تنبيه وضوح: الصورة الشخصية الملتقطة تبدو غير واضحة أو مقصوصة، يرجى إعادة التقاط صورة أوضح.',
                'Clarity Warning: Captured personal photo looks blurry or cropped. Please retake a clearer photo.'
              )
          );
        }
      });
    } catch {
      setCameraError(t('تعذر حفظ الصورة. يرجى المحاولة مجدداً.', 'Failed to save captured photo.'));
    } finally {
      setIsUploadingAvatarImmediate(false);
    }
  };

  // AI OCR Extraction updating lifted draft immediately (supports Passport OR Saudi Visa/Visit docs in Image or PDF)
  const runAutoPassportExtractionIntoDraft = async (
    base64: string,
    mimeType: string,
    syncCloudNow = false
  ) => {
    setIsExtractingPassport(true);
    setPassportExtractFeedback(null);
    setUploadClarityWarning(null);
    try {
      const res = await analyzePassportWithGemini({
        imageBase64: base64,
        mimeType,
        visaType: draft.preferredVisaType,
        lang,
      });

      if (!res.ok || !res.result) {
        setPassportExtractFeedback({
          type: 'info',
          text: res.noKeyConfigured
            ? t(
                'تم إرفاق الملف في المسودة. يمكنك مراجعة أو كتابة البيانات يدوياً ثم الضغط على "حفظ البيانات".',
                'File staged in draft. You can type or adjust details above and click Save Data.'
              )
            : res.error ||
              t(
                'تم إرفاق الملف في المسودة. يمكنك مراجعة البيانات يدوياً ثم الضغط على "حفظ البيانات".',
                'File staged in draft. You can verify details manually and click Save Data.'
              ),
        });
        return;
      }

      const extracted = res.result;

      if (
        extracted.isReadable === false ||
        (extracted.clarityStatus && extracted.clarityStatus !== 'clear')
      ) {
        setUploadClarityWarning(
          (isAr ? extracted.clarityIssueAr : extracted.clarityIssueEn) ||
            t(
              'تنبيه جودة الملف: الملف المرفق غير واضح أو مقصوص. يرجى رفع نسخة أوضح لضمان دقة القراءة.',
              'Clarity Alert: The uploaded file looks blurry, cropped, or obscured. Please upload a clearer scan.'
            )
        );
      }

      const isSaudiVisaDoc =
        extracted.detectedDocumentKind === 'saudi_visa' ||
        Boolean(
          extracted.visaDocumentNumber?.trim() ||
            extracted.saudiSponsorId?.trim() ||
            extracted.portOfEntry?.trim()
        );

      const cleanPassportNo = (extracted.passportNumber || '').trim().toUpperCase();
      const extractedNameEn = (extracted.passportFullNameEn || extracted.fullName || '').trim();
      const extractedNameAr = (extracted.passportFullNameAr || '').trim();
      const nameParts = extractedNameEn ? splitPassportName(extractedNameEn) : null;
      const cleanBirthDate =
        extracted.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.birthDate)
          ? extracted.birthDate
          : '';
      const cleanIssueDate =
        extracted.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.issueDate)
          ? extracted.issueDate
          : '';
      const cleanExpiryDate =
        extracted.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(extracted.expiryDate)
          ? extracted.expiryDate
          : '';
      const cleanNationality = (extracted.nationality || '').trim();

      const visaDocNo = (extracted.visaDocumentNumber || '').trim();
      const sponsorId = (extracted.saudiSponsorId || '').trim();
      const sponsorName = (extracted.sponsorName || '').trim();
      const sponsorPhone = (extracted.sponsorPhone || '').trim();
      const visaValidUntil = (extracted.visaApplicationValidUntil || '').trim();
      const appNameAr = (extracted.applicantNameAr || '').trim();
      const appNameEn = (extracted.applicantNameEn || '').trim();
      const docPassNo = (extracted.documentPassportNumber || '').trim().toUpperCase();
      const portEntry = (extracted.portOfEntry || '').trim();
      const visitors = Array.isArray(extracted.visitorsList) ? extracted.visitorsList : [];

      const passportPatch: Partial<TravelerProfileDraft> =
        !isSaudiVisaDoc || cleanPassportNo || cleanExpiryDate
          ? {
              ...(cleanPassportNo ? { passportNumber: cleanPassportNo } : {}),
              ...(extractedNameEn
                ? { passportFullName: extractedNameEn, passportFullNameEn: extractedNameEn }
                : {}),
              ...(extractedNameAr ? { passportFullNameAr: extractedNameAr } : {}),
              ...(nameParts?.firstName ? { firstName: nameParts.firstName } : {}),
              ...(nameParts?.lastName ? { lastName: nameParts.lastName } : {}),
              ...(cleanBirthDate ? { birthDate: cleanBirthDate } : {}),
              ...(cleanIssueDate ? { passportIssueDate: cleanIssueDate } : {}),
              ...(cleanExpiryDate ? { passportExpiryDate: cleanExpiryDate } : {}),
              ...(cleanNationality ? { nationality: cleanNationality } : {}),
            }
          : {};

      const visaPatch: Partial<TravelerProfileDraft> = {
        ...(visaDocNo ? { visaDocumentNumber: visaDocNo } : {}),
        ...(sponsorId ? { saudiSponsorId: sponsorId } : {}),
        ...(sponsorName ? { sponsorName } : {}),
        ...(sponsorPhone ? { sponsorPhone } : {}),
        ...(visaValidUntil ? { visaApplicationValidUntil: visaValidUntil } : {}),
        ...(appNameAr ? { applicantNameAr: appNameAr } : {}),
        ...(appNameEn ? { applicantNameEn: appNameEn } : {}),
        ...(docPassNo ? { documentPassportNumber: docPassNo } : {}),
        ...(portEntry ? { portOfEntry: portEntry } : {}),
        ...(visitors.length > 0 ? { visitorsList: visitors } : {}),
      };

      const combinedPatch = { ...passportPatch, ...visaPatch };

      if (Object.keys(combinedPatch).length > 0) {
        onUpdateDraft((prev) => ({
          ...prev,
          ...combinedPatch,
          isDirty: syncCloudNow ? prev.isDirty : true,
        }));
        if (syncCloudNow && activeTraveler) {
          updateTravelerProfileDetails(activeTraveler.phone, combinedPatch);
        }

        setAiExtractedBadge(true);
        const summaryLabel = isSaudiVisaDoc
          ? visaDocNo || sponsorId || appNameAr || appNameEn
          : cleanPassportNo || extractedNameEn || extractedNameAr;
        setPassportExtractFeedback({
          type: 'success',
          text: isSaudiVisaDoc
            ? t(
                `تم التعرّف تلقائياً على مستند التأشيرة/الزيارة واستخراج بياناته ✨ (${summaryLabel}).`,
                `Saudi Visa/Visit document auto-detected & extracted with AI ✨ (${summaryLabel}).`
              )
            : t(
                `تمت القراءة بالذكاء الاصطناعي ✨ وتعبئة بيانات جواز السفر (${summaryLabel}).`,
                `Passport extracted with AI ✨ (${summaryLabel}).`
              ),
        });
      } else {
        setPassportExtractFeedback({
          type: 'info',
          text: t(
            'تم إرفاق الملف، ولم تظهر البيانات بوضوح كافٍ. يرجى كتابتها يدوياً أو رفع نسخة أوضح.',
            'File attached, but details were not clearly legible. Please enter them manually or upload a clearer file.'
          ),
        });
      }
    } catch {
      setPassportExtractFeedback({
        type: 'info',
        text: t(
          'تم إرفاق الملف في المسودة. يرجى مراجعة البيانات ثم الضغط على "حفظ البيانات".',
          'File staged in draft. Please verify details and click Save Data.'
        ),
      });
    } finally {
      setIsExtractingPassport(false);
    }
  };

  const inspectUploadedImageClarity = async (
    base64OrDataUrl: string,
    mimeType: string,
    docCategory: string
  ) => {
    try {
      const clarity = await checkDocumentClarityWithGemini({
        imageBase64: base64OrDataUrl,
        mimeType,
        docCategory,
        lang,
      });
      if (clarity.ok && clarity.result && !clarity.result.isClear) {
        setUploadClarityWarning(
          (isAr ? clarity.result.issueAr : clarity.result.issueEn) ||
            t(
              'تنبيه وضوح المستند: الصورة المرفوعة تبدو غير واضحة أو مقصوصة. يرجى إعادة رفع صورة واضحة لضمان سرعة الإنجاز.',
              'Document Clarity Alert: Uploaded image appears blurry, cropped, or illegible. Please upload a clearer photo.'
            )
        );
      }
    } catch {
      // Ignore clarity check error silently
    }
  };

  const handleStageAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveFeedback(null);
    setUploadClarityWarning(null);
    setIsUploadingAvatarImmediate(true);
    try {
      const compressed = await compressImageToDataUrl(file, 520, 0.82);
      if (activeTraveler) {
        await uploadAndSaveAvatarImmediateCloud(activeTraveler.phone, compressed.dataUrl);
        onUpdateDraft((prev) => ({
          ...prev,
          pendingAvatarPreviewUrl: '',
        }));
        setSaveFeedback({
          type: 'success',
          text: t(
            'تم رفع وحفظ الصورة الشخصية فوراً في حسابك بنجاح.',
            'Personal photo uploaded and saved immediately!'
          ),
        });
      } else {
        onUpdateDraft((prev) => ({
          ...prev,
          pendingAvatarPreviewUrl: compressed.dataUrl,
          isDirty: true,
        }));
      }
      void inspectUploadedImageClarity(compressed.base64, compressed.mimeType, 'avatar');
    } catch {
      setSaveFeedback({
        type: 'error',
        text: t(
          'تعذر معالجة الصورة الشخصية. يرجى اختيار صورة بصيغة JPG أو PNG.',
          'Could not process personal photo. Please select a valid JPG or PNG file.'
        ),
      });
    } finally {
      setIsUploadingAvatarImmediate(false);
    }
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (cameraFallbackInputRef.current) cameraFallbackInputRef.current.value = '';
  };

  const handleStagePassportPhotoFromAccount = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveFeedback(null);
    setUploadClarityWarning(null);
    try {
      const payload = await readFileAsAiDataUrl(file, 1100, 0.76);
      const docId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      onUpdateDraft((prev) => ({
        ...prev,
        pendingDocuments: [
          {
            id: docId,
            label: payload.isPdf
              ? t('جواز السفر / مستند (PDF)', 'Passport / Document (PDF)')
              : t('صورة جواز السفر', 'Passport Copy'),
            docType: 'passport',
            fileName: payload.fileName,
            dataUrl: payload.dataUrl,
          },
          ...prev.pendingDocuments,
        ],
        isDirty: true,
      }));
      void runAutoPassportExtractionIntoDraft(payload.base64, payload.mimeType);
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : t(
                'تعذر قراءة ملف جواز السفر (صورة أو PDF).',
                'Could not read passport file (image or PDF).'
              ),
      });
    }
    if (accountPassportInputRef.current) accountPassportInputRef.current.value = '';
  };

  const handleStageWalletDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !activeTraveler) return;
    setSaveFeedback(null);
    setUploadClarityWarning(null);

    const hasPdfOrBatch =
      files.length > 1 ||
      files.some(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );

    if (hasPdfOrBatch) {
      setIsUploadingBatchDocs(true);
      try {
        const res = await uploadBatchFilesToTravelerCloud(
          activeTraveler.phone,
          files,
          docType,
          docLabel.trim()
        );
        if (res.uploadedCount > 0) {
          setSaveFeedback({
            type: 'success',
            text: t(
              `تم رفع ${res.uploadedCount} ملف/مستند بنجاح إلى محفظتك السحابية.`,
              `Successfully uploaded ${res.uploadedCount} file(s) to your cloud wallet.`
            ),
          });
          const scannableFile = files.find(
            (f) =>
              f.type === 'application/pdf' ||
              f.name.toLowerCase().endsWith('.pdf') ||
              f.type.startsWith('image/')
          );
          if (scannableFile) {
            void readFileAsAiDataUrl(scannableFile, 1100, 0.76)
              .then((payload) => {
                if (docType === 'passport' || docType === 'visa' || docType === 'other' || payload.isPdf) {
                  void runAutoPassportExtractionIntoDraft(payload.base64, payload.mimeType, true);
                } else {
                  void inspectUploadedImageClarity(payload.base64, payload.mimeType, docType);
                }
              })
              .catch(() => {});
          }
        }
        if (res.errors.length > 0) {
          setSaveFeedback({
            type: 'error',
            text: res.errors[0],
          });
        }
      } finally {
        setIsUploadingBatchDocs(false);
        if (walletFileInputRef.current) walletFileInputRef.current.value = '';
      }
      return;
    }

    const file = files[0];
    try {
      const payload = await readFileAsAiDataUrl(file, 1100, 0.76);
      const docId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      onUpdateDraft((prev) => ({
        ...prev,
        pendingDocuments: [
          {
            id: docId,
            label: docLabel.trim() || t('مستند مسافر', 'Traveler Document'),
            docType,
            fileName: payload.fileName,
            dataUrl: payload.dataUrl,
          },
          ...prev.pendingDocuments,
        ],
        isDirty: true,
      }));

      if (docType === 'passport' || docType === 'visa' || docType === 'other') {
        void runAutoPassportExtractionIntoDraft(payload.base64, payload.mimeType);
      } else {
        void inspectUploadedImageClarity(payload.base64, payload.mimeType, docType);
      }
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : t('تعذر معالجة الملف المختار.', 'Could not process selected file.'),
      });
    }
    if (walletFileInputRef.current) walletFileInputRef.current.value = '';
  };

  const handleRemoveDocument = (docId: string, isPendingStaged: boolean) => {
    setSaveFeedback(null);
    onUpdateDraft((prev) => {
      if (isPendingStaged) {
        return {
          ...prev,
          pendingDocuments: prev.pendingDocuments.filter((d) => d.id !== docId),
          isDirty: true,
        };
      }
      return {
        ...prev,
        removedDocIds: prev.removedDocIds.includes(docId)
          ? prev.removedDocIds
          : [...prev.removedDocIds, docId],
        isDirty: true,
      };
    });
  };

  // Compute merged document list reflecting uncommitted draft additions & removals
  const committedKeptDocs = (activeTraveler?.documents || []).filter(
    (d) => !draft.removedDocIds.includes(d.id)
  );
  const combinedDocuments: Array<
    | (typeof draft.pendingDocuments[number] & { isStaged: true })
    | (TravelerDocument & { isStaged: false })
  > = [
    ...draft.pendingDocuments.map((d) => ({ ...d, isStaged: true as const })),
    ...committedKeptDocs.map((d) => ({ ...d, isStaged: false as const })),
  ];

  const effectiveAvatarUrl = draft.pendingAvatarPreviewUrl || activeTraveler?.avatarUrl || '';
  const hasPassportScan = combinedDocuments.some((d) => d.docType === 'passport');
  const latestPassportScan = combinedDocuments.find((d) => d.docType === 'passport');

  const handleCommitSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeTraveler) return;
    setSaveFeedback(null);

    const missingFields: string[] = [];
    if (!draft.firstName.trim()) missingFields.push(t('الاسم الأول', 'First Name'));
    if (!draft.lastName.trim()) missingFields.push(t('الاسم الأخير', 'Last Name'));
    if (!draft.passportNumber.trim()) missingFields.push(t('رقم جواز السفر', 'Passport Number'));
    if (!hasPassportScan) missingFields.push(t('صورة جواز السفر', 'Passport Photo'));
    if (!effectiveAvatarUrl) missingFields.push(t('الصورة الشخصية', 'Personal Photo'));

    if (missingFields.length > 0) {
      setSaveFeedback({
        type: 'error',
        text: t(
          `يرجى استكمال الحقول الإلزامية قبل الحفظ: ${missingFields.join('، ')}.`,
          `Please complete required fields before saving: ${missingFields.join(', ')}.`
        ),
      });
      if (subTab !== 'account') {
        onChangeSubTab('account');
      }
      return;
    }

    setIsSavingAll(true);
    try {
      await commitTravelerProfileDraftCloud(activeTraveler.phone, draft);
      onResetDraft();
      setSaveFeedback({
        type: 'success',
        text: t(
          'تم حفظ جميع بياناتك وصورك بنجاح ومزامنتها سحابياً.',
          'All profile details and photos have been saved and synced.'
        ),
      });
      setTimeout(() => setSaveFeedback(null), 4000);
    } catch {
      setSaveFeedback({
        type: 'error',
        text: t(
          'حدث خطأ أثناء الحفظ السحابي. يرجى المحاولة مرة أخرى.',
          'An error occurred while saving to cloud. Please try again.'
        ),
      });
    } finally {
      setIsSavingAll(false);
    }
  };

  // Clean emoji-free WhatsApp follow-up message
  const handleSendWalletSummaryWhatsApp = () => {
    if (!activeTraveler) return;
    const names = getTravelerDisplayNames(activeTraveler);
    const displayName =
      `${draft.firstName || names.firstName} ${draft.lastName || names.lastName}`.trim() ||
      activeTraveler.name;
    const msg =
      lang === 'en'
        ? `Hello Masarik Tourism, I am contacting you regarding my Traveler Profile:
• Name: ${displayName}
• WhatsApp: ${formatPhoneForDisplay(activeTraveler.phone)}
• Passport No: ${draft.passportNumber || activeTraveler.passportNumber || 'Not set'}
• Expiry Date: ${draft.passportExpiryDate || activeTraveler.passportExpiryDate || 'Not set'}
• Documents Saved: ${combinedDocuments.length}
• Current Status: ${translateOrderStatus(activeTraveler.orderStatus, 'en')}
Please advise on the next steps for my application.`
        : `السلام عليكم، أتواصل من حسابي في ملف المسافر بمنصة مسارك للإنجاز السياحي:
• الاسم: ${displayName}
• رقم الواتساب: ${formatPhoneForDisplay(activeTraveler.phone)}
• رقم الجواز: ${draft.passportNumber || activeTraveler.passportNumber || 'غير مسجل'}
• انتهاء الجواز: ${draft.passportExpiryDate || activeTraveler.passportExpiryDate || 'غير مسجل'}
• المستندات بالمحفظة: ${combinedDocuments.length}
• الحالة الحالية: ${translateOrderStatus(activeTraveler.orderStatus, 'ar')}
أرجو متابعة طلبي وإفادتي بالخطوات القادمة.`;
    openWhatsApp(msg);
  };

  // ==================== LOGGED-OUT FULL-PAGE AUTHENTICATION FLOW ====================
  if (!activeTraveler) {
    if (isSuperAdmin) {
      const gmName =
        siteConfig.personalManagerName &&
        siteConfig.personalManagerName !== 'الحساب الشخصي للمدير العام'
          ? siteConfig.personalManagerName
          : SUPER_ADMIN_DISPLAY_NAME;
      const gmPhone = siteConfig.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
      const gmEmail = siteConfig.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
      const sortedAdminThreads = Object.values(adminChatThreads || {}).sort((a, b) => {
        const ua = a.unreadAdminCount || 0;
        const ub = b.unreadAdminCount || 0;
        if (ua !== ub) return ub - ua;
        return (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '');
      });
      const totalUnreadMessages = sortedAdminThreads.reduce(
        (sum, th) => sum + (th.unreadAdminCount || 0),
        0
      );
      const activeOrdersList = adminTravelers.filter(
        (tr) => hasClientActiveOrder(tr) && !isClientOrderCompleted(tr)
      );
      const pendingOtpCount = adminTravelers.filter((tr) => !isClientAccountVerified(tr)).length;

      return (
        <div className="min-h-[75vh] bg-[#FAF9F6] pb-24 md:pb-16 pt-6 px-3 sm:px-4" dir={dir}>
          <div className="max-w-3xl mx-auto space-y-4">
            <div
              data-testid="traveler-tab-super-admin-card"
              className="bg-white rounded-3xl border-2 border-[#C6A052] shadow-md overflow-hidden"
            >
              <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white p-5 sm:p-6 border-b-2 border-[#C6A052]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-[#C6A052] text-[#0A1926] flex items-center justify-center shrink-0">
                      <Crown className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-base sm:text-lg font-black text-white break-words">
                          {`${gmName} - ${gmPhone}`}
                        </h1>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10.5px] font-black">
                          <Shield className="w-3 h-3 shrink-0" />
                          <span>{t('صلاحيات الإدارة الكاملة', 'Full Administrative Privileges')}</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#E5C887] font-mono" dir="ltr">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{gmPhone}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span>{gmEmail}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  {onGoHome && (
                    <button
                      type="button"
                      onClick={onGoHome}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      <BackArrow className="w-3.5 h-3.5" />
                      <span>{t('الرئيسية', 'Home')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-4">
                {/* Real-time Routed Metrics Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAdminDashboardTab?.('live_chat')}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:border-[#C6A052] text-start transition cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">
                        {t('رسائل العملاء الواردة', 'Incoming Client Messages')}
                      </span>
                      <strong className="text-lg font-black text-[#0F2438] tabular-nums">
                        {totalUnreadMessages}
                      </strong>
                    </div>
                    <MessageCircle
                      className={`w-5 h-5 shrink-0 ${
                        totalUnreadMessages > 0 ? 'text-red-600' : 'text-[#0284C7]'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenAdminDashboardTab?.('individuals')}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:border-[#C6A052] text-start transition cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">
                        {t('تنبيهات الطلبات الجديدة والجارية', 'New & Active Orders')}
                      </span>
                      <strong className="text-lg font-black text-[#0F2438] tabular-nums">
                        {activeOrdersList.length}
                      </strong>
                    </div>
                    <Inbox className="w-5 h-5 text-[#C6A052] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenAdminDashboardTab?.('messages_otp')}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:border-[#C6A052] text-start transition cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">
                        {t('إشعارات وتفعيلات OTP', 'OTP & Pending Alerts')}
                      </span>
                      <strong className="text-lg font-black text-[#0F2438] tabular-nums">
                        {pendingOtpCount}
                      </strong>
                    </div>
                    <Bell className="w-5 h-5 text-amber-600 shrink-0" />
                  </button>
                </div>

                {/* Live Incoming Messages Feed */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#0F2438] flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 text-[#0284C7]" />
                      <span>
                        {t(
                          'أحدث الرسائل الموجهة مباشرة لحساب المدير العام',
                          'Latest Messages Routed to Super Admin Profile'
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAdminChat?.()}
                      className="text-[11px] font-black text-[#0284C7] hover:underline cursor-pointer"
                    >
                      {t('فتح صندوق المحادثات', 'Open Inbox')}
                    </button>
                  </div>

                  {sortedAdminThreads.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {t('لا توجد رسائل واردة حالياً.', 'No incoming messages right now.')}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {sortedAdminThreads.slice(0, 4).map((th) => (
                        <button
                          key={th.phoneId}
                          type="button"
                          onClick={() => onOpenAdminChat?.(th.phoneId)}
                          className="w-full text-start px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#C6A052] flex items-center justify-between gap-2 transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-black text-[#0F2438] block truncate">
                              {th.clientName || formatPhoneForDisplay(th.phoneId)}
                            </span>
                            <span className="text-[11px] text-slate-500 block truncate">
                              {th.lastMessageText}
                            </span>
                          </div>
                          {(th.unreadAdminCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black tabular-nums shrink-0">
                              {th.unreadAdminCount}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Executive Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAdminMode('dashboard')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    <span>{t('فتح لوحة الإدارة الكاملة', 'Open Full Admin Dashboard')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openControlCenter}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-[#C6A052] text-[#0F2438] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#C6A052] shrink-0" />
                    <span>{t('⚙️ مركز التحكم الشامل', '⚙️ Control Center')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePersonalAccountMode}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#0F2438] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>
                      {isPersonalMode
                        ? t('العودة لوضع المدير العام', 'Switch to General Manager')
                        : t('تفعيل شريط الحساب الشخصي', 'Activate Personal Mode Bar')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const activeAuthPhone = pendingPostAuthFlow?.phone || pendingOtpPhone || trustedPhone || '';
    const isPinResetFlow = Boolean(pendingPostAuthFlow?.isPinReset || otpPurpose === 'forgot_pin');

    const resetToPhoneEntry = (clearSaved = false) => {
      if (clearSaved) {
        clearSavedClientPhone();
        setTrustedPhone('');
        setLoginPhone('');
        setDetectedClientName('');
        setDetectedAccountType('individual');
        setDetectedCompanyName('');
      }
      onSetPendingOtpPhone(null);
      onSetPendingPostAuthFlow?.(null);
      setOtpInput('');
      setOtpError('');
      setOtpInfoBanner('');
      setPinLoginInput('');
      setPinLoginError('');
      setAuthError('');
      setNewPinInput('');
      setConfirmPinInput('');
      setPinSetupError('');
      setAuthStage('phone_entry');
    };

    const headerTitle =
      authStage === 'pin_login'
        ? t('الدخول السريع بالرقم السري (PIN)', 'Quick 6-Digit PIN Sign In')
        : authStage === 'otp_verify'
        ? isPinResetFlow
          ? t('استعادة الرقم السري (PIN) عبر واتساب', 'Recover PIN via WhatsApp')
          : t('تفعيل الحساب لمرة واحدة (OTP)', 'One-Time Account Activation (OTP)')
        : authStage === 'pin_setup'
        ? isPinResetFlow
          ? t('تعيين رقم سري (PIN) جديد', 'Set New 6-Digit PIN')
          : t('تعيين الرقم السري الخاص بك (PIN)', 'Create Your 6-Digit Security PIN')
        : authStage === 'register_details'
        ? t('إنشاء ملف مسافر جديد', 'Create New Traveler Profile')
        : t('دخول أو إنشاء ملف المسافر', 'Traveler Profile Sign In');

    const headerSubtitle =
      authStage === 'pin_login'
        ? t(
            'أدخل الرقم السري المكون من 6 أرقام لفتح حسابك فوراً',
            'Enter your 6-digit PIN to unlock your account instantly'
          )
        : authStage === 'otp_verify'
        ? t(
            'التفعيل يتم لمرة واحدة فقط عبر الكود أو رابط الواتساب أو التفعيل الفوري من الإدارة',
            'One-time verification via OTP code, WhatsApp link, or instant Admin activation'
          )
        : authStage === 'pin_setup'
        ? t(
            'يُحفظ رقم هاتفك على هذا الجهاز وستستخدم هذا الـ PIN للدخول اليومي',
            'Your phone stays saved on this device and this PIN secures daily sign-ins'
          )
        : t(
            'بوابة المسافر لمتابعة التأشيرات، رفع الجوازات، والتواصل الفوري مع الإدارة',
            'Traveler portal for visa tracking, passport wallet, and direct chat'
          );

    return (
      <div className="min-h-[75vh] bg-[#FAF9F6] pb-24 md:pb-16 pt-6 px-3 sm:px-4" dir={dir}>
        <div className="max-w-lg mx-auto space-y-4">
          {sessionExpiredAlert && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                <span>{sessionExpiredAlert}</span>
              </div>
              {onClearSessionExpiredAlert && (
                <button
                  type="button"
                  onClick={onClearSessionExpiredAlert}
                  className="text-red-700 hover:text-red-950 p-1 cursor-pointer"
                  aria-label={t('إغلاق', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {magicLinkFeedback && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{magicLinkFeedback}</span>
              </div>
              {onClearMagicLinkFeedback && (
                <button
                  type="button"
                  onClick={onClearMagicLinkFeedback}
                  className="text-amber-800 hover:text-amber-950 p-1 cursor-pointer"
                  aria-label={t('إغلاق', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Clean Navy/Gold Header */}
            <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white p-5 sm:p-6 border-b-2 border-[#C6A052]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#C6A052]/20 border border-[#C6A052]/60 text-[#E5C887] flex items-center justify-center shrink-0">
                    {authStage === 'pin_login' || authStage === 'pin_setup' ? (
                      <Lock className="w-5 h-5" />
                    ) : authStage === 'otp_verify' ? (
                      <KeyRound className="w-5 h-5" />
                    ) : (
                      <UserCheck className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h1 className="text-base sm:text-lg font-black text-white">{headerTitle}</h1>
                    <p className="text-xs text-slate-300 mt-0.5">{headerSubtitle}</p>
                  </div>
                </div>

                {onGoHome && (
                  <button
                    type="button"
                    onClick={onGoHome}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <BackArrow className="w-3.5 h-3.5" />
                    <span>{t('الرئيسية', 'Home')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* STAGE 1: WHATSAPP NUMBER ENTRY */}
            {authStage === 'phone_entry' && (
              <form onSubmit={handleCheckPhoneContinue} className="p-5 sm:p-6 space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-600 leading-relaxed space-y-1.5">
                  <p>
                    {t(
                      'أدخل رقم الواتساب الخاص بك للدخول الفوري إلى حسابك أو لإنشاء ملف مسافر جديد بدون انتظار كود تفعيل.',
                      'Enter your WhatsApp number to sign in or create a new profile immediately with zero waiting.'
                    )}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F2438]">
                    <Lock className="w-3.5 h-3.5 text-[#C6A052] shrink-0" />
                    <span>
                      {t(
                        'يبقى رقمك محفوظاً وتُقفل الجلسة تلقائياً بعد 12 ساعة دون نشاط للأمان.',
                        'Your phone stays saved with automatic 12-hour inactivity lock.'
                      )}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                    {t('رقم الواتساب', 'WhatsApp Number')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    dir="ltr"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(digitsOnly(e.target.value, 20))}
                    placeholder="01012345678"
                    autoFocus
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isCheckingPhone}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
                >
                  {isCheckingPhone && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t('متابعة', 'Continue')}</span>
                </button>
              </form>
            )}

            {/* STAGE 1B: NEW CLIENT NAME DETAILS BEFORE OTP */}
            {authStage === 'register_details' && (
              <form onSubmit={handleInitiateLogin} className="p-5 sm:p-6 space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-600 leading-relaxed flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0F2438] block">
                      {t('حساب مسافر جديد لرقم الواتساب:', 'New Traveler Account for WhatsApp:')}
                    </span>
                    <span className="font-black text-[#0F2438] tabular-nums text-sm" dir="ltr">
                      {formatPhoneForDisplay(activeAuthPhone || loginPhone)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetToPhoneEntry(true)}
                    className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer shrink-0"
                  >
                    {t('تغيير الرقم', 'Change')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الأول (حسب الجواز)', 'First Name (as on passport)')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={loginFirstName}
                      onChange={(e) => setLoginFirstName(e.target.value)}
                      placeholder={t('مثال: أحمد', 'e.g. Ahmed')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الأخير (حسب الجواز)', 'Last Name (as on passport)')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={loginLastName}
                      onChange={(e) => setLoginLastName(e.target.value)}
                      placeholder={t('مثال: محمد علي', 'e.g. Mohamed Ali')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                    {authError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="submit"
                    disabled={isInitiatingOtp}
                    className="flex-1 min-h-[46px] py-3 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
                  >
                    {isInitiatingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{t('إنشاء الحساب والدخول مباشرة', 'Create Account & Enter Now')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => resetToPhoneEntry(true)}
                    className="min-h-[46px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    {t('رجوع', 'Back')}
                  </button>
                </div>
              </form>
            )}

            {/* STAGE 2A: SAVED-PHONE QUICK 6-DIGIT PIN LOGIN (12-HOUR AUTO-LOCK) */}
            {authStage === 'pin_login' && (
              <div className="p-5 sm:p-6 space-y-5">
                <div
                  className={`border rounded-2xl p-4 space-y-2 text-center ${
                    detectedAccountType === 'b2b_partner'
                      ? 'bg-gradient-to-br from-[#FAF6EA] to-amber-50 border-[#C6A052]'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  {detectedAccountType === 'b2b_partner' ? (
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#C6A052] to-[#E5C887] text-[#0A1926] text-[11px] font-black shadow-xs">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{t('حساب شركة شريكة (B2B Partner)', 'B2B Corporate Partner Account')}</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F2438] text-[#E5C887] text-[11px] font-black">
                      <Lock className="w-3.5 h-3.5" />
                      <span>{t('دخول سريع بالرقم السري (PIN)', 'Quick 6-Digit PIN Login')}</span>
                    </div>
                  )}
                  {(detectedCompanyName || detectedClientName) && (
                    <span className="text-sm sm:text-base font-black text-[#0F2438] block pt-1">
                      {detectedAccountType === 'b2b_partner'
                        ? t(
                            `مرحباً بشركائنا، ${detectedCompanyName || detectedClientName}`,
                            `Welcome Partner, ${detectedCompanyName || detectedClientName}`
                          )
                        : t(
                            `مرحباً بعودتك، ${detectedClientName}`,
                            `Welcome back, ${detectedClientName}`
                          )}
                    </span>
                  )}
                  <span className="text-sm font-black text-[#0F2438] tabular-nums block" dir="ltr">
                    {formatPhoneForDisplay(activeAuthPhone)}
                  </span>
                </div>

                <form onSubmit={handlePinLoginSubmit} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-[#0F2438]">
                      {t('أدخل الرقم السري (PIN - 6 أرقام)', 'Enter Your 6-Digit Security PIN')}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPinLogin((v) => !v)}
                      className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {showPinLogin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showPinLogin ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}</span>
                    </button>
                  </div>

                  <div dir="ltr" className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-sm mx-auto">
                    {pinLoginDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          pinBoxRefs.current[idx] = el;
                        }}
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handlePinBoxChange(idx, e.target.value)}
                        onKeyDown={(e) => handlePinBoxKeyDown(idx, e)}
                        onPaste={handlePinBoxPaste}
                        onFocus={(e) => e.target.select()}
                        autoFocus={idx === 0}
                        aria-label={t(`الخانة ${idx + 1} من رمز PIN`, `PIN digit ${idx + 1}`)}
                        className={`w-full h-12 sm:h-13 rounded-xl border-2 border-slate-300 bg-slate-50 focus:bg-white text-center text-lg sm:text-xl font-black text-[#0F2438] tabular-nums focus:outline-none focus:border-[#C6A052] focus:ring-2 focus:ring-[#C6A052]/30 transition ${
                          showPinLogin ? '' : '[-webkit-text-security:disc]'
                        }`}
                      />
                    ))}
                  </div>

                  {pinLoginError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                      {pinLoginError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoggingInWithPin}
                    className="w-full min-h-[46px] py-2.5 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    {isLoggingInWithPin && <Loader2 className="w-4 h-4 animate-spin" />}
                    <Lock className="w-4 h-4" />
                    <span>{t('دخول سريع بالرقم السري (PIN)', 'Unlock Account with PIN')}</span>
                  </button>

                  <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isLoggingInWithPin}
                      onClick={() => void handleSwitchPinLoginToForgotOtp()}
                      className="text-xs font-black text-[#0284C7] hover:underline flex items-center gap-1.5 cursor-pointer py-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {t(
                          'نسيت الرقم السري (PIN)؟',
                          'Forgot your PIN?'
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => resetToPhoneEntry(true)}
                      className="text-xs font-bold text-slate-600 hover:text-[#0F2438] cursor-pointer py-1"
                    >
                      {t('تغيير رقم الهاتف / حساب آخر', 'Switch Phone Number')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STAGE 2B: WHATSAPP OTP VERIFICATION (ONE-TIME ACTIVATION OR FORGOT PIN) */}
            {authStage === 'otp_verify' && (() => {
              const remMs = otpRemainingMs;
              const isExpired = remMs !== null && remMs <= 0;
              const totalSec = remMs !== null ? Math.floor(remMs / 1000) : 24 * 3600;
              const remHours = Math.floor(totalSec / 3600);
              const remMins = Math.floor((totalSec % 3600) / 60);
              const remSecs = totalSec % 60;
              const formattedCountdown = `${String(remHours).padStart(2, '0')}:${String(remMins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}`;

              return (
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-center">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F2438] text-[#E5C887] text-[11px] font-black">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {otpPurpose === 'forgot_pin'
                          ? t('استعادة الرقم السري (PIN) عبر OTP', 'PIN Recovery via WhatsApp OTP')
                          : t('تفعيل الحساب لمرة واحدة (OTP)', 'One-Time Account Activation (OTP)')}
                      </span>
                    </div>
                    <span className="text-base font-black text-[#0F2438] tabular-nums block pt-1" dir="ltr">
                      {formatPhoneForDisplay(activeAuthPhone)}
                    </span>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {t(
                        'يمكنك التفعيل بإدخال الكود الرقمي (6 أرقام 0-9) أدناه، أو عبر رابط التفعيل المباشر في الواتساب، أو انتظار التفعيل الفوري من الإدارة.',
                        'Activate using the 6 numeric digits (0-9) below, via WhatsApp activation link, or instant Admin activation.'
                      )}
                    </p>
                  </div>

                  {/* 24-Hour OTP Validity Live Countdown Banner */}
                  <div
                    className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isExpired
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : 'bg-sky-50 border-sky-200 text-[#0F2438]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Clock
                        className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${
                          isExpired ? 'text-red-600' : 'text-[#0284C7]'
                        }`}
                      />
                      <div className="text-xs leading-snug">
                        <span className="font-black block">
                          {isExpired
                            ? t('انتهت صلاحية كود التفعيل (24 ساعة)', 'OTP Code Validity Expired (24 Hours)')
                            : t('صلاحية الكود المحفوظ (24 ساعة)', '24-Hour OTP Validity Active')}
                        </span>
                        <span className="text-[11px] text-slate-600 block mt-0.5">
                          {isExpired
                            ? t(
                                'اضغط على "إصدار كود جديد" بالأسفل لإرسال كود جديد صالح 24 ساعة.',
                                'Tap "Issue New Code" below to generate a fresh 24-hour OTP.'
                              )
                            : t(
                                'يبقى طلبك محفوظاً خلال الـ 24 ساعة حتى عند إغلاق الصفحة والعودة برقمك.',
                                'Stays active for 24h even if you close and revisit with your phone.'
                              )}
                        </span>
                      </div>
                    </div>

                    {!isExpired && (
                      <div
                        className="px-3 py-1.5 rounded-xl bg-white border border-sky-300 text-xs sm:text-sm font-black text-[#0F2438] tabular-nums shrink-0 text-center"
                        dir="ltr"
                      >
                        {formattedCountdown}
                      </div>
                    )}
                  </div>

                  {otpInfoBanner && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                      {otpInfoBanner}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <a
                      href={buildClientOtpWhatsAppUrl(activeAuthPhone, lang)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[48px] py-3 px-4 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                    >
                      <WhatsAppIcon className="w-4.5 h-4.5 shrink-0" variant="white" />
                      <span>
                        {t(
                          'طلب كود تفعيل (OTP) عبر الواتساب (201128440008)',
                          'Request Activation Code (OTP) via WhatsApp (201128440008)'
                        )}
                      </span>
                    </a>

                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-emerald-950">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="text-[11px] sm:text-xs font-bold leading-snug">
                          {t(
                            'الرد بالكود يتم آلياً عبر واتساب أو تفعيله من الإدارة مباشرة',
                            'Code sent via WhatsApp or activated live by Admin'
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isInitiatingOtp}
                        onClick={() => void handleIssueFreshOtpCode()}
                        className="text-[11px] font-black text-[#0284C7] hover:underline shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {isInitiatingOtp
                          ? t('جاري الإصدار...', 'Issuing...')
                          : t('إصدار كود جديد', 'Issue New Code')}
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleVerifyOtpSubmit} className="space-y-3.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-[#0F2438]">
                        {t('أدخل كود التفعيل (6 أرقام فقط 0-9)', 'Enter Activation Code (6 Digits 0-9)')}
                      </label>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {t('يدعم اللصق السريع', 'Quick paste supported')}
                      </span>
                    </div>

                    <div dir="ltr" className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-sm mx-auto">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpBoxRefs.current[idx] = el;
                          }}
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          maxLength={6}
                          value={digit}
                          onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpBoxKeyDown(idx, e)}
                          onPaste={handleOtpPaste}
                          onFocus={(e) => e.target.select()}
                          autoFocus={idx === 0}
                          aria-label={t(`الخانة ${idx + 1} من كود التفعيل`, `OTP digit ${idx + 1}`)}
                          className="w-full h-12 sm:h-13 rounded-xl border-2 border-slate-300 bg-slate-50 focus:bg-white text-center text-lg sm:text-xl font-black text-[#0F2438] tabular-nums focus:outline-none focus:border-[#C6A052] focus:ring-2 focus:ring-[#C6A052]/30 transition"
                        />
                      ))}
                    </div>

                    {otpError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                        {otpError}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={isVerifyingOtp}
                        className="flex-1 min-h-[46px] py-2.5 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        {isVerifyingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>{t('تحقق ومتابعة', 'Verify & Continue')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => resetToPhoneEntry(true)}
                        className="min-h-[46px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        {t('تغيير الرقم', 'Change Number')}
                      </button>
                    </div>
                  </form>
                </div>
              );
            })()}

            {/* STAGE 3: CREATE OR RESET 6-DIGIT PERSONAL PIN */}
            {authStage === 'pin_setup' && (
              <form onSubmit={handleSaveNewPinSubmit} className="p-5 sm:p-6 space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 leading-relaxed flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black block">
                      {isPinResetFlow
                        ? t('تم التحقق من رقمك! أدخل الرقم السري (PIN) الجديد', 'Verified! Create a New 6-Digit PIN')
                        : t('تم تفعيل حسابك بنجاح! عيّن الرقم السري الخاص بك (PIN)', 'Activated! Set Your Personal 6-Digit PIN')}
                    </span>
                    <span className="text-[11px] text-emerald-800 block mt-0.5">
                      {t(
                        'يُحفظ رقم هاتفك على هذا الجهاز وستستخدم هذا الـ PIN للدخول السريع بعد القفل التلقائي كل 12 ساعة.',
                        'Your phone number stays saved and you will use this 6-digit PIN for quick unlocks after each 12-hour inactivity lock.'
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setShowSetupPins((v) => !v)}
                    className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {showSetupPins ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showSetupPins ? t('إخفاء الأرقام', 'Hide digits') : t('إظهار الأرقام', 'Show digits')}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                      {t('الرقم السري (PIN - 6 أرقام فقط)', 'Personal PIN (6 digits)')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      required
                      dir="ltr"
                      autoFocus
                      value={newPinInput}
                      onChange={(e) =>
                        setNewPinInput(normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="••••••"
                      className={`w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-lg font-black tracking-[0.4em] text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7] ${
                        showSetupPins ? '' : '[-webkit-text-security:disc]'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                      {t('تأكيد الرقم السري (6 أرقام)', 'Confirm 6-Digit PIN')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      required
                      dir="ltr"
                      value={confirmPinInput}
                      onChange={(e) =>
                        setConfirmPinInput(normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="••••••"
                      className={`w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-lg font-black tracking-[0.4em] text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7] ${
                        showSetupPins ? '' : '[-webkit-text-security:disc]'
                      }`}
                    />
                  </div>
                </div>

                {pinSetupError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                    {pinSetupError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSavingPin}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
                >
                  {isSavingPin && <Loader2 className="w-4 h-4 animate-spin" />}
                  <Lock className="w-4 h-4" />
                  <span>{t('حفظ الرقم السري والدخول للحساب', 'Save PIN & Enter Account')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== LOGGED-IN FULL-PAGE TRAVELER WORKSPACE ====================
  const names = getTravelerDisplayNames(activeTraveler);
  const headerDisplayName =
    `${draft.firstName || names.firstName} ${draft.lastName || names.lastName}`.trim() ||
    activeTraveler.name;
  const currentStatusIdx = getOrderStatusStageIndex(activeTraveler.orderStatus);
  const clientHasActiveOrder = hasClientActiveOrder(activeTraveler);

  const familyMembers = activeTraveler.familyMembers || [];
  const issuedDocuments = activeTraveler.issuedDocuments || [];
  const unreadNotifications = (activeTraveler.notifications || []).filter((n) => !n.read);

  const renderIssuedDeliverablesSection = () => {
    const hasCompletedStatus =
      clientHasActiveOrder &&
      (activeTraveler.orderStatus === 'تم تنفيذ الطلب' ||
        activeTraveler.orderStatus === 'مكتمل');
    if (issuedDocuments.length === 0 && !hasCompletedStatus) return null;

    return (
      <div className="bg-white border-2 border-emerald-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                  {t(
                    `مستنداتي الصادرة والمنجزة (${issuedDocuments.length})`,
                    `Issued & Completed Documents (${issuedDocuments.length})`
                  )}
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-[11px] font-black text-emerald-900">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{t('تم تنفيذ الطلب', 'Order Completed')}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {t(
                  'مستندات الإنجاز النهائية المعتمدة من مسارك جاهزة للعرض والتحميل الفوري على جهازك في أي وقت.',
                  'Your completed official documents delivered by Masarik are ready to view and download anytime.'
                )}
              </p>
            </div>
          </div>
        </div>

        {issuedDocuments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {issuedDocuments.map((delDoc) => {
              const isPdf =
                delDoc.mimeType === 'application/pdf' ||
                delDoc.fileName.toLowerCase().endsWith('.pdf') ||
                delDoc.downloadUrl.toLowerCase().includes('.pdf');
              const dlKey = `issued-${delDoc.id}`;

              return (
                <div
                  key={delDoc.id}
                  className="bg-emerald-50/45 border border-emerald-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black shadow-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('تم تنفيذ الطلب', 'Order Completed')}</span>
                      </span>
                      <span className="text-[10.5px] font-bold text-slate-500 tabular-nums">
                        {new Date(delDoc.issuedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10.5px] font-bold text-slate-500 block">
                        {t('نوع المستند', 'Document Type')}
                      </span>
                      <h3 className="text-sm font-black text-[#0F2438] leading-snug">
                        {delDoc.docTypeLabel}
                      </h3>
                      <span className="text-[11px] text-slate-500 block truncate mt-0.5" dir="ltr">
                        {delDoc.fileName}
                      </span>
                    </div>

                    {delDoc.notes && (
                      <div className="bg-white border border-emerald-200/80 rounded-xl p-2.5 text-[11.5px] text-slate-700 leading-relaxed">
                        <span className="font-black text-[#0F2438]">
                          {t('ملاحظة الإدارة:', 'Note:')}{' '}
                        </span>
                        {delDoc.notes}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-emerald-200/70">
                    <button
                      type="button"
                      disabled={downloadingKey === dlKey}
                      onClick={() => void handleDirectDownload(dlKey, delDoc.downloadUrl, delDoc.fileName)}
                      className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      {downloadingKey === dlKey ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {isPdf
                          ? t('تحميل المستند (PDF)', 'Download Document (PDF)')
                          : t('تحميل المستند', 'Download Document')}
                      </span>
                    </button>

                    {isPdf ? (
                      <a
                        href={getDriveViewUrl(
                          delDoc.downloadUrl,
                          delDoc.viewUrl,
                          delDoc.storagePath
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-emerald-300 text-[#0F2438] text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer shrink-0"
                        title={t('فتح ومعاينة الملف في نافذة جديدة', 'Open preview in new tab')}
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>{t('عرض', 'View')}</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: `${delDoc.docTypeLabel} — ${t('تم تنفيذ الطلب', 'Completed')}`,
                            dataUrl: delDoc.downloadUrl,
                            downloadName: delDoc.fileName,
                          })
                        }
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-emerald-300 text-[#0F2438] text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer shrink-0"
                      >
                        <Eye className="w-4 h-4" />
                        <span>{t('معاينة', 'Preview')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {t(
                'تم تنفيذ طلبك بنجاح! ستظهر ملفات المستندات المرفقة هنا فور رفعها من الإدارة.',
                'Your order is completed! Any uploaded final documents will appear here automatically.'
              )}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderFamilyVaultSection = () => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
              {t(
                `محفظة أفراد العائلة والمرافقين (${familyMembers.length})`,
                `Family Members & Companions Vault (${familyMembers.length})`
              )}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'احفظ جوازات السفر والصور الشخصية لعائلتك سحابياً للوصول والتحميل من أي جهاز واختيارهم بضغطة واحدة عند طلب الخدمات',
                'Store family & companion passports and personal photos in your cloud vault for instant multi-device download and service booking'
              )}
            </p>
          </div>
        </div>

        {!showFamilyForm && (
          <button
            type="button"
            onClick={handleOpenAddFamilyMember}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('+ إضافة فرد عائلة / مرافق', '+ Add Family Member / Companion')}</span>
          </button>
        )}
      </div>

      {familySectionFeedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{familySectionFeedback}</span>
        </div>
      )}

      {/* Add / Edit Family Member Form */}
      {showFamilyForm && (
        <div className="bg-slate-50 border-2 border-[#C6A052]/60 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <h3 className="text-xs sm:text-sm font-black text-[#0F2438]">
              {editingMemberId
                ? t('تعديل بيانات فرد العائلة / المرافق', 'Edit Family Member / Companion')
                : t('إضافة فرد عائلة / مرافق جديد للمحفظة السحابية', 'Add Family Member / Companion')}
            </h3>
            <button
              type="button"
              onClick={resetFamilyForm}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              aria-label={t('إلغاء', 'Cancel')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            ref={memberPassportInputRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={handlePickMemberPassportPhoto}
            className="hidden"
          />
          <input
            ref={memberPersonalPhotoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickMemberPersonalPhoto}
            className="hidden"
          />

          {/* Photo Uploads (Passport + Personal Photo) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#0F2438]">
                  {t('جواز السفر (صورة أو PDF — قراءة OCR تلقائية)', 'Passport (Image or PDF — Auto OCR)')}{' '}
                  <span className="text-red-500">*</span>
                </span>
                {memberPassportPhotoUrl &&
                  !memberPassportPhotoUrl.startsWith('data:application/pdf') && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewLightbox({
                        label: t('معاينة جواز المرافق', 'Companion Passport Preview'),
                        dataUrl: memberPassportPhotoUrl,
                        downloadName: buildDescriptiveFilename(
                          'Passport',
                          memberFirstName,
                          memberLastName
                        ),
                      })
                    }
                    className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('معاينة', 'Preview')}</span>
                  </button>
                )}
              </div>

              {memberPassportPhotoUrl ? (
                <div className="flex items-center gap-3">
                  {memberPassportPhotoUrl.startsWith('data:application/pdf') ? (
                    <div className="w-16 h-16 rounded-xl bg-red-50 border border-red-200 text-red-600 flex flex-col items-center justify-center shrink-0">
                      <FileText className="w-6 h-6" />
                      <span className="text-[9px] font-black">PDF</span>
                    </div>
                  ) : (
                    <img
                      src={memberPassportPhotoUrl}
                      alt="Passport"
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 cursor-pointer"
                      onClick={() =>
                        setPreviewLightbox({
                          label: t('معاينة جواز المرافق', 'Companion Passport Preview'),
                          dataUrl: memberPassportPhotoUrl,
                        })
                      }
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => memberPassportInputRef.current?.click()}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#C6A052]/15 hover:bg-[#C6A052]/25 border border-[#C6A052] text-[#0F2438] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{t('تغيير ملف الجواز', 'Change Passport File')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => memberPassportInputRef.current?.click()}
                  className="w-full min-h-[48px] px-3 py-3 rounded-xl border-2 border-dashed border-[#C6A052] bg-[#FAF8F2] hover:bg-[#F5EFE0] text-[#0F2438] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#9E7B33]" />
                  <span>{t('رفع جواز السفر (صورة أو PDF)', 'Upload Passport (Image or PDF)')}</span>
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#0F2438]">
                  {t('الصورة الشخصية للمرافق', 'Personal Photo')} <span className="text-red-500">*</span>
                </span>
                {memberPersonalPhotoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewLightbox({
                        label: t('الصورة الشخصية للمرافق', 'Companion Personal Photo'),
                        dataUrl: memberPersonalPhotoUrl,
                        downloadName: buildDescriptiveFilename(
                          'Photo',
                          memberFirstName,
                          memberLastName
                        ),
                      })
                    }
                    className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('معاينة', 'Preview')}</span>
                  </button>
                )}
              </div>

              {memberPersonalPhotoUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={memberPersonalPhotoUrl}
                    alt="Avatar"
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#C6A052] shrink-0 cursor-pointer"
                    onClick={() =>
                      setPreviewLightbox({
                        label: t('الصورة الشخصية للمرافق', 'Companion Personal Photo'),
                        dataUrl: memberPersonalPhotoUrl,
                      })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => memberPersonalPhotoInputRef.current?.click()}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t('تغيير الصورة الشخصية', 'Change Personal Photo')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => memberPersonalPhotoInputRef.current?.click()}
                  className="w-full min-h-[48px] px-3 py-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0F2438] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-slate-600" />
                  <span>{t('رفع الصورة الشخصية (إلزامي)', 'Upload Personal Photo (Required)')}</span>
                </button>
              )}
            </div>
          </div>

          {isExtractingMemberPassport && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900 flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin shrink-0" />
              <span>
                {t(
                  'جاري استخراج الاسم ورقم الجواز تلقائياً بالذكاء الاصطناعي...',
                  'Extracting passport details via AI OCR...'
                )}
              </span>
            </div>
          )}

          {memberOcrFeedback && !isExtractingMemberPassport && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{memberOcrFeedback}</span>
              </div>
              {memberAiExtractedBadge && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10.5px] font-black text-indigo-800">
                  {t('تمت القراءة بالذكاء الاصطناعي ✨', 'Extracted with AI ✨')}
                </span>
              )}
            </div>
          )}

          {memberClarityWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border-2 border-amber-300 text-xs font-bold text-amber-950 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{memberClarityWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setMemberClarityWarning(null)}
                className="text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {evaluatePassportValidity(memberPassportExpiry).isUnderSixMonths && (
            <div className="p-3 rounded-xl bg-red-50 border-2 border-red-300 text-xs font-black text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-red-600 shrink-0 mt-0.5" />
              <span>
                {t(
                  'تنبيه: صلاحية الجواز أقل من 6 أشهر ولا تصلح للسفر أو إصدار التأشيرات',
                  'Warning: Passport validity is under 6 months and is not valid for travel or visa issuance'
                )}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('صلة القرابة', 'Relationship')} <span className="text-red-500">*</span>
              </label>
              <select
                value={memberRelationship}
                onChange={(e) => setMemberRelationship(e.target.value as FamilyRelationship)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] font-bold"
              >
                {FAMILY_RELATIONSHIPS.map((rel) => (
                  <option key={rel} value={rel}>
                    {getRelationshipLabel(rel, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('الاسم الأول حسب الجواز', 'First Name (as on passport)')}{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={memberFirstName}
                onChange={(e) => setMemberFirstName(e.target.value)}
                placeholder={t('مثال: سارة', 'e.g. Sara')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('الاسم الأخير حسب الجواز', 'Last Name (as on passport)')}{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={memberLastName}
                onChange={(e) => setMemberLastName(e.target.value)}
                placeholder={t('مثال: أحمد علي', 'e.g. Ahmed Ali')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('رقم جواز السفر', 'Passport Number')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={memberPassportNumber}
                onChange={(e) => setMemberPassportNumber(e.target.value.toUpperCase())}
                placeholder="A12345678"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums uppercase"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('تاريخ انتهاء الجواز (اختياري)', 'Passport Expiry (Optional)')}
              </label>
              <input
                type="date"
                value={memberPassportExpiry}
                onChange={(e) => setMemberPassportExpiry(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0F2438] mb-1">
                {t('الجنسية (اختياري)', 'Nationality (Optional)')}
              </label>
              <input
                type="text"
                value={memberNationality}
                onChange={(e) => setMemberNationality(e.target.value)}
                placeholder={t('مثال: مصري', 'e.g. Egyptian')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F2438]"
              />
            </div>
          </div>

          {memberFormError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-900">
              {memberFormError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSavingMember}
              onClick={() => void handleSaveMemberSubmit()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] text-xs font-black flex items-center gap-2 transition cursor-pointer"
            >
              {isSavingMember ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {isSavingMember
                  ? t('جاري الرفع والحفظ السحابي...', 'Uploading & Saving...')
                  : editingMemberId
                  ? t('حفظ تعديلات المرافق', 'Save Changes')
                  : t('حفظ المرافق في المحفظة السحابية', 'Save Companion to Cloud Vault')}
              </span>
            </button>

            <button
              type="button"
              onClick={resetFamilyForm}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              {t('إلغاء', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Family Members Cloud Vault Cards Grid */}
      {familyMembers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {familyMembers.map((member) => {
            const fullName = `${member.firstName} ${member.lastName}`.trim();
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
                className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {member.personalPhotoUrl ? (
                      <img
                        src={getDisplayableDriveImageUrl(member.personalPhotoUrl)}
                        alt={fullName}
                        loading="lazy"
                        decoding="async"
                        onClick={() =>
                          setPreviewLightbox({
                            label: `${fullName} — ${t('الصورة الشخصية', 'Personal Photo')}`,
                            dataUrl: member.personalPhotoUrl,
                            downloadName: photoFilename,
                          })
                        }
                        className="w-14 h-14 rounded-full object-cover border-2 border-[#C6A052] shrink-0 bg-white cursor-pointer"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#0F2438] text-[#E5C887] border-2 border-[#C6A052]/60 flex items-center justify-center text-base font-black shrink-0">
                        {fullName.slice(0, 1) || 'م'}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#C6A052]/20 border border-[#C6A052]/50 text-[10.5px] font-black text-[#0F2438]">
                        {getRelationshipLabel(member.relationship, lang)}
                      </span>
                      <h3 className="text-sm font-black text-[#0F2438] truncate">{fullName}</h3>
                      <div className="text-[11px] text-slate-600 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          {t('الجواز:', 'Passport:')}{' '}
                          <strong className="text-[#0F2438] uppercase">
                            {member.passportNumber}
                          </strong>
                        </span>
                        {member.passportExpiryDate && (
                          <span>· {member.passportExpiryDate}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Edit / Delete Buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEditFamilyMember(member)}
                      className="p-2 rounded-lg text-slate-600 hover:text-[#0F2438] hover:bg-slate-200 transition cursor-pointer"
                      title={t('تعديل', 'Edit')}
                      aria-label={t('تعديل', 'Edit')}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {confirmDeleteMemberId === member.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeleteMember(member.id)}
                          className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10.5px] font-bold cursor-pointer"
                        >
                          {t('تأكيد', 'Confirm')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemberId(null)}
                          className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[10.5px] font-bold cursor-pointer"
                        >
                          {t('إلغاء', 'Cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMemberId(member.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                        title={t('حذف', 'Delete')}
                        aria-label={t('حذف', 'Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Instant One-Click Download & Preview for Passport & Personal Photo */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      disabled={!member.passportPhotoUrl || downloadingKey === `fm-pass-${member.id}`}
                      onClick={() =>
                        void handleDirectDownload(
                          `fm-pass-${member.id}`,
                          member.passportPhotoUrl,
                          passportFilename
                        )
                      }
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {downloadingKey === `fm-pass-${member.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{t('تحميل الجواز', 'Download Passport')}</span>
                    </button>
                    {member.passportPhotoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: `${fullName} — ${t('صورة جواز السفر', 'Passport Photo')}`,
                            dataUrl: member.passportPhotoUrl,
                            downloadName: passportFilename,
                          })
                        }
                        className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('معاينة الجواز', 'Preview Passport')}</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <button
                      type="button"
                      disabled={!member.personalPhotoUrl || downloadingKey === `fm-photo-${member.id}`}
                      onClick={() =>
                        void handleDirectDownload(
                          `fm-photo-${member.id}`,
                          member.personalPhotoUrl,
                          photoFilename
                        )
                      }
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {downloadingKey === `fm-photo-${member.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{t('تحميل الصورة', 'Download Photo')}</span>
                    </button>
                    {member.personalPhotoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: `${fullName} — ${t('الصورة الشخصية', 'Personal Photo')}`,
                            dataUrl: member.personalPhotoUrl,
                            downloadName: photoFilename,
                          })
                        }
                        className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('معاينة الصورة', 'Preview Photo')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        !showFamilyForm && (
          <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-6 text-center text-xs text-slate-500">
            {t(
              'لا يوجد أفراد عائلة أو مرافقون مضافون بعد. اضغط على "+ إضافة فرد عائلة / مرافق" لحفظ جوازاتهم وصورهم في محفظتك السحابية.',
              'No family members or companions added yet. Click "+ Add Family Member / Companion" to save their passports and photos in your cloud vault.'
            )}
          </div>
        )
      )}
    </div>
  );

  const isClientBellActive =
    clientBellPermission === 'granted' ||
    Boolean(activeTraveler.pushNotificationsEnabled) ||
    Boolean(activeTraveler.fcmToken);

  return (
    <div className="min-h-[80vh] bg-[#FAF9F6] pb-24 md:pb-16 pt-5 px-3 sm:px-4" dir={dir}>
      <div className="max-w-5xl mx-auto space-y-5">
        {magicLinkFeedback && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{magicLinkFeedback}</span>
            </div>
            {onClearMagicLinkFeedback && (
              <button
                type="button"
                onClick={onClearMagicLinkFeedback}
                className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
                aria-label={t('إغلاق', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Traveler Profile Summary Header Card */}
        <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white rounded-3xl p-4 sm:p-6 border border-[#C6A052]/60 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              {effectiveAvatarUrl ? (
                <img
                  src={getDisplayableDriveImageUrl(effectiveAvatarUrl)}
                  alt={headerDisplayName}
                  loading="lazy"
                  decoding="async"
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#C6A052] bg-white shadow-sm"
                />
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/10 border-2 border-[#C6A052]/70 text-[#E5C887] flex items-center justify-center">
                  <UserCheck className="w-7 h-7" />
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  onChangeSubTab('account');
                  setTimeout(() => avatarInputRef.current?.click(), 80);
                }}
                className="absolute -bottom-1 -end-1 w-6 h-6 rounded-full bg-[#C6A052] text-[#0A1926] flex items-center justify-center border border-white shadow-xs cursor-pointer"
                title={t('تغيير الصورة الشخصية', 'Change Personal Photo')}
                aria-label={t('تغيير الصورة الشخصية', 'Change Personal Photo')}
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-xl font-black text-white truncate">
                  {activeTraveler.accountType === 'b2b_partner' && activeTraveler.companyName
                    ? activeTraveler.companyName
                    : headerDisplayName}
                </h1>
                {activeTraveler.accountType === 'b2b_partner' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#C6A052] to-[#E5C887] text-[#0A1926] text-[11px] font-black shadow-xs">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('حساب شركة شريكة (B2B)', 'B2B Partner')}</span>
                  </span>
                )}
                {isClientAccountVerified(activeTraveler) ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-bold text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('✅ حساب موثق', '✅ Verified')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/60 text-[11px] font-bold text-amber-200">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('⏳ حساب غير موثق بعد', '⏳ Not Verified Yet')}</span>
                  </span>
                )}
                {draft.isDirty && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-[11px] font-bold text-amber-200">
                    {t('تعديلات غير محفوظة', 'Unsaved Draft')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 tabular-nums">
                {activeTraveler.accountType === 'b2b_partner' && activeTraveler.contactPersonName && (
                  <span className="text-[#E5C887] font-bold">
                    {t('المسؤول:', 'Contact:')} {activeTraveler.contactPersonName} ·
                  </span>
                )}
                <span dir="ltr">
                  {formatPhoneForDisplay(activeTraveler.phone)} · +
                  {activeTraveler.phoneNormalized || activeTraveler.phone}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-[#C6A052]/50 text-[#E5C887] font-black text-[11px]" dir="ltr">
                  {t('رقم الطلب:', 'Order No:')} {activeTraveler.orderCode || buildOrderCodeFromPhone(activeTraveler.phone)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Sleek Notification Bell Button with Green Active Indicator */}
            <button
              type="button"
              onClick={() => setShowClientBellModal(true)}
              className="relative w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5C887] border border-[#C6A052]/40 flex items-center justify-center transition cursor-pointer active:scale-95"
              title={t('إعدادات إشعارات الهاتف والتنبيهات', 'Phone Notifications Settings')}
              aria-label={t('إشعارات الرسائل والتنبيهات', 'Notifications & Alerts')}
            >
              <Bell className="w-4.5 h-4.5" />
              {isClientBellActive && (
                <span className="absolute top-1.5 end-1.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0F2438]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSendWalletSummaryWhatsApp}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4" variant="white" />
              <span>{t('متابعة عبر واتساب', 'Follow Up on WhatsApp')}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-red-600/90 text-white border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t('خروج', 'Sign Out')}</span>
            </button>
          </div>
        </div>

        {/* Live Unread Notifications Strip */}
        {unreadNotifications.length > 0 && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Bell className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-black text-emerald-950 block">
                  {unreadNotifications[0].titleAr && unreadNotifications[0].titleEn
                    ? isAr
                      ? unreadNotifications[0].titleAr
                      : unreadNotifications[0].titleEn
                    : t('تحديث جديد على طلبك', 'New Update on Your Order')}
                </span>
                <p className="text-[11.5px] text-emerald-900 leading-relaxed">
                  {isAr ? unreadNotifications[0].bodyAr : unreadNotifications[0].bodyEn}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const firstNotif = unreadNotifications[0];
                  void markClientNotificationsReadCloud(activeTraveler.phone);
                  if (firstNotif.id.startsWith('notif-verify-')) {
                    onChangeSubTab('account');
                  } else {
                    onChangeSubTab(firstNotif.type === 'deliverable' ? 'documents' : 'orders');
                  }
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer whitespace-nowrap"
              >
                {t('عرض التفاصيل', 'View Details')}
              </button>
              <button
                type="button"
                onClick={() => void markClientNotificationsReadCloud(activeTraveler.phone)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {t('تحديد كمقروء', 'Mark Read')}
              </button>
            </div>
          </div>
        )}

        {saveFeedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
              saveFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {saveFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{saveFeedback.text}</span>
          </div>
        )}

        {uploadClarityWarning && (
          <div className="p-3.5 rounded-2xl border-2 border-amber-300 bg-amber-50 text-xs sm:text-sm font-bold text-amber-950 flex items-start justify-between gap-2.5 shadow-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-black block">
                  {t('تنبيه وضوح الصورة المرفوعة', 'Uploaded Image Clarity Warning')}
                </span>
                <p className="text-xs font-semibold text-amber-900 mt-0.5">{uploadClarityWarning}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadClarityWarning(null)}
              className="p-1 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer shrink-0"
              aria-label={t('إغلاق', 'Dismiss')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Passport 6-Month Validity Warning Banner - ONLY when passportExpiryDate is present */}
        {(draft.passportExpiryDate || activeTraveler.passportExpiryDate) &&
          evaluatePassportValidity(draft.passportExpiryDate || activeTraveler.passportExpiryDate)
            .isUnderSixMonths && (() => {
            const ev = evaluatePassportValidity(
              draft.passportExpiryDate || activeTraveler.passportExpiryDate
            );
            const directPassportUrl = buildPassportUpdateDirectUrl('client', activeTraveler.phone);
            return (
              <div className="p-3.5 rounded-2xl border-2 border-red-300 bg-red-50 text-xs sm:text-sm font-black text-red-800 flex flex-wrap items-start justify-between gap-3 shadow-xs">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <span>
                      {t(
                        'تنبيه: صلاحية الجواز أقل من 6 أشهر ولا تصلح للسفر أو إصدار التأشيرات',
                        'Warning: Passport validity is under 6 months and is not valid for travel or visa issuance'
                      )}
                    </span>
                    {ev.remainingDays !== null && (
                      <span className="block text-[11px] font-bold text-red-700 mt-0.5 tabular-nums">
                        {ev.remainingDays <= 0
                          ? t('جواز السفر منتهي الصلاحية حالياً.', 'Your passport is currently expired.')
                          : t(
                              `المتبقي على انتهاء الجواز: ${ev.remainingDays} يوماً فقط.`,
                              `Remaining passport validity: ${ev.remainingDays} days.`
                            )}
                      </span>
                    )}
                    <span className="block text-[10.5px] font-medium text-red-700/90 mt-1 break-all" dir="ltr">
                      {directPassportUrl}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={focusPassportUpdateFields}
                    className="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-[11px] font-black transition cursor-pointer shadow-xs"
                  >
                    {t('تحديث بيانات الجواز الآن', 'Update Passport Now')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const perm = getBrowserNotificationPermission();
                      if (perm !== 'granted') {
                        const res = await requestAndGetFcmToken(siteConfig.fcmVapidKey);
                        setClientBellPermission(res.permission);
                        if (!res.ok) return;
                      }
                      const clientName =
                        getTravelerDisplayNames(activeTraveler).fullDisplayName ||
                        activeTraveler.phone;
                      await sendPassportExpiryBrowserNotification({
                        role: 'client',
                        phone: activeTraveler.phone,
                        clientName,
                        expiryDate: ev.expiryDate,
                        remainingDays: ev.remainingDays,
                        lang,
                        force: true,
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-100 border border-red-300 text-red-900 text-[11px] font-black transition cursor-pointer inline-flex items-center gap-1"
                  >
                    <BellRing className="w-3.5 h-3.5 text-red-600" />
                    <span>
                      {clientBellPermission === 'granted'
                        ? t('إرسال تنبيه متصفح', 'Send Browser Alert')
                        : t('تفعيل تنبيه المتصفح', 'Enable Browser Alert')}
                    </span>
                  </button>
                </div>
              </div>
            );
          })()}

        {/* Saudi Visa Application Validity Banner */}
        {(() => {
          const visaValidUntil = (draft.visaApplicationValidUntil || activeTraveler.visaApplicationValidUntil || '').trim();
          if (!visaValidUntil || !/^\d{4}-\d{2}-\d{2}$/.test(visaValidUntil)) return null;
          const todayIso = new Date().toISOString().slice(0, 10);
          const isExpired = visaValidUntil < todayIso;

          if (isExpired) {
            return (
              <div className="p-3.5 rounded-2xl border-2 border-red-300 bg-red-50 text-xs sm:text-sm font-black text-red-800 flex items-start gap-2.5 shadow-xs">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span>
                    {t(
                      'تنبيه: مستند التأشيرة / طلب الزيارة منتهي الصلاحية ولا يمكن التقديم به حالياً',
                      'Warning: Visa / Visit document has expired and cannot be submitted'
                    )}
                  </span>
                  <span className="block text-[11px] font-bold text-red-700 mt-0.5 tabular-nums">
                    {t(`تاريخ انتهاء صلاحية المستند للتقديم: ${visaValidUntil}`, `Document expired on: ${visaValidUntil}`)}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div className="p-3.5 rounded-2xl border border-emerald-300 bg-emerald-50 text-xs sm:text-sm font-bold text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-black text-emerald-950">
                    {t('صلاحية مستند التأشيرة للتقديم حتى:', 'Visa Document Valid For Submission Until:')}
                  </span>{' '}
                  <span className="font-black text-emerald-800 tabular-nums text-sm">{visaValidUntil}</span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-black shrink-0">
                {t('ساري ومقبول للتقديم ✅', 'Valid For Application ✅')}
              </span>
            </div>
          );
        })()}

        {/* SUB-TAB 1: CALM ACCOUNT VERIFICATION STATUS + OPTIONAL CODE ENTRY */}
        {subTab === 'account' && (
          <div
            className={`rounded-2xl border p-4 sm:p-5 shadow-xs space-y-3 ${
              isClientAccountVerified(activeTraveler)
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-amber-50/60 border-amber-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isClientAccountVerified(activeTraveler)
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {isClientAccountVerified(activeTraveler) ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <Clock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-black text-[#0F2438]">
                      {t('حالة توثيق الحساب:', 'Account Verification Status:')}
                    </span>
                    {isClientAccountVerified(activeTraveler) ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">
                        {t('✅ حساب موثق', '✅ Verified Account')}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-black">
                        {t('⏳ حساب غير موثق بعد', '⏳ Not Verified Yet')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    {isClientAccountVerified(activeTraveler)
                      ? t(
                          'حسابك موثق ومعتمد لدى إدارة مسارك للإنجاز السياحي.',
                          'Your account is verified by Masarik Tourism management.'
                        )
                      : t(
                          'يمكنك تصفح البرامج وإرسال الطلبات والرسائل بشكل طبيعي. وإذا أرسل لك المدير كود توثيق (4 أرقام) يمكنك إدخاله هنا اختيارياً:',
                          'You can browse services, send messages, and submit requests normally. If management sends you a 4-digit code later, you can optionally enter it below:'
                        )}
                  </p>
                </div>
              </div>
            </div>

            {!isClientAccountVerified(activeTraveler) && (
              <form
                onSubmit={handleOptionalCodeVerify}
                className="pt-2 border-t border-amber-200/70 space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    dir="ltr"
                    value={optionalVerifyCode}
                    onChange={(e) => {
                      setOptionalVerifyFeedback(null);
                      setOptionalVerifyCode(
                        normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6)
                      );
                    }}
                    placeholder={t('أدخل كود التوثيق (اختياري - 4 أرقام)', 'Optional 4-digit verification code')}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-center sm:text-start text-xs sm:text-sm font-black tracking-widest text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C6A052]"
                  />
                  <button
                    type="submit"
                    disabled={isVerifyingOptionalCode || optionalVerifyCode.length < 4}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-50 text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    {isVerifyingOptionalCode ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                    <span>{t('تأكيد كود التوثيق', 'Verify Code')}</span>
                  </button>
                </div>

                {optionalVerifyFeedback && (
                  <div
                    className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
                      optionalVerifyFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {optionalVerifyFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    )}
                    <span>{optionalVerifyFeedback.text}</span>
                  </div>
                )}
              </form>
            )}
          </div>
        )}

        {/* SUB-TAB 1: ACCOUNT INFO & MANDATORY PASSPORT / AVATAR */}
        {subTab === 'account' && (
          <form onSubmit={handleCommitSaveAll} className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Mandatory Personal Photo Card */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div>
                  <h2 className="text-sm font-black text-[#0F2438]">
                    {t('الصورة الشخصية', 'Personal Profile Photo')}{' '}
                    <span className="text-red-500">*</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(
                      'تظهر بجانب اسمك في الهيدر وملفك لدى إدارة مسارك',
                      'Displayed next to your name in the header and admin file'
                    )}
                  </p>
                </div>

                <div className="flex flex-col items-center gap-3 py-2">
                  {effectiveAvatarUrl ? (
                    <img
                      src={getDisplayableDriveImageUrl(effectiveAvatarUrl)}
                      alt={headerDisplayName}
                      loading="lazy"
                      decoding="async"
                      className="w-28 h-28 rounded-full object-cover border-4 border-[#C6A052] shadow-sm bg-slate-100"
                    />
                  ) : (
                    <div className="w-28 h-28 rounded-full border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 gap-1">
                      <Camera className="w-7 h-7" />
                      <span className="text-[11px] font-bold">{t('بدون صورة', 'No Photo')}</span>
                    </div>
                  )}

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleStageAvatar}
                    className="hidden"
                  />
                  <input
                    ref={cameraFallbackInputRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleStageAvatar}
                    className="hidden"
                  />

                  <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isUploadingAvatarImmediate}
                      onClick={() => void handleOpenLiveCamera()}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>{t('التقاط بالكاميرا', 'Take Camera Selfie')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isUploadingAvatarImmediate}
                      onClick={() => avatarInputRef.current?.click()}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                    >
                      {isUploadingAvatarImmediate ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <Upload className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {effectiveAvatarUrl
                          ? t('تغيير من الجهاز', 'Upload Photo')
                          : t('رفع من الجهاز', 'Upload Photo')}
                      </span>
                    </button>
                  </div>

                  {effectiveAvatarUrl && (
                    <div className="w-full grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: t('الصورة الشخصية لصاحب الحساب', 'Account Holder Photo'),
                            dataUrl: effectiveAvatarUrl,
                            downloadName: buildDescriptiveFilename(
                              'Photo',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            ),
                          })
                        }
                        className="min-h-[40px] px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('معاينة', 'Preview')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingKey === 'owner-photo'}
                        onClick={() =>
                          void handleDirectDownload(
                            'owner-photo',
                            effectiveAvatarUrl,
                            buildDescriptiveFilename(
                              'Photo',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            )
                          )
                        }
                        className="min-h-[40px] px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-black flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-60"
                      >
                        {downloadingKey === 'owner-photo' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>{t('تحميل الصورة', 'Download')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Mandatory Passport Photo Quick-Upload Box */}
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-[#0F2438]">
                      {t('صورة جواز السفر', 'Passport Photo')}{' '}
                      <span className="text-red-500">*</span>
                    </h3>
                    {hasPassportScan ? (
                      <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        {t('مرفقة', 'Attached')}
                      </span>
                    ) : (
                      <span className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        {t('مطلوبة', 'Required')}
                      </span>
                    )}
                  </div>

                  <input
                    ref={accountPassportInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleStagePassportPhotoFromAccount}
                    className="hidden"
                  />

                  {latestPassportScan && (() => {
                    const isLatestPdf =
                      (latestPassportScan.fileName || '').toLowerCase().endsWith('.pdf') ||
                      (latestPassportScan.dataUrl || '').startsWith('data:application/pdf');
                    return (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
                        <div className="flex items-center gap-2.5">
                          {isLatestPdf ? (
                            <div className="w-12 h-12 rounded-lg bg-red-50 border border-red-200 text-red-600 flex flex-col items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                              <span className="text-[8px] font-black">PDF</span>
                            </div>
                          ) : (
                            <img
                              src={getDisplayableDriveImageUrl(latestPassportScan.dataUrl)}
                              alt={latestPassportScan.label}
                              loading="lazy"
                              decoding="async"
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 cursor-pointer"
                              onClick={() =>
                                setPreviewLightbox({
                                  label: latestPassportScan.label,
                                  dataUrl: latestPassportScan.dataUrl,
                                  downloadName: buildDescriptiveFilename(
                                    'Passport',
                                    draft.firstName || names.firstName,
                                    draft.lastName || names.lastName
                                  ),
                                })
                              }
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-bold text-[#0F2438] block truncate">
                              {latestPassportScan.label}
                            </span>
                            <span className="text-[10px] text-slate-500 block truncate">
                              {latestPassportScan.fileName}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {isLatestPdf ? (
                            <a
                              href={getDriveViewUrl(
                                latestPassportScan.dataUrl,
                                'viewUrl' in latestPassportScan ? latestPassportScan.viewUrl : undefined,
                                'storagePath' in latestPassportScan ? latestPassportScan.storagePath : undefined
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{t('فتح PDF', 'Open PDF')}</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewLightbox({
                                  label: latestPassportScan.label,
                                  dataUrl: latestPassportScan.dataUrl,
                                  downloadName: buildDescriptiveFilename(
                                    'Passport',
                                    draft.firstName || names.firstName,
                                    draft.lastName || names.lastName
                                  ),
                                })
                              }
                              className="min-h-[38px] px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{t('معاينة', 'Preview')}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={downloadingKey === 'owner-passport'}
                            onClick={() =>
                              void handleDirectDownload(
                                'owner-passport',
                                latestPassportScan.dataUrl,
                                isLatestPdf
                                  ? latestPassportScan.fileName || 'Passport.pdf'
                                  : buildDescriptiveFilename(
                                      'Passport',
                                      draft.firstName || names.firstName,
                                      draft.lastName || names.lastName
                                    )
                              )
                            }
                            className="min-h-[38px] px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            {downloadingKey === 'owner-passport' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>{t('تحميل الجواز', 'Download')}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => accountPassportInputRef.current?.click()}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {hasPassportScan
                        ? t('رفع / تحديث الجواز (صورة أو PDF)', 'Update Passport (Image / PDF)')
                        : t('رفع الجواز الآن (صورة أو PDF)', 'Upload Passport (Image / PDF)')}
                    </span>
                  </button>
                </div>
              </div>

              {/* Saved Traveler Auto-Fill Profile & Passport Details Form */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {t(
                          'بيانات المسافر المحفوظة (للتعبئة التلقائية للطلبات)',
                          'Saved Traveler Profile (Quick Order Auto-Fill)'
                        )}
                      </h2>
                      {aiExtractedBadge && (
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10.5px] font-black text-indigo-800">
                          {t('تمت القراءة بالذكاء الاصطناعي ✨', 'Extracted with AI ✨')}
                        </span>
                      )}
                      {Boolean(
                        (draft.passportFullName.trim() || (draft.firstName.trim() && draft.lastName.trim())) &&
                          draft.passportNumber.trim() &&
                          draft.passportExpiryDate &&
                          hasPassportScan
                      ) ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10.5px] font-black text-emerald-800">
                          {t('جاهز للتعبئة التلقائية ✓', 'Auto-Fill Ready ✓')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10.5px] font-black text-amber-800">
                          {t('أكمل بيانات الجواز للتعبئة بضغطة زر', 'Complete to enable 1-click auto-fill')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t(
                        'احفظ الاسم بالإنجليزية، رقم الجواز، تاريخ الانتهاء وصورة الجواز هنا لتعبئة طلباتك الجديدة خلال ثانية واحدة دون إعادة كتابة.',
                        'Save your English name, passport number, expiry date, and passport scan once to auto-fill future orders in 1 second.'
                      )}
                    </p>
                  </div>

                  {onNavigateToAiScanner && (
                    <button
                      type="button"
                      onClick={onNavigateToAiScanner}
                      className="text-xs font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <ScanLine className="w-3.5 h-3.5" />
                      <span>{t('فتح فاحص الجواز الشامل', 'Open Full AI Scanner')}</span>
                    </button>
                  )}
                </div>

                {isExtractingPassport && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin shrink-0" />
                    <span>
                      {t(
                        'جاري قراءة الاسم ورقم جواز السفر وتاريخ الانتهاء تلقائياً بالذكاء الاصطناعي...',
                        'Extracting first name, last name, passport number & expiry via AI...'
                      )}
                    </span>
                  </div>
                )}

                {passportExtractFeedback && !isExtractingPassport && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                      passportExtractFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>{passportExtractFeedback.text}</span>
                    </div>
                    {passportExtractFeedback.type === 'success' && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10.5px] font-black text-indigo-800">
                        {t('تمت القراءة بالذكاء الاصطناعي ✨', 'Extracted with AI ✨')}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الأول (حسب الجواز)', 'First Name (as on passport)')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.firstName}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          firstName: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder={t('الاسم الأول', 'First Name')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الأخير (حسب الجواز)', 'Last Name (as on passport)')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.lastName}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          lastName: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder={t('الاسم الأخير / اللقب', 'Last Name / Surname')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('رقم جواز السفر', 'Passport Number')}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required
                        value={draft.passportNumber}
                        onChange={(e) =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            passportNumber: e.target.value.toUpperCase(),
                            isDirty: true,
                          }))
                        }
                        placeholder="A12345678"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums uppercase focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                      />
                      {draft.passportNumber && (
                        <button
                          type="button"
                          onClick={() => void handleCopyFieldValue('clientPassport', draft.passportNumber)}
                          title={t('نسخ رقم الجواز', 'Copy Passport Number')}
                          className="min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0F2438] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedFieldKey === 'clientPassport' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedFieldKey === 'clientPassport' ? t('تم', 'Copied') : t('نسخ', 'Copy')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('الجنسية', 'Nationality')}
                    </label>
                    <input
                      type="text"
                      value={draft.nationality}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          nationality: e.target.value,
                          isDirty: true,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الكامل بالإنجليزية في الجواز', 'Full Name in English (Passport)')}
                    </label>
                    <input
                      type="text"
                      value={draft.passportFullNameEn || draft.passportFullName}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          passportFullNameEn: e.target.value,
                          passportFullName: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder="AHMED MOHAMED ALI"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('الاسم الكامل بالعربية في الجواز (إن وجد)', 'Full Name in Arabic (If printed)')}
                    </label>
                    <input
                      type="text"
                      value={draft.passportFullNameAr}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          passportFullNameAr: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder={t('أحمد محمد علي', 'Arabic full name')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('تاريخ الميلاد', 'Birth Date')}
                    </label>
                    <input
                      type="date"
                      value={draft.birthDate}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          birthDate: e.target.value,
                          isDirty: true,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('تاريخ إصدار الجواز', 'Passport Issue Date')}
                    </label>
                    <input
                      type="date"
                      value={draft.passportIssueDate}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          passportIssueDate: e.target.value,
                          isDirty: true,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div
                    id="passport-update-section"
                    className={`rounded-xl transition ${
                      highlightPassportUpdate ? 'ring-2 ring-red-500 ring-offset-2 p-1.5 bg-red-50/40' : ''
                    }`}
                  >
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('تاريخ انتهاء جواز السفر', 'Passport Expiry Date')}
                    </label>
                    <input
                      ref={passportExpiryInputRef}
                      type="date"
                      value={draft.passportExpiryDate}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          passportExpiryDate: e.target.value,
                          isDirty: true,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('المدينة / المحافظة', 'City / Governorate')}
                    </label>
                    <input
                      type="text"
                      value={draft.city}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          city: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder={t('مثال: القاهرة / الدقهلية / الرياض', 'e.g. Cairo / Dakahlia / Riyadh')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F2438] mb-1.5">
                      {t('نوع التأشيرة / الخدمة المفضلة', 'Preferred Visa / Service')}
                    </label>
                    <input
                      type="text"
                      value={draft.preferredVisaType}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          preferredVisaType: e.target.value,
                          isDirty: true,
                        }))
                      }
                      placeholder={t(
                        'مثال: تأشيرة زيارة / تساهيل السعودية (اختياري)',
                        'e.g. Saudi Visit Visa / VFS Tasheer (Optional)'
                      )}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-[#0F2438] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>
                </div>

                {/* Extracted Saudi Visa / Visit Document Section */}
                <div className="rounded-2xl border border-[#C6A052]/50 bg-[#FAF8F2]/80 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C6A052]/30">
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#0F2438]">
                        {t('بيانات التأشيرة والمستند المستخرجة', 'Extracted Visa & Document Details')}
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        {t(
                          'تُملأ تلقائياً بالذكاء الاصطناعي عند رفع صورة أو ملف PDF لمستند التأشيرة أو الزيارة السعودية مع أزرار نسخ سريع.',
                          'Auto-populated by AI when uploading a Saudi visa or visit invitation image/PDF with 1-click copy.'
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم المستند', 'Document Number')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.visaDocumentNumber}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              visaDocumentNumber: e.target.value,
                              isDirty: true,
                            }))
                          }
                          placeholder="700xxxxxxx"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.visaDocumentNumber && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('visaDocNo', draft.visaDocumentNumber)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'visaDocNo' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'visaDocNo' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم سجل/إقامة المستضيف السعودي', 'Saudi Sponsor / Host Iqama or ID')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.saudiSponsorId}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              saudiSponsorId: e.target.value,
                              isDirty: true,
                            }))
                          }
                          placeholder="1xxxxxxxxx / 2xxxxxxxxx"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.saudiSponsorId && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('sponsorId', draft.saudiSponsorId)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'sponsorId' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'sponsorId' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('اسم المستضيف / صاحب الطلب', 'Host / Sponsor Full Name')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.sponsorName}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              sponsorName: e.target.value,
                              isDirty: true,
                            }))
                          }
                          placeholder={t('اسم الكفيل أو المستضيف', 'Host / Sponsor Name')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.sponsorName && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('sponsorName', draft.sponsorName)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'sponsorName' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'sponsorName' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم جوال المستضيف', 'Host Phone Number')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.sponsorPhone}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              sponsorPhone: e.target.value,
                              isDirty: true,
                            }))
                          }
                          placeholder="05xxxxxxxx / 9665xxxxxxxx"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.sponsorPhone && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('sponsorPhone', draft.sponsorPhone)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'sponsorPhone' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'sponsorPhone' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('صلاحية مستند التأشيرة للتقديم حتى', 'Visa Submission Valid Until')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={draft.visaApplicationValidUntil}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              visaApplicationValidUntil: e.target.value,
                              isDirty: true,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.visaApplicationValidUntil && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('visaValidUntil', draft.visaApplicationValidUntil)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'visaValidUntil' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'visaValidUntil' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('اسم صاحب الطلب بالعربية', 'Applicant Name (Arabic)')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.applicantNameAr}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              applicantNameAr: e.target.value,
                              isDirty: true,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.applicantNameAr && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('appNameAr', draft.applicantNameAr)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'appNameAr' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'appNameAr' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('اسم صاحب الطلب بالإنجليزية', 'Applicant Name (English)')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.applicantNameEn}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              applicantNameEn: e.target.value,
                              isDirty: true,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.applicantNameEn && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('appNameEn', draft.applicantNameEn)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'appNameEn' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'appNameEn' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('رقم الجواز المدوّن في المستند', 'Passport Number on Document')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.documentPassportNumber}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              documentPassportNumber: e.target.value.toUpperCase(),
                              isDirty: true,
                            }))
                          }
                          placeholder="A12345678"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] tabular-nums uppercase focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.documentPassportNumber && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyFieldValue('docPassportNo', draft.documentPassportNumber)
                            }
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'docPassportNo' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>
                              {copiedFieldKey === 'docPassportNo' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0F2438] mb-1">
                        {t('جهة القدوم', 'Port of Entry')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.portOfEntry}
                          onChange={(e) =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              portOfEntry: e.target.value,
                              isDirty: true,
                            }))
                          }
                          placeholder={t('مثال: القاهرة / الإسكندرية', 'e.g. Cairo / Alexandria')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        {draft.portOfEntry && (
                          <button
                            type="button"
                            onClick={() => void handleCopyFieldValue('portOfEntry', draft.portOfEntry)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#C6A052]/50 bg-white hover:bg-[#FAF8F2] text-[#0F2438] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedFieldKey === 'portOfEntry' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#9E7B33]" />
                            )}
                            <span>{copiedFieldKey === 'portOfEntry' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Visitors List Table / Cards */}
                  {(() => {
                    const visitors = (draft.visitorsList && draft.visitorsList.length > 0)
                      ? draft.visitorsList
                      : (activeTraveler.visitorsList || []);
                    if (!visitors || visitors.length === 0) return null;
                    return (
                      <div className="space-y-3 mt-4 pt-4 border-t border-slate-200">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-emerald-600" />
                            <span className="text-xs font-black text-[#0F2438]">
                              {t(
                                `بيانات المطلوبين للزيارة (${visitors.length} أفراد)`,
                                `Required Visitors (${visitors.length} persons)`
                              )}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-bold text-slate-500">
                            {t('مستخرجة من جدول المستند بالذكاء الاصطناعي', 'AI-extracted from document table')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                          {visitors.map((visitor, idx) => (
                            <div
                              key={idx}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black flex items-center justify-center">
                                    {idx + 1}
                                  </span>
                                  <span className="text-xs font-black text-[#0F2438]">
                                    {visitor.name || t('مسافر بدون اسم', 'Unnamed Traveler')}
                                  </span>
                                </div>
                                {visitor.relationship && (
                                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[#0F2438] text-[10.5px] font-bold">
                                    {visitor.relationship}
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                                <div className="flex items-center justify-between gap-1.5 bg-white border border-slate-200 p-2 rounded-lg">
                                  <div className="min-w-0">
                                    <span className="text-slate-400 block text-[10px]">
                                      {t('رقم الجواز', 'Passport No.')}
                                    </span>
                                    <span className="font-bold text-[#0F2438] tabular-nums truncate block">
                                      {visitor.passportNumber || t('غير مسجل', 'N/A')}
                                    </span>
                                  </div>
                                  {visitor.passportNumber && (
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyFieldValue(`visPass_${idx}`, visitor.passportNumber)}
                                      className="p-1 rounded hover:bg-slate-100 text-[#0F2438] cursor-pointer shrink-0"
                                      title={t('نسخ رقم الجواز', 'Copy Passport No')}
                                    >
                                      {copiedFieldKey === `visPass_${idx}` ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                                      )}
                                    </button>
                                  )}
                                </div>
                                <div className="bg-white border border-slate-200 p-2 rounded-lg">
                                  <span className="text-slate-400 block text-[10px]">
                                    {t('جهة القدوم', 'Port of Entry')}
                                  </span>
                                  <span className="font-bold text-[#0F2438]">
                                    {visitor.portOfEntry || draft.portOfEntry || t('غير محدد', 'Unspecified')}
                                  </span>
                                </div>
                                <div className="bg-white border border-slate-200 p-2 rounded-lg">
                                  <span className="text-slate-400 block text-[10px]">
                                    {t('نوع التأشيرة', 'Visa Type')}
                                  </span>
                                  <span className="font-bold text-[#0F2438]">
                                    {visitor.visaType || t('زيارة عائلية', 'Family Visit')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Action Bar: Save Data / Cancel Draft */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={isSavingAll}
                    className="min-h-[44px] px-5 py-2.5 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer shadow-xs"
                  >
                    {isSavingAll ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>
                      {isSavingAll
                        ? t('جاري الحفظ والمزامنة...', 'Saving & Syncing...')
                        : t('حفظ البيانات', 'Save Data')}
                    </span>
                  </button>

                  {draft.isDirty && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetDraft();
                        setSaveFeedback(null);
                      }}
                      className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t('إلغاء التعديلات غير المحفوظة', 'Discard Draft Changes')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        )}

        {/* SUB-TAB 1 EXTRA: FAMILY MEMBERS & COMPANIONS CLOUD VAULT */}
        {subTab === 'account' && renderFamilyVaultSection()}

        {/* SUB-TAB 1 SECURITY: PERSONAL 6-DIGIT PIN & 12H AUTO-LOCK */}
        {subTab === 'account' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                    {t('الأمان والرقم السري للدخول السريع (PIN)', 'Account Security & 6-Digit PIN')}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(
                      'رقم هاتفك محفوظ للدخول الفوري بالرقم السري (PIN)، وتُقفل الجلسة تلقائياً كل 12 ساعة دون نشاط لحمايتك.',
                      'Your phone stays saved for instant 6-digit PIN unlocks, with an automatic 12-hour inactivity lock for security.'
                    )}
                  </p>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-[11px] font-black shrink-0 w-fit ${
                  activeTraveler.pinHash
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {activeTraveler.pinHash ? t('الـ PIN مفعّل ✓', 'PIN Active ✓') : t('غير مفعّل', 'Not Set')}
              </span>
            </div>

            {securityFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  securityFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {securityFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{securityFeedback.text}</span>
              </div>
            )}

            <div className="bg-[#FAF9F6] border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
              {changePinStep === 'idle' && (
                <button
                  type="button"
                  disabled={isProcessingChangePin}
                  onClick={() => void handleStartChangePinOtp()}
                  className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  {isProcessingChangePin ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{t('تغيير الرقم السري (PIN - 6 أرقام)', 'Change 6-Digit PIN')}</span>
                </button>
              )}

              {changePinStep === 'otp' && (
                <form onSubmit={handleVerifyChangePinOtp} className="space-y-3 pt-1">
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {t(
                        'لحماية حسابك، يرجى التحقق عبر كود الواتساب أولاً قبل تعيين رقم سري (PIN) جديد.',
                        'For security, please verify via WhatsApp OTP before changing your PIN.'
                      )}
                    </p>
                    <a
                      href={buildClientOtpWhatsAppUrl(activeTraveler.phone, lang)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <WhatsAppIcon className="w-4 h-4 shrink-0" variant="white" />
                      <span>
                        {t(
                          'طلب كود تفعيل (OTP) عبر الواتساب (201128440008)',
                          'Request Activation Code (OTP) via WhatsApp (201128440008)'
                        )}
                      </span>
                    </a>
                    <p className="text-[10.5px] font-bold text-emerald-800 text-center">
                      {t('الرد بالكود يتم آلياً عبر واتساب خلال ثوانٍ', 'Code sent automatically via WhatsApp within seconds')}
                    </p>
                  </div>

                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    dir="ltr"
                    required
                    value={changePinOtpInput}
                    onChange={(e) =>
                      setChangePinOtpInput(
                        normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    placeholder={t('كود التفعيل (6 أرقام)', '6-digit OTP')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-center text-sm font-black tracking-[0.35em] text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />

                  {changePinError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-bold text-red-800">
                      {changePinError}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isProcessingChangePin}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isProcessingChangePin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{t('تحقق من الكود', 'Verify Code')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChangePinStep('idle');
                        setChangePinError('');
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {t('إلغاء', 'Cancel')}
                    </button>
                  </div>
                </form>
              )}

              {changePinStep === 'new_pin' && (
                <form onSubmit={handleSubmitNewAccountPin} className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-emerald-800">
                      {t('تم التحقق! أدخل الرقم السري (PIN) الجديد', 'Verified! Enter your new PIN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowChangePins((v) => !v)}
                      className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {showChangePins ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showChangePins ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}</span>
                    </button>
                  </div>

                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    dir="ltr"
                    required
                    value={changePinNewInput}
                    onChange={(e) =>
                      setChangePinNewInput(
                        normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    placeholder={t('الرقم السري الجديد (6 أرقام)', 'New 6-digit PIN')}
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-center text-sm font-black tracking-[0.35em] text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7] ${
                      showChangePins ? '' : '[-webkit-text-security:disc]'
                    }`}
                  />

                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    dir="ltr"
                    required
                    value={changePinConfirmInput}
                    onChange={(e) =>
                      setChangePinConfirmInput(
                        normalizeArabicDigits(e.target.value).replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    placeholder={t('تأكيد الرقم السري الجديد', 'Confirm new 6-digit PIN')}
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-center text-sm font-black tracking-[0.35em] text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7] ${
                      showChangePins ? '' : '[-webkit-text-security:disc]'
                    }`}
                  />

                  {changePinError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-bold text-red-800">
                      {changePinError}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isProcessingChangePin}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isProcessingChangePin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{t('حفظ الرقم السري الجديد', 'Save New PIN')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChangePinStep('idle');
                        setChangePinError('');
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {t('إلغاء', 'Cancel')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 2: MY ORDERS & VISA TRACKER */}
        {subTab === 'orders' && (
          <div className="space-y-5">
            {renderIssuedDeliverablesSection()}

            {!clientHasActiveOrder ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-xs text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FAF8F2] border border-[#E5C887] text-[#9E7B33] flex items-center justify-center shadow-xs">
                  <FileText className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                    {t(
                      'لا توجد طلبات مسجلة في محفظتك بعد — اختر خدمة للبدء',
                      'No orders recorded in your wallet yet — Choose a service to begin'
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {t(
                      'عند اختيارك لخدمة سياحية أو تأشيرة وتأكيد طلبك، أو رفع مستندات التنفيذ، سيظهر طلبك هنا مباشرةً لمتابعة مراحله أولاً بأول.',
                      'Once you select a service and submit a request or upload your documents for processing, your live order tracker will appear right here.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {onNavigateToServices && (
                    <button
                      type="button"
                      onClick={onNavigateToServices}
                      className="min-h-[44px] px-6 py-2.5 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-sm transition cursor-pointer"
                    >
                      <span>{t('تصفح الخدمات وحجز خدمة جديدة', 'Browse & Choose a Service')}</span>
                      {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSendWalletSummaryWhatsApp}
                    className="min-h-[44px] px-5 py-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4.5 h-4.5" variant="white" />
                    <span>{t('تواصل معنا عبر واتساب', 'Contact Us on WhatsApp')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#0284C7]/10 text-[#0284C7] flex items-center justify-center">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                        {t('متابعة حالة المعاملة والتأشيرة', 'Visa & Application Status Tracker')}
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        {draft.preferredVisaType ||
                          activeTraveler.preferredVisaType ||
                          t('معاملة قيد المتابعة لدى مسارك', 'Application tracked with Masarik')}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F2] border border-[#E5C887] text-[11px] font-black text-[#0F2438] tabular-nums"
                      dir="ltr"
                    >
                      {t('رقم الطلب:', 'Order No:')} {activeTraveler.orderCode || buildOrderCodeFromPhone(activeTraveler.phone)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                        activeTraveler.orderStatus === 'تم تنفيذ الطلب' ||
                        activeTraveler.orderStatus === 'مكتمل'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0F2438] text-[#E5C887]'
                      }`}
                    >
                      {(activeTraveler.orderStatus === 'تم تنفيذ الطلب' ||
                        activeTraveler.orderStatus === 'مكتمل') && (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{translateOrderStatus(activeTraveler.orderStatus, lang)}</span>
                    </span>
                  </div>
                </div>

                {/* Visual Progress Bar Header */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span>{t('تقدم الطلب الحالي', 'Order Progress')}</span>
                    <span className="text-[#0F2438] font-black tabular-nums">
                      {Math.round(((Math.max(currentStatusIdx, 0) + 1) / VISA_ORDER_STATUSES.length) * 100)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                    <div
                      className="h-full bg-gradient-to-l from-emerald-500 to-[#0284C7] rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.round(
                          ((Math.max(currentStatusIdx, 0) + 1) / VISA_ORDER_STATUSES.length) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 4-Stage Visual Order Timeline */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 sm:gap-2.5">
                  {VISA_ORDER_STATUSES.map((st, idx) => {
                    const completed = idx < currentStatusIdx;
                    const current = idx === currentStatusIdx;
                    const StepArrow = isAr ? ArrowLeft : ArrowRight;
                    const StageIcon =
                      idx === 0
                        ? FileText
                        : idx === 1
                        ? Clock
                        : idx === 2
                        ? CalendarCheck2
                        : CheckCircle2;

                    return (
                      <React.Fragment key={st}>
                        <div
                          className={`flex-1 p-3.5 sm:p-4 rounded-2xl border transition-all flex md:flex-col items-center md:text-center gap-3 md:gap-2 ${
                            current
                              ? 'bg-[#0F2438] text-white border-[#C6A052] ring-2 ring-[#C6A052]/35 shadow-md'
                              : completed
                              ? 'bg-emerald-50 text-emerald-950 border-emerald-300'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border font-black text-xs tabular-nums ${
                              current
                                ? 'bg-[#C6A052] text-[#0A1926] border-[#E5C887]'
                                : completed
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-white text-slate-400 border-slate-200'
                            }`}
                          >
                            {completed ? (
                              <Check className="w-5 h-5 stroke-[2.75]" />
                            ) : (
                              <StageIcon className="w-5 h-5" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 md:flex-initial">
                            <span
                              className={`text-[10.5px] font-black block tabular-nums ${
                                current
                                  ? 'text-[#E5C887]'
                                  : completed
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {t(`المرحلة ${idx + 1}`, `Stage ${idx + 1}`)}
                            </span>
                            <span
                              className={`text-xs sm:text-sm font-black leading-snug block ${
                                current
                                  ? 'text-white'
                                  : completed
                                  ? 'text-emerald-950'
                                  : 'text-slate-500'
                              }`}
                            >
                              {translateOrderStatus(st, lang)}
                            </span>
                            {current && (
                              <span className="inline-block mt-1 text-[10px] font-bold text-[#E5C887]">
                                {t('● الحالة الحالية', '● Current Stage')}
                              </span>
                            )}
                          </div>
                        </div>

                        {idx < VISA_ORDER_STATUSES.length - 1 && (
                          <div className="hidden md:flex items-center justify-center shrink-0">
                            <StepArrow
                              className={`w-4 h-4 ${
                                idx < currentStatusIdx ? 'text-emerald-600' : 'text-slate-300'
                              }`}
                            />
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {activeTraveler.adminNotes ? (
                  <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs sm:text-sm text-[#0F2438]">
                    <span className="font-black block mb-1">
                      {t('ملاحظة وتحديث من إدارة مسارك:', 'Update & Note from Masarik Team:')}
                    </span>
                    <p className="leading-relaxed text-slate-700">{activeTraveler.adminNotes}</p>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-500">
                    {t(
                      'لا توجد ملاحظات إضافية مسجلة حالياً. سيتم إشعارك فور تحديد موعد تساهيل أو صدور تحديث جديد.',
                      'No additional notes posted yet. Updates appear here automatically once reviewed by our team.'
                    )}
                  </div>
                )}

                {(currentStatusIdx >= 2 ||
                  Boolean(
                    activeTraveler.appointmentDetails?.appointmentDate ||
                      activeTraveler.appointmentDetails?.appointmentTime ||
                      activeTraveler.appointmentDetails?.referenceNumber
                  )) && (
                  <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white rounded-2xl p-4 sm:p-5 border border-[#C6A052]/65 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[#C6A052] text-[#0A1926] flex items-center justify-center shrink-0 shadow-xs">
                        <QrCode className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black text-white">
                            {t('بطاقة باركود الموعد السريع (QR Pass)', 'Express Appointment QR Pass')}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10.5px] font-black text-emerald-300">
                            {t('جاهزة للإبراز عند الدخول', 'Ready for Entry')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {activeTraveler.appointmentDetails?.serviceType ||
                            activeTraveler.preferredVisaType ||
                            t('موعد خدمة محجوز لدى مسارك', 'Confirmed Service Appointment')}
                          {activeTraveler.appointmentDetails?.appointmentDate && (
                            <span className="text-[#E5C887] font-black mx-1.5 tabular-nums" dir="ltr">
                              • {activeTraveler.appointmentDetails.appointmentDate}{' '}
                              {activeTraveler.appointmentDetails.appointmentTime || ''}
                            </span>
                          )}
                        </p>
                        {activeTraveler.appointmentDetails?.location && (
                          <p className="text-[11px] text-slate-300 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#E5C887] shrink-0" />
                            <span>{activeTraveler.appointmentDetails.location}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowQrPassModal(true)}
                      className="min-h-[44px] px-4 py-2.5 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98] cursor-pointer shrink-0"
                    >
                      <QrCode className="w-4.5 h-4.5" />
                      <span>{t('عرض باركود الموعد (QR)', 'Show Appointment QR')}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {(currentStatusIdx >= 2 ||
                    Boolean(activeTraveler.appointmentDetails?.appointmentDate)) && (
                    <button
                      type="button"
                      onClick={() => setShowQrPassModal(true)}
                      className="min-h-[44px] px-4 py-2.5 bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] border border-[#C6A052] rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer"
                    >
                      <QrCode className="w-4.5 h-4.5" />
                      <span>{t('عرض باركود الموعد (QR)', 'Show Appointment QR')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSendWalletSummaryWhatsApp}
                    className="min-h-[44px] px-5 py-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer"
                  >
                    <WhatsAppIcon className="w-4.5 h-4.5" variant="white" />
                    <span>{t('استفسار عن حالة طلبي عبر واتساب', 'Inquire About Order via WhatsApp')}</span>
                  </button>

                  {onNavigateToServices && (
                    <button
                      type="button"
                      onClick={onNavigateToServices}
                      className="min-h-[44px] px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#0F2438] rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer"
                    >
                      {t('تصفح الخدمات وحجز خدمة جديدة', 'Browse & Request New Service')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 3: ISSUED DOCS & PERSONAL DOCUMENT WALLET */}
        {subTab === 'documents' && (
          <>
            {renderIssuedDeliverablesSection()}

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#0F2438]">
                    {t(
                      `مستنداتي الشخصية والصور السحابية (${combinedDocuments.length})`,
                      `Personal Documents & Cloud Wallet (${combinedDocuments.length})`
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t(
                      'مستنداتك محفوظة سحابياً للوصول والتحميل من أي جهاز في أي وقت',
                      'Your documents are cloud-synced for instant access & download from any device'
                    )}
                  </p>
                </div>
              </div>

            {/* Account Holder Primary Cloud Vault Cards (Personal Photo + Passport Download) */}
            {(effectiveAvatarUrl || latestPassportScan) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F2] border border-[#E5C887] rounded-2xl p-3.5">
                {effectiveAvatarUrl && (
                  <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={effectiveAvatarUrl}
                        alt={headerDisplayName}
                        loading="lazy"
                        decoding="async"
                        className="w-12 h-12 rounded-full object-cover border-2 border-[#C6A052] shrink-0 cursor-pointer"
                        onClick={() =>
                          setPreviewLightbox({
                            label: t('الصورة الشخصية لصاحب الحساب', 'Account Holder Photo'),
                            dataUrl: effectiveAvatarUrl,
                            downloadName: buildDescriptiveFilename(
                              'Photo',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            ),
                          })
                        }
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-black text-[#0F2438] block truncate">
                          {t('الصورة الشخصية (صاحب الحساب)', 'Personal Photo (Owner)')}
                        </span>
                        <span className="text-[10.5px] text-slate-500 block truncate">
                          {headerDisplayName}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: t('الصورة الشخصية لصاحب الحساب', 'Account Holder Photo'),
                            dataUrl: effectiveAvatarUrl,
                            downloadName: buildDescriptiveFilename(
                              'Photo',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            ),
                          })
                        }
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2438] cursor-pointer"
                        title={t('معاينة', 'Preview')}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={downloadingKey === 'docs-owner-photo'}
                        onClick={() =>
                          void handleDirectDownload(
                            'docs-owner-photo',
                            effectiveAvatarUrl,
                            buildDescriptiveFilename(
                              'Photo',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            )
                          )
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('تحميل', 'Download')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {latestPassportScan && (
                  <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={latestPassportScan.dataUrl}
                        alt={latestPassportScan.label}
                        loading="lazy"
                        decoding="async"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 cursor-pointer"
                        onClick={() =>
                          setPreviewLightbox({
                            label: latestPassportScan.label,
                            dataUrl: latestPassportScan.dataUrl,
                            downloadName: buildDescriptiveFilename(
                              'Passport',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            ),
                          })
                        }
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-black text-[#0F2438] block truncate">
                          {t('صورة جواز السفر (صاحب الحساب)', 'Passport Photo (Owner)')}
                        </span>
                        <span className="text-[10.5px] text-slate-500 block truncate tabular-nums uppercase">
                          {draft.passportNumber || activeTraveler.passportNumber || latestPassportScan.fileName}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLightbox({
                            label: latestPassportScan.label,
                            dataUrl: latestPassportScan.dataUrl,
                            downloadName: buildDescriptiveFilename(
                              'Passport',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            ),
                          })
                        }
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2438] cursor-pointer"
                        title={t('معاينة', 'Preview')}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={downloadingKey === 'docs-owner-passport'}
                        onClick={() =>
                          void handleDirectDownload(
                            'docs-owner-passport',
                            latestPassportScan.dataUrl,
                            buildDescriptiveFilename(
                              'Passport',
                              draft.firstName || names.firstName,
                              draft.lastName || names.lastName
                            )
                          )
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('تحميل الجواز', 'Download')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Attach New Document Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 p-3.5 rounded-2xl">
              <select
                value={docType}
                onChange={(e) => {
                  const val = e.target.value as TravelerDocument['docType'];
                  setDocType(val);
                  if (val === 'passport') setDocLabel(t('صورة جواز السفر', 'Passport Copy'));
                  else if (val === 'photo')
                    setDocLabel(t('صورة شخصية بخلفية بيضاء', 'White-Background Photo'));
                  else if (val === 'visa')
                    setDocLabel(t('نسخة التأشيرة / باركود تساهيل', 'Visa / Tasheer Barcode'));
                  else if (val === 'contract')
                    setDocLabel(t('عقد عمل / مستند موثق', 'Attested Contract / Certificate'));
                  else if (val === 'receipt')
                    setDocLabel(t('إيصال دفع / تحويل مالي', 'Payment Receipt'));
                }}
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
              >
                <option value="passport">{t('جواز سفر', 'Passport')}</option>
                <option value="photo">{t('صورة شخصية', 'Personal Photo')}</option>
                <option value="visa">{t('تأشيرة / تساهيل', 'Visa / Tasheer')}</option>
                <option value="contract">{t('عقد / شهادة', 'Contract / Certificate')}</option>
                <option value="receipt">{t('إيصال دفع / تحويل مالي', 'Payment Receipt')}</option>
                <option value="other">{t('مستند آخر', 'Other Document')}</option>
              </select>

              <input
                type="text"
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                placeholder={t('تسمية المستند', 'Document Label')}
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0F2438]"
              />

              <input
                ref={walletFileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf"
                onChange={handleStageWalletDoc}
                className="hidden"
              />

              <button
                type="button"
                disabled={isUploadingBatchDocs}
                onClick={() => walletFileInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isUploadingBatchDocs ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>
                  {isUploadingBatchDocs
                    ? t('جاري الضغط والرفع...', 'Compressing & Uploading...')
                    : t('رفع صور أو ملفات PDF (متعدد)', 'Upload Photos / PDFs (Batch)')}
                </span>
              </button>
            </div>

            {isExtractingPassport && (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900 flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin shrink-0" />
                <span>
                  {t(
                    'جاري قراءة رقم الجواز والاسم تلقائياً بالذكاء الاصطناعي...',
                    'Auto-extracting passport number & name via AI...'
                  )}
                </span>
              </div>
            )}

            {passportExtractFeedback && !isExtractingPassport && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  passportExtractFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{passportExtractFeedback.text}</span>
              </div>
            )}

            {/* Document Cards Grid */}
            {combinedDocuments.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {combinedDocuments.map((doc) => {
                  const isPdfFile = (doc.fileName || '').toLowerCase().endsWith('.pdf');
                  const savedDoc = doc.isStaged ? null : doc;
                  const docStatus: DocumentReviewStatus | undefined = savedDoc?.status;
                  const docStatusNote: string | undefined = savedDoc?.statusNote;

                  return (
                  <div
                    key={doc.id}
                    className={`rounded-2xl p-3 border flex flex-col justify-between gap-3 ${
                      doc.isStaged
                        ? 'bg-amber-50/50 border-amber-300'
                        : docStatus === 'pending_completion'
                        ? 'bg-red-50/40 border-red-200'
                        : docStatus === 'completed'
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {isPdfFile ? (
                        <div className="w-16 h-16 rounded-xl border border-slate-200 bg-red-50 text-red-600 flex flex-col items-center justify-center shrink-0">
                          <FileText className="w-6 h-6" />
                          <span className="text-[9px] font-black mt-0.5">PDF</span>
                        </div>
                      ) : (
                        <img
                          src={getDisplayableDriveImageUrl(doc.dataUrl)}
                          alt={doc.label}
                          loading="lazy"
                          decoding="async"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-white cursor-pointer"
                          onClick={() => setPreviewLightbox({ label: doc.label, dataUrl: doc.dataUrl })}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-[#0F2438] truncate">
                            {doc.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 block truncate">
                          {doc.fileName}
                        </span>
                        {doc.isStaged ? (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-bold text-amber-900">
                            {t('بانتظار الحفظ', 'Pending Save')}
                          </span>
                        ) : docStatus ? (
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full border text-[10px] font-black ${
                              docStatus === 'completed'
                                ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                : docStatus === 'pending_completion'
                                ? 'bg-red-100 border-red-300 text-red-900'
                                : 'bg-sky-100 border-sky-300 text-sky-900'
                            }`}
                          >
                            {docStatus === 'completed'
                              ? t('مكتمل ومعتمد ✓', 'Completed ✓')
                              : docStatus === 'pending_completion'
                              ? t('مطلوب استكماله', 'Needs Completion')
                              : t('تم الاستلام', 'Received')}
                          </span>
                        ) : null}
                        {docStatusNote && (
                          <p className="text-[10.5px] font-bold text-amber-900 mt-1 leading-snug">
                            {docStatusNote}
                          </p>
                        )}
                      </div>
                    </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isPdfFile ? (
                            <a
                              href={getDriveViewUrl(
                                doc.dataUrl,
                                savedDoc?.viewUrl,
                                savedDoc?.storagePath
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-[#0F2438] flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{t('فتح PDF', 'Open PDF')}</span>
                            </a>
                          ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewLightbox({
                                label: doc.label,
                                dataUrl: doc.dataUrl,
                                downloadName:
                                  doc.docType === 'passport'
                                    ? buildDescriptiveFilename(
                                        'Passport',
                                        draft.firstName || names.firstName,
                                        draft.lastName || names.lastName
                                      )
                                    : doc.docType === 'photo'
                                    ? buildDescriptiveFilename(
                                        'Photo',
                                        draft.firstName || names.firstName,
                                        draft.lastName || names.lastName
                                      )
                                    : doc.fileName || `${doc.docType}.jpg`,
                              })
                            }
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-[#0F2438] flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('عرض', 'View')}</span>
                          </button>
                          )}

                          {doc.dataUrl && (
                            <button
                              type="button"
                              disabled={downloadingKey === `doc-${doc.id}`}
                              onClick={() =>
                                void handleDirectDownload(
                                  `doc-${doc.id}`,
                                  doc.dataUrl,
                                  doc.docType === 'passport'
                                    ? buildDescriptiveFilename(
                                        'Passport',
                                        draft.firstName || names.firstName,
                                        draft.lastName || names.lastName
                                      )
                                    : doc.docType === 'photo'
                                    ? buildDescriptiveFilename(
                                        'Photo',
                                        draft.firstName || names.firstName,
                                        draft.lastName || names.lastName
                                      )
                                    : doc.fileName || `${doc.docType}.jpg`
                                )
                              }
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-black text-emerald-900 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {downloadingKey === `doc-${doc.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              <span>{t('تحميل', 'Download')}</span>
                            </button>
                          )}

                          {(doc.docType === 'passport' || doc.docType === 'visa') && doc.dataUrl && (
                            <button
                              type="button"
                              disabled={isExtractingPassport}
                              onClick={async () => {
                                try {
                                  const fetched = await fetchFileAsBase64WithMime(
                                    doc.dataUrl,
                                    doc.fileName
                                  );
                                  void runAutoPassportExtractionIntoDraft(
                                    fetched.base64,
                                    fetched.mimeType
                                  );
                                } catch {
                                  // Ignore unreadable file
                                }
                              }}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[11px] font-bold text-[#0284C7] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>{t('قراءة بالذكاء ✨', 'AI Scan ✨')}</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveDocument(doc.id, doc.isStaged)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title={t('حذف المستند', 'Delete Document')}
                          aria-label={t('حذف المستند', 'Delete Document')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              ) : (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                  <FileText className="w-6 h-6 text-slate-400" />
                  <span>
                    {t('لا توجد مستندات مرفوعة حالياً في محفظتك.', 'No documents in your wallet yet.')}
                  </span>
                </div>
              )}

              {/* Explicit Save / Cancel Bar when Draft has changes */}
              {draft.isDirty && (
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSavingAll}
                    onClick={() => void handleCommitSaveAll()}
                    className="min-h-[44px] px-5 py-2.5 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 transition cursor-pointer shadow-xs"
                  >
                    {isSavingAll ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>
                      {isSavingAll
                        ? t('جاري رفع وحفظ المستندات...', 'Uploading & Saving...')
                        : t('حفظ البيانات والمستندات', 'Save Data & Documents')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onResetDraft();
                      setSaveFeedback(null);
                    }}
                    className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t('إلغاء التعديلات', 'Cancel Changes')}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* SUB-TAB 3 EXTRA: FAMILY MEMBERS & COMPANIONS CLOUD VAULT */}
        {subTab === 'documents' && renderFamilyVaultSection()}

        {/* SUB-TAB 4: DIRECT LIVE CHAT WITH MASARIK MANAGEMENT */}
        {subTab === 'chat' && (
          <DirectChatPanel
            phone={activeTraveler.phone}
            recipientTitle={t('إدارة مسارك للإنجاز السياحي', 'Masarik Tourism Support')}
            recipientSubtitle={
              activeTraveler.accountType === 'b2b_partner'
                ? t('قناة دعم شركاء الشركات (B2B)', 'B2B Partner Priority Support')
                : t('رد فوري وتبادل الصور وملفات PDF', 'Live support & document exchange')
            }
            senderRole="client"
            senderName={
              activeTraveler.accountType === 'b2b_partner' && activeTraveler.companyName
                ? activeTraveler.companyName
                : headerDisplayName
            }
            accountType={activeTraveler.accountType || 'individual'}
            clientName={headerDisplayName}
            companyName={activeTraveler.companyName}
            onInspectImage={(url, title) =>
              setPreviewLightbox({ label: title, dataUrl: url, downloadName: title })
            }
          />
        )}
      </div>

      {/* Live Camera Selfie Capture Modal */}
      {isCameraModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={handleCloseCameraModal}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#C6A052]"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="bg-[#0F2438] text-white px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4.5 h-4.5 text-[#E5C887]" />
                <span className="text-sm font-black">
                  {t('التقاط صورة شخصية مباشرة', 'Live Camera Selfie Capture')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseCameraModal}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="relative aspect-square w-full max-w-[320px] mx-auto rounded-2xl overflow-hidden bg-slate-900 border-2 border-[#C6A052]">
                {capturedSnapshotDataUrl ? (
                  <img
                    src={capturedSnapshotDataUrl}
                    alt="Captured Selfie"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                )}
              </div>
              <canvas ref={cameraCanvasRef} className="hidden" />

              {cameraError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 text-center">
                  {cameraError}
                </div>
              )}

              <div className="flex items-center justify-center gap-2.5">
                {!capturedSnapshotDataUrl ? (
                  <button
                    type="button"
                    onClick={handleCaptureCameraSnapshot}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t('التقاط الصورة الآن', 'Capture Photo')}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isUploadingAvatarImmediate}
                      onClick={() => setCapturedSnapshotDataUrl(null)}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2438] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t('إعادة الالتقاط', 'Retake')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingAvatarImmediate}
                      onClick={() => void handleConfirmSaveCapturedAvatar()}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#0F2438] hover:bg-[#163B65] text-[#E5C887] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isUploadingAvatarImmediate ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      <span>{t('اعتماد وحفظ فوراً', 'Confirm & Save')}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Document Lightbox Preview Modal */}
      {previewLightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewLightbox(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
            dir={dir}
          >
            <div className="bg-[#0F2438] text-white px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-black truncate">{previewLightbox.label}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleDirectDownload(
                      'lightbox',
                      previewLightbox.dataUrl,
                      previewLightbox.downloadName || 'Masarik_Document.jpg'
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#C6A052] hover:bg-[#d4b063] text-[#0A1926] text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('تحميل', 'Download')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLightbox(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  aria-label={t('إغلاق', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={getDisplayableDriveImageUrl(previewLightbox.dataUrl)}
                alt={previewLightbox.label}
                loading="lazy"
                decoding="async"
                className="max-h-[68vh] w-auto object-contain rounded-xl shadow-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Centered Floating Client Notification Bell Modal */}
      {showClientBellModal && activeTraveler && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50 bg-[#0A1926]/65 backdrop-blur-xs p-4"
          onClick={() => setShowClientBellModal(false)}
          dir={dir}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#0F2438] text-white border-2 border-[#C6A052]/70 shadow-2xl p-5 space-y-3.5 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t('إشعارات الرسائل والتنبيهات الفورية', 'Instant Messages & Alerts')}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#C6A052]/20 border border-[#C6A052]/50 text-[#E5C887] flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <span className="text-sm font-black text-white">
                  {t('إشعارات الرسائل والتنبيهات', 'Messages & Alerts')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowClientBellModal(false)}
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
                    isClientBellActive ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span>
                  {isClientBellActive
                    ? t('الإشعارات مفعّلة على هذا الجهاز ✅', 'Notifications enabled on this device ✅')
                    : t('الإشعارات غير مفعّلة حالياً', 'Notifications not enabled yet')}
                </span>
              </div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                {t(
                  'استقبل تنبيهات فورية في شريط الهاتف فور وصول أي رسالة أو مستند أو تحديث لطلبك.',
                  'Receive instant phone alerts whenever a message, document, or order update arrives.'
                )}
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isActivatingClientPush}
                onClick={() => void handleEnableClientBellPush()}
                className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A052] to-[#E5C887] text-[#0A1926] text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer hover:brightness-105 active:scale-95 disabled:opacity-60"
              >
                {isActivatingClientPush ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Smartphone className="w-4 h-4" />
                )}
                <span>{t('تفعيل إشعارات الهاتف 🔔', 'Enable Phone Alerts 🔔')}</span>
              </button>

              <button
                type="button"
                disabled={isTestingClientPush}
                onClick={() => void handleTestClientBellPush()}
                className="w-full min-h-[42px] px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E5C887] border border-[#C6A052]/40 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 disabled:opacity-60"
              >
                {isTestingClientPush ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span>{t('اختبار الإشعار والصوت 🔊', 'Test Alert & Chime 🔊')}</span>
              </button>
            </div>

            {clientBellFeedback && (
              <div
                className={`p-2.5 rounded-xl text-[11px] font-bold text-center border ${
                  clientBellFeedback.type === 'success'
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : clientBellFeedback.type === 'info'
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-100'
                    : 'bg-red-500/20 border-red-400/50 text-red-200'
                }`}
              >
                {clientBellFeedback.text}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Express Appointment QR Pass Modal */}
      {activeTraveler && (
        <AppointmentQrPassModal
          isOpen={showQrPassModal}
          onClose={() => setShowQrPassModal(false)}
          traveler={activeTraveler}
        />
      )}
    </div>
  );
};
