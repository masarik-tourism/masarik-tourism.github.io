import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { AccountType, TravelerProfile } from '../types/travel';
import {
  TRAVELERS_UPDATED_EVENT,
  buildOrderCodeFromPhone,
  formatPhoneForDisplay,
  getAllTravelers,
  hashClientPin,
  normalizeArabicDigits,
  normalizePhone,
  splitPassportName,
  startTravelerSession,
  syncTravelerToCloud,
} from './travelerStore';
import { setSavedClientPhone } from './deviceTrust';
import {
  detectEmbeddedWebView,
  getFriendlyGoogleAuthError,
  getWebViewGuidanceMessage,
  isDisallowedUserAgentError,
  isPopupBlockedOrUnsupportedError,
  isPopupCancelledError,
} from './googleAuthEnvironment';

export interface GoogleAuthUserSnapshot {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

export function normalizeNumericPin(rawPin: string): string {
  return normalizeArabicDigits(rawPin).replace(/\D/g, '').slice(0, 8);
}

export function isValidNumericPin(rawPin: string): boolean {
  const clean = normalizeNumericPin(rawPin);
  return /^\d{4,8}$/.test(clean);
}

function saveProfileToLocalCache(profile: TravelerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllTravelers();
    all[profile.phone] = profile;
    window.localStorage.setItem('masarik_travelers_v1', JSON.stringify(all));
    window.dispatchEvent(new CustomEvent(TRAVELERS_UPDATED_EVENT));
  } catch {
    // Ignore storage quota issues; Firestore remains source of truth
  }
}

export async function forceRefreshActiveTravelerCloud(
  rawPhone: string
): Promise<TravelerProfile | null> {
  const phone = normalizePhone(rawPhone);
  if (!/^[0-9]{8,20}$/.test(phone)) return null;
  try {
    const snap = await getDocFromServer(doc(db, 'clients', phone));
    if (!snap.exists()) return null;
    const data = snap.data() as TravelerProfile;
    const refreshed: TravelerProfile = {
      ...data,
      phone,
      phoneNormalized: phone,
    };
    saveProfileToLocalCache(refreshed);
    return refreshed;
  } catch {
    return null;
  }
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function extractGoogleUser(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): GoogleAuthUserSnapshot {
  return {
    uid: user.uid,
    email: String(user.email || '').trim().toLowerCase(),
    displayName: String(user.displayName || '').trim(),
    photoURL: String(user.photoURL || '').trim(),
  };
}

export interface GoogleRedirectOutcome {
  user?: GoogleAuthUserSnapshot;
  disallowedWebView?: boolean;
  error?: string;
}

export async function signInWithGoogleAuth(): Promise<{
  ok: boolean;
  user?: GoogleAuthUserSnapshot;
  redirected?: boolean;
  usedRedirect?: boolean;
  cancelled?: boolean;
  disallowedWebView?: boolean;
  error?: string;
}> {
  // Never trigger Google OAuth popup/redirect inside embedded WebViews where Google returns disallowed_useragent
  const env = detectEmbeddedWebView();
  if (env.isEmbedded) {
    return {
      ok: false,
      disallowedWebView: true,
      error: getWebViewGuidanceMessage('ar'),
    };
  }

  const provider = buildGoogleProvider();

  try {
    const result = await signInWithPopup(auth, provider);
    const snap = extractGoogleUser(result.user);
    if (!snap.email) {
      return {
        ok: false,
        error: 'تعذر قراءة البريد الإلكتروني من حساب Google. يرجى المحاولة مرة أخرى أو الدخول برقم الهاتف والرقم السري.',
      };
    }
    return { ok: true, user: snap };
  } catch (err) {
    if (isPopupCancelledError(err)) {
      return { ok: false, cancelled: true };
    }

    if (isDisallowedUserAgentError(err)) {
      return {
        ok: false,
        disallowedWebView: true,
        error: getWebViewGuidanceMessage('ar'),
      };
    }

    if (isPopupBlockedOrUnsupportedError(err)) {
      try {
        await signInWithRedirect(auth, provider);
        return { ok: false, redirected: true, usedRedirect: true };
      } catch (redirectErr) {
        if (isDisallowedUserAgentError(redirectErr)) {
          return {
            ok: false,
            disallowedWebView: true,
            error: getWebViewGuidanceMessage('ar'),
          };
        }
        return {
          ok: false,
          error: getFriendlyGoogleAuthError(redirectErr, 'ar'),
        };
      }
    }

    return {
      ok: false,
      error: getFriendlyGoogleAuthError(err, 'ar'),
    };
  }
}

export async function consumeGoogleRedirectOutcome(): Promise<GoogleRedirectOutcome> {
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return {};
    const snap = extractGoogleUser(result.user);
    if (!snap.email) {
      return {
        error: 'تعذر قراءة البريد الإلكتروني من حساب Google. يرجى الدخول برقم الهاتف والرقم السري.',
      };
    }
    return { user: snap };
  } catch (err) {
    if (isPopupCancelledError(err)) return {};
    if (isDisallowedUserAgentError(err)) {
      return {
        disallowedWebView: true,
        error: getWebViewGuidanceMessage('ar'),
      };
    }
    return {
      error: getFriendlyGoogleAuthError(err, 'ar'),
    };
  }
}

export async function consumeGoogleRedirectResult(): Promise<GoogleAuthUserSnapshot | null> {
  const outcome = await consumeGoogleRedirectOutcome();
  return outcome.user || null;
}

export async function findClientByGoogleCloud(
  googleUid: string,
  email?: string
): Promise<TravelerProfile | null> {
  const cleanEmail = String(email || '').trim().toLowerCase();

  // Check local cache first for snappy UX
  const localAll = Object.values(getAllTravelers());
  const localMatch = localAll.find(
    (p) =>
      (googleUid && p.googleUid === googleUid) ||
      (cleanEmail && String(p.email || '').trim().toLowerCase() === cleanEmail)
  );
  if (localMatch) return localMatch;

  try {
    if (googleUid) {
      const uidSnap = await getDocs(
        query(collection(db, 'clients'), where('googleUid', '==', googleUid), limit(1))
      );
      if (!uidSnap.empty) {
        const docSnap = uidSnap.docs[0];
        const data = docSnap.data() as TravelerProfile;
        const phone = normalizePhone(data.phoneNormalized || data.phone || docSnap.id);
        return { ...data, phone, phoneNormalized: phone };
      }
    }

    if (cleanEmail) {
      const emailSnap = await getDocs(
        query(collection(db, 'clients'), where('email', '==', cleanEmail), limit(1))
      );
      if (!emailSnap.empty) {
        const docSnap = emailSnap.docs[0];
        const data = docSnap.data() as TravelerProfile;
        const phone = normalizePhone(data.phoneNormalized || data.phone || docSnap.id);
        return { ...data, phone, phoneNormalized: phone };
      }
    }
  } catch {
    // Allow graceful fallback to onboarding step
  }

  return null;
}

export async function startSessionForGoogleClientCloud(
  profile: TravelerProfile,
  googleUser: GoogleAuthUserSnapshot
): Promise<TravelerProfile> {
  const nowIso = new Date().toISOString();
  const phone = normalizePhone(profile.phoneNormalized || profile.phone);
  const updated: TravelerProfile = {
    ...profile,
    phone,
    phoneNormalized: phone,
    email: googleUser.email || profile.email,
    googleUid: googleUser.uid || profile.googleUid,
    googlePhotoUrl: googleUser.photoURL || profile.googlePhotoUrl,
    avatarUrl: profile.avatarUrl || googleUser.photoURL || '',
    authProvider: profile.pinHash ? 'google_and_phone' : profile.authProvider || 'google',
    verified: true,
    accountStatus: 'verified',
    verifiedAt: profile.verifiedAt || nowIso,
    otpConsumed: true,
    isOnline: true,
    lastSeenAt: nowIso,
    updatedAt: nowIso,
  };

  saveProfileToLocalCache(updated);
  setSavedClientPhone(phone);
  startTravelerSession(phone, 'trusted', {
    persistInLocalStorage: true,
    cloudRegistered: true,
  });
  await syncTravelerToCloud(updated);
  return updated;
}

export async function completeGoogleOnboardingCloud(params: {
  googleUser: GoogleAuthUserSnapshot;
  rawPhone: string;
  pin: string;
  firstName?: string;
  lastName?: string;
  accountType?: AccountType;
  companyName?: string;
}): Promise<{ ok: boolean; profile?: TravelerProfile; error?: string }> {
  const phone = normalizePhone(params.rawPhone);
  const cleanPin = normalizeNumericPin(params.pin);

  if (!/^[0-9]{8,20}$/.test(phone)) {
    return { ok: false, error: 'يرجى إدخال رقم واتساب صحيح.' };
  }
  if (!isValidNumericPin(cleanPin)) {
    return {
      ok: false,
      error: 'يجب أن يتكون الرقم السري (PIN) من 4 إلى 8 أرقام فقط.',
    };
  }

  const nowIso = new Date().toISOString();
  const localAll = getAllTravelers();
  let existing: TravelerProfile | undefined = localAll[phone];

  try {
    const snap = await getDoc(doc(db, 'clients', phone));
    if (snap.exists()) {
      existing = snap.data() as TravelerProfile;
    }
  } catch {
    // Proceed with local data if offline
  }

  // Prevent accidentally hijacking a different Google account already bound to this phone
  if (
    existing?.googleUid &&
    existing.googleUid !== params.googleUser.uid &&
    existing.email &&
    existing.email.toLowerCase() !== params.googleUser.email.toLowerCase()
  ) {
    return {
      ok: false,
      error: 'رقم الواتساب هذا مرتبط بحساب Google آخر بالفعل. يرجى استخدام رقم آخر أو تسجيل الدخول بالحساب المرتبط.',
    };
  }

  const splitGoogle = splitPassportName(params.googleUser.displayName || '');
  const cleanFirst = (params.firstName || '').trim() || existing?.firstName || splitGoogle.firstName || 'عميل';
  const cleanLast = (params.lastName || '').trim() || existing?.lastName || splitGoogle.lastName || '';
  const combinedName = `${cleanFirst} ${cleanLast}`.trim() || params.googleUser.displayName || `مسافر (${formatPhoneForDisplay(phone)})`;
  const accountType: AccountType = params.accountType || existing?.accountType || 'individual';
  const cleanCompany = (params.companyName || '').trim() || existing?.companyName || '';

  const updated: TravelerProfile = {
    ...(existing || {}),
    phone,
    phoneNormalized: phone,
    orderCode: existing?.orderCode || buildOrderCodeFromPhone(phone),
    email: params.googleUser.email,
    googleUid: params.googleUser.uid,
    googlePhotoUrl: params.googleUser.photoURL || existing?.googlePhotoUrl || '',
    authProvider: 'google_and_phone',
    accountType,
    ...(cleanCompany ? { companyName: cleanCompany } : {}),
    firstName: cleanFirst,
    lastName: cleanLast,
    name: accountType === 'b2b_partner' && cleanCompany ? cleanCompany : combinedName,
    contactPersonName: accountType === 'b2b_partner' ? combinedName : existing?.contactPersonName,
    avatarUrl: existing?.avatarUrl || params.googleUser.photoURL || '',
    otp: existing?.otp || '',
    otpConsumed: true,
    verified: true,
    accountStatus: 'verified',
    verifiedAt: existing?.verifiedAt || nowIso,
    pinHash: hashClientPin(phone, cleanPin),
    pinUpdatedAt: nowIso,
    trustedDevices: existing?.trustedDevices || [],
    orderStatus: existing?.orderStatus || 'none',
    hasActiveOrder: existing?.hasActiveOrder ?? false,
    documents: existing?.documents || [],
    notifications: existing?.notifications || [],
    isOnline: true,
    lastSeenAt: nowIso,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  saveProfileToLocalCache(updated);
  setSavedClientPhone(phone);
  startTravelerSession(phone, 'trusted', {
    persistInLocalStorage: true,
    cloudRegistered: true,
  });
  await syncTravelerToCloud(updated);
  return { ok: true, profile: updated };
}

export async function loginOrRegisterPhonePinCloud(params: {
  mode: 'login' | 'register';
  rawPhone: string;
  pin: string;
  firstName?: string;
  lastName?: string;
  accountType?: AccountType;
  companyName?: string;
}): Promise<{
  ok: boolean;
  profile?: TravelerProfile;
  isNewAccount?: boolean;
  needsName?: boolean;
  error?: string;
}> {
  const phone = normalizePhone(params.rawPhone);
  const cleanPin = normalizeNumericPin(params.pin);

  if (!/^[0-9]{8,20}$/.test(phone)) {
    return { ok: false, error: 'يرجى إدخال رقم واتساب صحيح (8 أرقام على الأقل).' };
  }
  if (!isValidNumericPin(cleanPin)) {
    return {
      ok: false,
      error: 'يجب أن يتكون الرقم السري (PIN) من 4 إلى 8 أرقام فقط.',
    };
  }

  const nowIso = new Date().toISOString();
  const localAll = getAllTravelers();
  let existing: TravelerProfile | undefined = localAll[phone];

  try {
    const snap = await getDoc(doc(db, 'clients', phone));
    if (snap.exists()) {
      existing = snap.data() as TravelerProfile;
    }
  } catch {
    // Allow fallback to cached account if temporarily offline
  }

  // Existing Account
  if (existing) {
    if (existing.pinHash) {
      const enteredHash = hashClientPin(phone, cleanPin);
      if (enteredHash !== existing.pinHash) {
        return {
          ok: false,
          error:
            params.mode === 'register'
              ? 'هذا الرقم مسجل بالفعل برقم سري مختلف. يرجى اختيار تبويب تسجيل الدخول وإدخال الرقم السري الصحيح.'
              : 'الرقم السري (PIN) غير صحيح. يرجى المحاولة مرة أخرى.',
        };
      }
    }

    const updated: TravelerProfile = {
      ...existing,
      phone,
      phoneNormalized: phone,
      pinHash: existing.pinHash || hashClientPin(phone, cleanPin),
      pinUpdatedAt: existing.pinHash ? existing.pinUpdatedAt : nowIso,
      authProvider: existing.googleUid
        ? 'google_and_phone'
        : existing.authProvider || 'phone_pin',
      verified: true,
      accountStatus: 'verified',
      verifiedAt: existing.verifiedAt || nowIso,
      otpConsumed: true,
      isOnline: true,
      lastSeenAt: nowIso,
      updatedAt: nowIso,
    };

    saveProfileToLocalCache(updated);
    setSavedClientPhone(phone);
    startTravelerSession(phone, 'trusted', {
      persistInLocalStorage: true,
      cloudRegistered: true,
    });
    await syncTravelerToCloud(updated);
    return { ok: true, profile: updated, isNewAccount: false };
  }

  // New Account
  const cleanFirst = (params.firstName || '').trim();
  const cleanLast = (params.lastName || '').trim();
  const accountType: AccountType = params.accountType || 'individual';
  const cleanCompany = (params.companyName || '').trim();

  if (params.mode === 'login' && !cleanFirst) {
    return {
      ok: false,
      needsName: true,
      error: 'هذا الرقم جديد! يرجى إدخال اسمك لإنشاء الحساب وتفعيله فوراً.',
    };
  }

  if (accountType === 'b2b_partner' && !cleanCompany && !cleanFirst) {
    return { ok: false, error: 'يرجى إدخال اسم الشركة أو اسم المسؤول.' };
  }
  if (accountType !== 'b2b_partner' && !cleanFirst) {
    return { ok: false, error: 'يرجى إدخال الاسم الأول على الأقل.' };
  }

  const combinedName =
    `${cleanFirst} ${cleanLast}`.trim() ||
    cleanCompany ||
    `مسافر (${formatPhoneForDisplay(phone)})`;

  const created: TravelerProfile = {
    phone,
    phoneNormalized: phone,
    orderCode: buildOrderCodeFromPhone(phone),
    accountType,
    ...(cleanCompany ? { companyName: cleanCompany } : {}),
    firstName: cleanFirst || cleanCompany,
    lastName: cleanLast,
    name: accountType === 'b2b_partner' && cleanCompany ? cleanCompany : combinedName,
    contactPersonName: accountType === 'b2b_partner' ? combinedName : undefined,
    authProvider: 'phone_pin',
    otp: '',
    otpConsumed: true,
    verified: true,
    accountStatus: 'verified',
    verifiedAt: nowIso,
    pinHash: hashClientPin(phone, cleanPin),
    pinUpdatedAt: nowIso,
    trustedDevices: [],
    isOnline: true,
    lastSeenAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
    orderStatus: 'none',
    hasActiveOrder: false,
    documents: [],
    notifications: [],
  };

  saveProfileToLocalCache(created);
  setSavedClientPhone(phone);
  startTravelerSession(phone, 'trusted', {
    persistInLocalStorage: true,
    cloudRegistered: true,
  });
  await syncTravelerToCloud(created);
  return { ok: true, profile: created, isNewAccount: true };
}

export async function changeClientPinDirectCloud(params: {
  rawPhone: string;
  currentPin?: string;
  newPin: string;
  skipCurrentPinCheck?: boolean;
}): Promise<{ ok: boolean; profile?: TravelerProfile; error?: string }> {
  const phone = normalizePhone(params.rawPhone);
  const cleanNew = normalizeNumericPin(params.newPin);
  if (!/^[0-9]{8,20}$/.test(phone)) {
    return { ok: false, error: 'رقم الهاتف غير صالح.' };
  }
  if (!isValidNumericPin(cleanNew)) {
    return {
      ok: false,
      error: 'يجب أن يتكون الرقم السري الجديد من 4 إلى 8 أرقام فقط.',
    };
  }

  const all = getAllTravelers();
  let existing: TravelerProfile | undefined = all[phone];
  if (!existing) {
    try {
      const snap = await getDoc(doc(db, 'clients', phone));
      if (snap.exists()) {
        existing = snap.data() as TravelerProfile;
      }
    } catch {
      // Ignore
    }
  }
  if (!existing) {
    return { ok: false, error: 'لم يتم العثور على الحساب.' };
  }

  if (!params.skipCurrentPinCheck && existing.pinHash) {
    const cleanCurr = normalizeNumericPin(params.currentPin || '');
    if (hashClientPin(phone, cleanCurr) !== existing.pinHash) {
      return { ok: false, error: 'الرقم السري الحالي غير صحيح.' };
    }
  }

  const nowIso = new Date().toISOString();
  const updated: TravelerProfile = {
    ...existing,
    pinHash: hashClientPin(phone, cleanNew),
    pinUpdatedAt: nowIso,
    updatedAt: nowIso,
  };
  saveProfileToLocalCache(updated);
  await syncTravelerToCloud(updated);
  return { ok: true, profile: updated };
}
