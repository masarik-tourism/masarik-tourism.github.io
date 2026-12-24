import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { AccountType, TravelerProfile } from '../types/travel';
import { useLanguage } from '../contexts/LanguageContext';
import { digitsOnly, formatPhoneForDisplay, splitPassportName } from '../utils/travelerStore';
import { getSavedClientPhone } from '../utils/deviceTrust';
import {
  GoogleAuthUserSnapshot,
  completeGoogleOnboardingCloud,
  consumeGoogleRedirectOutcome,
  findClientByGoogleCloud,
  isValidNumericPin,
  isValidOptionalEmail,
  loginOrRegisterPhonePinCloud,
  normalizeNumericPin,
  normalizeOptionalEmail,
  signInWithGoogleAuth,
  startSessionForGoogleClientCloud,
} from '../utils/dualAuthService';
import { detectEmbeddedWebView } from '../utils/googleAuthEnvironment';
import { openCustomerServiceWhatsApp } from '../utils/communication';
import { WhatsAppIcon } from './WhatsAppIcon';
import { SixDigitPinInput } from './SixDigitPinInput';

interface DualAuthCardProps {
  dir: 'rtl' | 'ltr';
  sessionExpiredAlert?: string | null;
  onClearSessionExpiredAlert?: () => void;
  magicLinkFeedback?: string | null;
  onClearMagicLinkFeedback?: () => void;
  onGoHome?: () => void;
  onAuthenticated: () => void;
  BackArrow: React.FC<{ className?: string }>;
}

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const DualAuthCard: React.FC<DualAuthCardProps> = ({
  dir,
  sessionExpiredAlert,
  onClearSessionExpiredAlert,
  magicLinkFeedback,
  onClearMagicLinkFeedback,
  onGoHome,
  onAuthenticated,
  BackArrow,
}) => {
  const { lang, t } = useLanguage();
  const savedPhone = getSavedClientPhone() || '';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState(savedPhone);
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('individual');
  const [companyName, setCompanyName] = useState('');

  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const webViewInfo = useMemo(() => detectEmbeddedWebView(), []);

  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isRedirectingGoogle, setIsRedirectingGoogle] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [hideGoogleOption, setHideGoogleOption] = useState<boolean>(webViewInfo.isEmbedded);

  // First-time / incomplete Google onboarding state
  const [pendingGoogleUser, setPendingGoogleUser] = useState<GoogleAuthUserSnapshot | null>(null);
  const [pendingGoogleExistingProfile, setPendingGoogleExistingProfile] =
    useState<TravelerProfile | null>(null);
  const [googlePhone, setGooglePhone] = useState(savedPhone);
  const [googlePin, setGooglePin] = useState('');
  const [showGooglePin, setShowGooglePin] = useState(false);
  const [googleFirstName, setGoogleFirstName] = useState('');
  const [googleLastName, setGoogleLastName] = useState('');
  const [googleAccountType, setGoogleAccountType] = useState<AccountType>('individual');
  const [googleCompanyName, setGoogleCompanyName] = useState('');

  const handleResolvedGoogleUser = async (user: GoogleAuthUserSnapshot) => {
    setError('');
    setInfoNotice('');
    const existing = await findClientByGoogleCloud(user.uid, user.email);
    const existingPhone = digitsOnly(existing?.phoneNormalized || existing?.phone || '', 20);
    const hasCompletePhoneAndPin =
      Boolean(existing) && /^[0-9]{8,20}$/.test(existingPhone) && Boolean(existing?.pinHash);

    if (existing && hasCompletePhoneAndPin) {
      await startSessionForGoogleClientCloud(existing, user);
      onClearSessionExpiredAlert?.();
      onClearMagicLinkFeedback?.();
      onAuthenticated();
      return;
    }

    const split = splitPassportName(user.displayName || '');
    setPendingGoogleExistingProfile(existing || null);
    setGoogleFirstName(existing?.firstName || split.firstName || '');
    setGoogleLastName(existing?.lastName || split.lastName || '');
    setGoogleAccountType(existing?.accountType || 'individual');
    setGoogleCompanyName(existing?.companyName || '');
    setGooglePhone(existingPhone || savedPhone || '');
    setGooglePin('');
    setShowGooglePin(false);
    setPendingGoogleUser(user);
    setInfoNotice(
      existing
        ? t(
            'تم العثور على حسابك السابق بنجاح! يرجى تأكيد رقم الواتساب وتعيين رقم سري من 6 أرقام لربطه ودخولك من تطبيق الأندرويد أيضاً.',
            'We found your existing account! Please confirm your WhatsApp number and set a 6-digit PIN to link it for Android app login too.'
          )
        : t(
            'مرحباً بك! خطوة واحدة إجبارية لإكمال حسابك: أدخل رقم الواتساب ورقماً سرياً من 6 أرقام لتتمكن من الدخول عبر تطبيق الأندرويد أيضاً.',
            'Welcome! One required step to complete your account: enter your WhatsApp number and a 6-digit PIN so you can also sign in on the Android app.'
          )
    );
  };

  // Catch returning mobile/desktop redirect sign-in result or error cleanly
  useEffect(() => {
    let active = true;
    void (async () => {
      const outcome = await consumeGoogleRedirectOutcome();
      if (!active) return;
      if (outcome.disallowedWebView) {
        setHideGoogleOption(true);
        return;
      }
      if (outcome.error) {
        setError(outcome.error);
        return;
      }
      if (!outcome.user) return;
      setIsGoogleLoading(true);
      try {
        await handleResolvedGoogleUser(outcome.user);
      } finally {
        if (active) setIsGoogleLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignInClick = async () => {
    setError('');
    setInfoNotice('');
    setShowForgotHelp(false);
    onClearMagicLinkFeedback?.();
    onClearSessionExpiredAlert?.();

    if (hideGoogleOption) {
      return;
    }

    setIsGoogleLoading(true);
    let keptRedirecting = false;
    try {
      const res = await signInWithGoogleAuth();
      if (res.cancelled) return;
      if (res.redirected) {
        keptRedirecting = true;
        setIsRedirectingGoogle(true);
        return;
      }
      if (res.disallowedWebView) {
        setHideGoogleOption(true);
        setInfoNotice(
          t(
            'يمكنك تسجيل الدخول فوراً وبأمان برقم الهاتف والرقم السري بالأسفل.',
            'You can sign in immediately and securely using your Phone Number and PIN below.'
          )
        );
        return;
      }
      if (!res.ok || !res.user) {
        setError(
          res.error ||
            t(
              'تعذر تسجيل الدخول عبر Google حالياً. يمكنك الدخول فوراً برقم الهاتف والرقم السري.',
              'Could not complete Google Sign-In right now. You can sign in immediately with Phone + PIN.'
            )
        );
        return;
      }
      await handleResolvedGoogleUser(res.user);
    } finally {
      if (!keptRedirecting) {
        setIsGoogleLoading(false);
      }
    }
  };

  const handleGoogleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setError('');
    setInfoNotice('');

    const cleanGooglePin = normalizeNumericPin(googlePin);
    if (!isValidNumericPin(cleanGooglePin)) {
      setError(
        t(
          'يرجى إدخال جميع الأرقام الستة للرقم السري (6 أرقام بالضبط).',
          'Please enter all 6 digits for your numeric PIN.'
        )
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await completeGoogleOnboardingCloud({
        googleUser: pendingGoogleUser,
        rawPhone: googlePhone,
        pin: cleanGooglePin,
        firstName: googleFirstName,
        lastName: googleLastName,
        accountType: googleAccountType,
        companyName: googleCompanyName,
        existingProfile: pendingGoogleExistingProfile,
      });
      if (!res.ok) {
        setError(res.error || t('تعذر إكمال بيانات الحساب.', 'Could not complete profile setup.'));
        return;
      }
      setPendingGoogleUser(null);
      setPendingGoogleExistingProfile(null);
      onClearSessionExpiredAlert?.();
      onClearMagicLinkFeedback?.();
      onAuthenticated();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhonePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoNotice('');
    setShowForgotHelp(false);
    onClearMagicLinkFeedback?.();
    onClearSessionExpiredAlert?.();

    const cleanPin = normalizeNumericPin(pin);
    if (!isValidNumericPin(cleanPin)) {
      setError(
        t(
          'يرجى إدخال جميع الأرقام الستة للرقم السري (6 أرقام بالضبط).',
          'Please enter all 6 digits for your numeric PIN.'
        )
      );
      return;
    }

    const cleanEmail = mode === 'register' ? normalizeOptionalEmail(email) : '';
    if (mode === 'register' && !isValidOptionalEmail(cleanEmail)) {
      setError(
        t(
          'يرجى إدخال بريد إلكتروني صحيح أو ترك الحقل فارغاً.',
          'Please enter a valid email address or leave it blank.'
        )
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loginOrRegisterPhonePinCloud({
        mode,
        rawPhone: phone,
        pin: cleanPin,
        email: mode === 'register' ? cleanEmail : undefined,
        firstName,
        lastName,
        accountType,
        companyName,
      });

      if (!res.ok) {
        if (res.needsName) {
          setMode('register');
          setInfoNotice(
            t(
              'هذا الرقم غير مسجل بعد — أدخل اسمك (والبريد الإلكتروني اختيارياً) لإنشاء وتفعيل حسابك فوراً بدون كود تحقق!',
              'This phone number is new — enter your name (and optional email) to create and activate your account immediately with no OTP!'
            )
          );
          return;
        }
        setError(res.error || t('تعذر تسجيل الدخول حالياً.', 'Sign in failed.'));
        return;
      }

      onClearSessionExpiredAlert?.();
      onClearMagicLinkFeedback?.();
      onAuthenticated();
    } finally {
      setIsSubmitting(false);
    }
  };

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
          {/* Header */}
          <div className="bg-gradient-to-l from-[#0A1926] via-[#0F2438] to-[#163B65] text-white p-5 sm:p-6 border-b-2 border-[#C6A052]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#C6A052]/20 border border-[#C6A052]/60 text-[#E5C887] flex items-center justify-center shrink-0">
                  {pendingGoogleUser ? <ShieldCheck className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg font-black text-white leading-snug">
                    {pendingGoogleUser
                      ? t('إكمال ربط حساب Google', 'Complete Google Profile')
                      : t('الدخول الفوري أو إنشاء حساب', 'Sign In or Create Account')}
                  </h1>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {pendingGoogleUser
                      ? t(
                          'خطوة واحدة لتفعيل حسابك وربط رقم الواتساب',
                          'One quick step to link your WhatsApp number & PIN'
                        )
                      : hideGoogleOption
                      ? t(
                          'دخول سريع وآمن برقم الهاتف والرقم السري — بدون أكواد OTP',
                          'Fast, secure sign-in with Phone Number & PIN — no OTP needed'
                        )
                      : t(
                          'دخول مباشر بدون أكواد OTP — عبر Google أو رقم الهاتف والرقم السري',
                          'Instant access with no OTP — via Google or Phone + PIN'
                        )}
                  </p>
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

          {/* FIRST-TIME GOOGLE PROFILE COMPLETION */}
          {pendingGoogleUser ? (
            <form onSubmit={handleGoogleOnboardingSubmit} className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
                {pendingGoogleUser.photoURL ? (
                  <img
                    src={pendingGoogleUser.photoURL}
                    alt={pendingGoogleUser.displayName}
                    className="w-10 h-10 rounded-full object-cover border border-sky-300 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#0F2438] text-[#E5C887] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[#0F2438] truncate">
                    {pendingGoogleUser.displayName || t('مستخدم Google', 'Google User')}
                  </p>
                  <p className="text-[11px] font-mono text-sky-800 truncate" dir="ltr">
                    {pendingGoogleUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingGoogleUser(null);
                    setPendingGoogleExistingProfile(null);
                    setError('');
                    setInfoNotice('');
                  }}
                  className="text-[11px] font-bold text-slate-600 hover:text-[#0F2438] cursor-pointer shrink-0"
                >
                  {t('تغيير', 'Change')}
                </button>
              </div>

              {infoNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{infoNotice}</span>
                </div>
              )}

              {/* Account Type Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGoogleAccountType('individual')}
                  className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    googleAccountType === 'individual'
                      ? 'bg-[#0F2438] text-[#E5C887] border-[#C6A052]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{t('عميل فردي', 'Individual')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleAccountType('b2b_partner')}
                  className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    googleAccountType === 'b2b_partner'
                      ? 'bg-[#0F2438] text-[#E5C887] border-[#C6A052]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{t('شركة شريكة B2B', 'B2B Partner')}</span>
                </button>
              </div>

              {googleAccountType === 'b2b_partner' && (
                <div>
                  <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                    {t('اسم الشركة أو المكتب', 'Company Name')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={googleCompanyName}
                    onChange={(e) => setGoogleCompanyName(e.target.value)}
                    placeholder={t('مثال: شركة النخبة للسياحة', 'e.g. Elite Travel LLC')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                    {t('الاسم الأول', 'First Name')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={googleFirstName}
                    onChange={(e) => setGoogleFirstName(e.target.value)}
                    placeholder={t('الاسم الأول', 'First name')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                    {t('الاسم الأخير', 'Last Name')}
                  </label>
                  <input
                    type="text"
                    value={googleLastName}
                    onChange={(e) => setGoogleLastName(e.target.value)}
                    placeholder={t('اسم العائلة', 'Last name')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F2438] mb-1.5">
                  {t('رقم الواتساب', 'WhatsApp Number')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    dir="ltr"
                    value={googlePhone}
                    onChange={(e) => setGooglePhone(digitsOnly(e.target.value, 20))}
                    placeholder="01012345678"
                    className="w-full ps-10 pe-3.5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-[#0F2438]">
                    {t('الرقم السري للحساب (6 أرقام إجبارية)', 'Numeric PIN (exact 6 digits)')}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowGooglePin((v) => !v)}
                    className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {showGooglePin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showGooglePin ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}</span>
                  </button>
                </div>
                <SixDigitPinInput
                  value={googlePin}
                  onChange={setGooglePin}
                  showDigits={showGooglePin}
                  onToggleShow={() => setShowGooglePin((v) => !v)}
                  showToggle={false}
                  showLabel={t('إظهار', 'Show')}
                  hideLabel={t('إخفاء', 'Hide')}
                  disabled={isSubmitting}
                  idPrefix="google-pin"
                  testId="google-pin-input"
                  ariaLabel={t('الرقم السري المكون من 6 أرقام', '6-digit numeric PIN')}
                  hasError={Boolean(error && googlePin.length !== 6)}
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {t(
                    'ستستخدم رقم الهاتف والرقم السري من 6 أرقام للدخول السريع عبر تطبيق الأندرويد أيضاً.',
                    'You will use this phone number and 6-digit PIN to sign in quickly on the Android app as well.'
                  )}
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || googlePin.length !== 6}
                className="w-full min-h-[48px] py-3 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <ShieldCheck className="w-4 h-4" />
                <span>{t('حفظ وربط الحساب والدخول فوراً', 'Save, Link & Enter Now')}</span>
              </button>
            </form>
          ) : (
            <div className="p-5 sm:p-6 space-y-5">
              {/* OPTION A: CONTINUE WITH GOOGLE (standard web browsers only) */}
              {!hideGoogleOption && (
                <>
                  <div className="space-y-2.5">
                    {isRedirectingGoogle && (
                      <div
                        data-testid="auth-google-redirect-banner"
                        className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-[#0F2438] flex items-center gap-2"
                      >
                        <Loader2 className="w-4 h-4 animate-spin text-[#0284C7] shrink-0" />
                        <span>
                          {t(
                            'جاري تحويلك لإتمام تسجيل الدخول بحساب Google...',
                            'Redirecting you to complete Google Sign-In...'
                          )}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleGoogleSignInClick()}
                      disabled={isGoogleLoading || isSubmitting}
                      data-testid="auth-google-signin-btn"
                      className="w-full min-h-[48px] px-4 py-3 rounded-2xl border-2 text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 shadow-xs transition active:scale-[0.99] cursor-pointer disabled:opacity-60 bg-white hover:bg-slate-50 border-slate-300 hover:border-[#0F2438] text-[#0F2438]"
                    >
                      {isGoogleLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-[#0284C7]" />
                      ) : (
                        <GoogleGIcon className="w-5 h-5 shrink-0" />
                      )}
                      <span>
                        {t('تسجيل الدخول بحساب Google', 'Continue with Google')}
                      </span>
                    </button>
                    <p className="text-[11px] text-center text-slate-500">
                      {t(
                        'دخول آمن بنقرة واحدة مع ربط بريدك ورقم الواتساب',
                        'One-tap secure sign-in linked with your email & WhatsApp'
                      )}
                    </p>
                  </div>

                  {/* Clean Divider */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-slate-200" />
                    <span className="text-[11px] font-black text-slate-400">
                      {t('أو برقم الهاتف والرقم السري', 'OR WITH PHONE & PIN')}
                    </span>
                    <div className="flex-1 h-px bg-slate-200" />
                  </div>
                </>
              )}

              {/* OPTION B: PHONE + NUMERIC PIN (ZERO OTP) */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setInfoNotice('');
                      setShowForgotHelp(false);
                    }}
                    className={`py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F2438]'
                    }`}
                  >
                    {t('تسجيل الدخول', 'Sign In')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                      setInfoNotice('');
                      setShowForgotHelp(false);
                    }}
                    className={`py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#0F2438] text-[#E5C887] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F2438]'
                    }`}
                  >
                    {t('إنشاء حساب جديد', 'New Account')}
                  </button>
                </div>

                {infoNotice && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-[#0F2438]">
                    {infoNotice}
                  </div>
                )}

                <form onSubmit={handlePhonePinSubmit} className="space-y-3.5">
                  {mode === 'register' && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setAccountType('individual')}
                          className={`py-2 px-3 rounded-xl border text-[11.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            accountType === 'individual'
                              ? 'bg-[#C6A052]/20 text-[#0F2438] border-[#C6A052]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>{t('عميل فردي', 'Individual')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAccountType('b2b_partner')}
                          className={`py-2 px-3 rounded-xl border text-[11.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            accountType === 'b2b_partner'
                              ? 'bg-[#C6A052]/20 text-[#0F2438] border-[#C6A052]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>{t('شركة شريكة B2B', 'B2B Partner')}</span>
                        </button>
                      </div>

                      {accountType === 'b2b_partner' && (
                        <div>
                          <label className="block text-xs font-bold text-[#0F2438] mb-1">
                            {t('اسم الشركة أو المكتب', 'Company Name')} <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder={t('مثال: شركة النخبة للسياحة', 'e.g. Elite Travel LLC')}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#0F2438] mb-1">
                            {t('الاسم الأول', 'First Name')} <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder={t('مثال: أحمد', 'e.g. Ahmed')}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0F2438] mb-1">
                            {t('الاسم الأخير', 'Last Name')}
                          </label>
                          <input
                            type="text"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder={t('مثال: محمد علي', 'e.g. Mohamed Ali')}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-bold text-[#0F2438]">
                        {t('رقم الهاتف / الواتساب', 'Phone / WhatsApp Number')}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10.5px] font-semibold text-slate-500" dir="ltr">
                        01XXXXXXXXX / 201XXXXXXXXX
                      </span>
                    </div>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                      <input
                        ref={phoneInputRef}
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        required
                        dir="ltr"
                        data-testid="auth-phone-input"
                        value={phone}
                        onChange={(e) => setPhone(digitsOnly(e.target.value, 20))}
                        placeholder="01012345678"
                        className="w-full ps-10 pe-3.5 py-3 rounded-xl border border-slate-300 text-sm font-bold text-[#0F2438] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                      />
                    </div>
                  </div>

                  {mode === 'register' && (
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-bold text-[#0F2438]">
                          {t('البريد الإلكتروني (اختياري)', 'Email Address (Optional)')}
                        </label>
                        <span className="text-[10.5px] font-semibold text-slate-500">
                          {t('لربط حساب Google تلقائياً', 'For auto Google linking')}
                        </span>
                      </div>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                        <input
                          type="email"
                          dir="ltr"
                          autoComplete="email"
                          data-testid="auth-email-input"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@gmail.com"
                          className="w-full ps-10 pe-3.5 py-3 rounded-xl border border-slate-300 text-sm font-medium text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-bold text-[#0F2438]">
                        {mode === 'register'
                          ? t('الرقم السري (6 أرقام إجبارية)', '6-Digit Numeric PIN')
                          : t('الرقم السري (6 أرقام)', '6-Digit Numeric PIN')}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPin((v) => !v)}
                        data-testid="auth-pin-toggle-eye"
                        className="text-[11px] font-bold text-[#0284C7] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showPin ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}</span>
                      </button>
                    </div>
                    <SixDigitPinInput
                      value={pin}
                      onChange={setPin}
                      showDigits={showPin}
                      onToggleShow={() => setShowPin((v) => !v)}
                      showToggle={false}
                      showLabel={t('إظهار', 'Show')}
                      hideLabel={t('إخفاء', 'Hide')}
                      disabled={isSubmitting || isGoogleLoading}
                      idPrefix="auth-pin"
                      testId="auth-pin-input"
                      ariaLabel={t('الرقم السري المكون من 6 أرقام', '6-digit numeric PIN')}
                      hasError={Boolean(error && pin.length !== 6)}
                    />
                    <div className="flex items-center justify-between text-[10.5px] font-semibold mt-1.5 px-0.5">
                      <span className={pin.length === 6 ? 'text-emerald-700' : 'text-slate-500'}>
                        {pin.length === 6
                          ? t('تم إدخال 6 أرقام ✓', '6 digits entered ✓')
                          : t(
                              `أدخل 6 أرقام بالضبط (${pin.length}/6)`,
                              `Enter exactly 6 digits (${pin.length}/6)`
                            )}
                      </span>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || isGoogleLoading || pin.length !== 6}
                    data-testid="auth-phone-pin-submit"
                    className="w-full min-h-[48px] py-3 px-4 bg-[#0F2438] hover:bg-[#163B65] disabled:opacity-60 text-[#E5C887] rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <Lock className="w-4 h-4" />
                    <span>
                      {mode === 'register'
                        ? t('إنشاء الحساب وتفعيله فوراً', 'Create & Activate Account Now')
                        : t('تسجيل الدخول فوراً', 'Sign In Instantly')}
                    </span>
                  </button>
                </form>

                {mode === 'login' && (
                  <div className="pt-2 border-t border-slate-100 text-center space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowForgotHelp((v) => !v)}
                      className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      {t('نسيت الرقم السري؟', 'Forgot your PIN?')}
                    </button>

                    {showForgotHelp && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2.5 text-start">
                        <p className="leading-relaxed">
                          {hideGoogleOption
                            ? t(
                                'تواصل مع خدمة العملاء عبر واتساب لإعادة تعيين الرقم السري فوراً:',
                                'Contact support on WhatsApp for instant PIN reset:'
                              )
                            : t(
                                'إذا كان حسابك مرتبطاً بـ Google، يمكنك الدخول مباشرة بزر Google أعلاه ثم تحديث رقمك السري. أو تواصل مع خدمة العملاء لإعادة التعيين فوراً:',
                                'If your account is linked with Google, tap Continue with Google above to sign in immediately. Otherwise, contact support on WhatsApp for instant PIN reset:'
                              )}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            openCustomerServiceWhatsApp(
                              phone
                                ? lang === 'en'
                                  ? `Hello Masarik, please help reset the PIN for my account: ${formatPhoneForDisplay(phone)}`
                                  : `مرحباً مسارك، أرجو المساعدة في إعادة تعيين الرقم السري لحسابي رقم: ${formatPhoneForDisplay(phone)}`
                                : lang === 'en'
                                ? 'Hello Masarik, I need help resetting my account PIN.'
                                : 'مرحباً مسارك، أحتاج المساعدة في إعادة تعيين الرقم السري لحسابي.'
                            )
                          }
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#128C7E] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition"
                        >
                          <WhatsAppIcon className="w-4 h-4 shrink-0" variant="white" />
                          <span>{t('تواصل مع إدارة مسارك واتساب', 'Contact Masarik Support')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3.5 py-2.5 flex items-center gap-2 text-[11px] font-bold text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {t(
                      'لا حاجة لأكواد OTP — حسابك يُفعّل فوراً لرفع الجوازات وإرسال الطلبات مباشرة.',
                      'No OTP needed — your account activates instantly for uploads and visa requests.'
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
