import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AdminPermission, AdminSession, SubAdminAccount } from '../types/travel';
import { OperationType, db, handleFirestoreError, sha256Hex } from '../firebase';
import {
  getAdminPin,
  getMasterAdminPinHash,
  normalizeArabicDigits,
  setSyncedMasterPinHash,
  verifyAdminPin,
} from './travelerStore';
import {
  DEFAULT_PERSONAL_MANAGER_EMAIL,
  SUPER_ADMIN_DISPLAY_NAME,
  SUPER_ADMIN_PRIMARY_PHONE,
  getSiteConfig,
} from './siteConfigStore';

const SUB_ADMINS_STORAGE_KEY = 'masarik_sub_admins_v1';
const ADMIN_SESSION_STORAGE_KEY = 'masarik_admin_session_v1';

export const ADMIN_AUTH_UPDATED_EVENT = 'masarik-admin-auth-updated';
export const ADMIN_FCM_SETTINGS_UPDATED_EVENT = 'masarik-admin-fcm-settings-updated';

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'manage_clients',
  'activate_otp',
  'edit_content',
  'delete_records',
];

export const PERMISSION_LABELS: Record<
  AdminPermission,
  { ar: string; en: string; descAr: string; descEn: string }
> = {
  manage_clients: {
    ar: 'إدارة ملفات العملاء',
    en: 'Manage Clients',
    descAr: 'عرض بيانات العملاء وصور الجوازات وتحديث مراحل الطلب',
    descEn: 'View client folders, passport scans, & update order stages',
  },
  activate_otp: {
    ar: 'تفعيل الحسابات و OTP',
    en: 'Activate OTP & Links',
    descAr: 'توليد وإرسال أكواد التفعيل OTP وروابط واتساب للعملاء',
    descEn: 'Generate & send WhatsApp OTP codes & Magic Activation links',
  },
  edit_content: {
    ar: 'تعديل محتوى الموقع',
    en: 'Edit Site Content',
    descAr: 'التعديل المباشر لنصوص الموقع، الخدمات، الإعلانات وإضافة بنود جديدة',
    descEn: 'Inline edit site texts, services, announcement banners, & add items',
  },
  delete_records: {
    ar: 'صلاحية الحذف',
    en: 'Delete Records',
    descAr: 'حذف ملفات العملاء أو حذف بطاقات وأقسام من الموقع',
    descEn: 'Delete client records or remove site cards and blocks',
  },
};

function emitAdminAuthEvent(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_AUTH_UPDATED_EVENT));
  }
}

export function getSubAdmins(): SubAdminAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SUB_ADMINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SubAdminAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSubAdminsLocalOnly(list: SubAdminAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SUB_ADMINS_STORAGE_KEY, JSON.stringify(list));
    emitAdminAuthEvent();
  } catch {
    // Ignore storage quota errors
  }
}

async function syncSubAdminToCloud(sub: SubAdminAccount): Promise<void> {
  const path = `admins/${sub.id}`;
  const cleanPin = normalizeArabicDigits(sub.pin).trim();
  const payload = {
    id: sub.id.slice(0, 64),
    role: 'sub_admin',
    name: String(sub.name || 'Sub-Admin').slice(0, 120),
    pinHash: sha256Hex(cleanPin),
    pin: cleanPin.slice(0, 32),
    permissions: sub.permissions.slice(0, 10),
    createdAt: String(sub.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'admins', sub.id), payload, { merge: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('Sub-admin cloud sync deferred:', msg);
  }
}

export function getAdminFirestoreDocId(adminId?: string | null): string {
  if (!adminId || adminId === 'super_admin') return 'master';
  return adminId.slice(0, 64);
}

function normalizeAdminTokens(existing: unknown, primaryToken?: string, max = 20): string[] {
  const prev = Array.isArray(existing)
    ? existing.map((t) => String(t || '').trim()).filter((t) => t.length >= 10 && t.length <= 512)
    : [];
  const cleanPrimary = String(primaryToken || '').trim().slice(0, 512);
  if (cleanPrimary.length >= 10) {
    return [cleanPrimary, ...prev.filter((t) => t !== cleanPrimary)].slice(0, max);
  }
  return Array.from(new Set(prev)).slice(0, max);
}

export async function saveTokenToNotificationSettingsCloud(token: string): Promise<string[]> {
  const path = 'settings/notifications';
  const cleanToken = String(token || '').trim().slice(0, 512);
  const nowIso = new Date().toISOString();

  try {
    const ref = doc(db, 'settings', 'notifications');
    let prevTokens: unknown = [];
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        prevTokens = (snap.data() as { adminFcmTokens?: unknown }).adminFcmTokens;
      }
    } catch {
      // Proceed with empty list if initial read fails
    }

    const nextTokens = normalizeAdminTokens(prevTokens, cleanToken, 20);
    await setDoc(ref, {
      adminFcmTokens: nextTokens,
      updatedAt: nowIso,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(ADMIN_FCM_SETTINGS_UPDATED_EVENT, { detail: { adminFcmTokens: nextTokens, updatedAt: nowIso } })
      );
    }
    return nextTokens;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('Notification settings adminFcmTokens write skipped:', msg);
    return [];
  }
}

export async function getNotificationSettingsTokensCloud(): Promise<{
  adminFcmTokens: string[];
  updatedAt?: string;
}> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'notifications'));
    if (!snap.exists()) return { adminFcmTokens: [] };
    const data = snap.data() as { adminFcmTokens?: unknown; updatedAt?: string };
    return {
      adminFcmTokens: normalizeAdminTokens(data.adminFcmTokens, undefined, 20),
      updatedAt: data.updatedAt,
    };
  } catch {
    return { adminFcmTokens: [] };
  }
}

export function subscribeNotificationSettingsTokens(
  onUpdate: (data: { adminFcmTokens: string[]; updatedAt?: string }) => void
): () => void {
  const ref = doc(db, 'settings', 'notifications');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ adminFcmTokens: [] });
        return;
      }
      const data = snap.data() as { adminFcmTokens?: unknown; updatedAt?: string };
      onUpdate({
        adminFcmTokens: normalizeAdminTokens(data.adminFcmTokens, undefined, 20),
        updatedAt: data.updatedAt,
      });
    },
    () => {
      onUpdate({ adminFcmTokens: [] });
    }
  );
}

export async function saveAdminFcmTokenCloud(
  adminId: string | undefined,
  token: string,
  enabled = true
): Promise<boolean> {
  const docId = getAdminFirestoreDocId(adminId);
  const path = `admins/${docId}`;
  const cleanToken = String(token || '').trim().slice(0, 512);
  const nowIso = new Date().toISOString();
  let savedSettings = false;
  let savedAdminDoc = false;

  if (enabled && cleanToken.length >= 10) {
    const updatedTokens = await saveTokenToNotificationSettingsCloud(cleanToken);
    savedSettings = updatedTokens.length > 0;
  }

  try {
    const ref = doc(db, 'admins', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data() as { fcmTokens?: unknown };
      const nextTokens = normalizeAdminTokens(existingData.fcmTokens, cleanToken, 10);

      await updateDoc(ref, {
        ...(cleanToken ? { fcmToken: cleanToken } : {}),
        fcmTokens: nextTokens,
        fcmUpdatedAt: nowIso,
        pushNotificationsEnabled: Boolean(enabled),
        updatedAt: nowIso,
      });
      savedAdminDoc = true;
    } else if (docId === 'master') {
      const defaultPin = getAdminPin();
      const cfg = getSiteConfig();
      const linkedEmail = cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
      const linkedPhone = cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
      await setDoc(ref, {
        id: 'master',
        role: 'super_admin',
        name: SUPER_ADMIN_DISPLAY_NAME,
        phone: linkedPhone,
        email: linkedEmail,
        pinHash: sha256Hex(defaultPin),
        permissions: [...ALL_ADMIN_PERMISSIONS],
        ...(cleanToken ? { fcmToken: cleanToken, fcmTokens: [cleanToken] } : { fcmTokens: [] }),
        fcmUpdatedAt: nowIso,
        pushNotificationsEnabled: Boolean(enabled),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      savedAdminDoc = true;
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('Admin FCM token save skipped:', msg);
  }

  return savedSettings || savedAdminDoc;
}

export async function getAdminFcmStatusCloud(
  adminId?: string
): Promise<{ enabled: boolean; fcmToken?: string }> {
  const docId = getAdminFirestoreDocId(adminId);
  try {
    const snap = await getDoc(doc(db, 'admins', docId));
    if (snap.exists()) {
      const data = snap.data() as {
        fcmToken?: string;
        fcmTokens?: string[];
        pushNotificationsEnabled?: boolean;
      };
      const firstToken =
        data.fcmToken ||
        (Array.isArray(data.fcmTokens) && data.fcmTokens.length > 0 ? data.fcmTokens[0] : undefined);
      if (firstToken || data.pushNotificationsEnabled) {
        return {
          enabled: Boolean(data.pushNotificationsEnabled),
          fcmToken: firstToken,
        };
      }
    }
    const globalSettings = await getNotificationSettingsTokensCloud();
    if (globalSettings.adminFcmTokens.length > 0) {
      return { enabled: true, fcmToken: globalSettings.adminFcmTokens[0] };
    }
    return { enabled: false };
  } catch {
    return { enabled: false };
  }
}

export async function getAllAdminFcmTokensCloud(): Promise<string[]> {
  const tokens = new Set<string>();
  try {
    const settingsData = await getNotificationSettingsTokensCloud();
    settingsData.adminFcmTokens.forEach((tk) => tokens.add(tk));
  } catch {
    // Continue to admins query fallback
  }

  try {
    const q = query(
      collection(db, 'admins'),
      where('role', 'in', ['super_admin', 'sub_admin'])
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        fcmToken?: string;
        fcmTokens?: string[];
        pushNotificationsEnabled?: boolean;
      };
      if (data.pushNotificationsEnabled === false) return;
      if (data.fcmToken && typeof data.fcmToken === 'string' && data.fcmToken.trim().length >= 10) {
        tokens.add(data.fcmToken.trim());
      }
      if (Array.isArray(data.fcmTokens)) {
        data.fcmTokens.forEach((tk) => {
          if (typeof tk === 'string' && tk.trim().length >= 10) tokens.add(tk.trim());
        });
      }
    });
  } catch {
    // Non-blocking fallback
  }
  return Array.from(tokens).slice(0, 20);
}

let masterSeedAttempted = false;

export function subscribeAdminsCloud(): () => void {
  const path = 'admins';
  const adminsQuery = query(
    collection(db, 'admins'),
    where('role', 'in', ['super_admin', 'sub_admin'])
  );
  return onSnapshot(
    adminsQuery,
    (snapshot) => {
      let hasMaster = false;
      const cloudSubs: SubAdminAccount[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as {
          id?: string;
          role?: string;
          name?: string;
          phone?: string;
          email?: string;
          pinHash?: string;
          pin?: string;
          permissions?: AdminPermission[];
          createdAt?: string;
        };

        if (docSnap.id === 'master' || data.role === 'super_admin') {
          hasMaster = true;
          if (data.pinHash && /^[a-f0-9]{64}$/.test(data.pinHash)) {
            setSyncedMasterPinHash(data.pinHash);
          }
          const cfg = getSiteConfig();
          const expectedEmail = cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
          const expectedPhone = cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
          if (
            data.name !== SUPER_ADMIN_DISPLAY_NAME ||
            data.phone !== expectedPhone ||
            data.email !== expectedEmail
          ) {
            void setDoc(
              doc(db, 'admins', docSnap.id),
              {
                name: SUPER_ADMIN_DISPLAY_NAME,
                phone: expectedPhone,
                email: expectedEmail,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
          }
        } else if (data.role === 'sub_admin') {
          cloudSubs.push({
            id: data.id || docSnap.id,
            name: data.name || 'مدير مساعد',
            pin: data.pin || '',
            permissions: Array.isArray(data.permissions) ? data.permissions : [],
            createdAt: data.createdAt || new Date().toISOString(),
          });
        }
      });

      if (!hasMaster && !masterSeedAttempted) {
        masterSeedAttempted = true;
        const defaultPin = getAdminPin();
        const cfg = getSiteConfig();
        const linkedEmail = cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
        const linkedPhone = cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
        void setDoc(doc(db, 'admins', 'master'), {
          id: 'master',
          role: 'super_admin',
          name: SUPER_ADMIN_DISPLAY_NAME,
          phone: linkedPhone,
          email: linkedEmail,
          pinHash: sha256Hex(defaultPin),
          permissions: [...ALL_ADMIN_PERMISSIONS],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }).catch(() => {
          // Ignore initial seed error when offline
        });
      }

      cloudSubs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      saveSubAdminsLocalOnly(cloudSubs);

      // Keep active sub-admin session permissions synced in real time
      const active = getActiveAdminSession();
      if (active && active.role === 'sub_admin') {
        const updatedMatch = cloudSubs.find((sa) => sa.id === active.adminId);
        if (!updatedMatch) {
          saveActiveAdminSession(null);
        } else {
          const samePerms =
            updatedMatch.permissions.length === active.permissions.length &&
            updatedMatch.permissions.every((p, idx) => p === active.permissions[idx]);
          if (!samePerms || updatedMatch.name !== active.name) {
            saveActiveAdminSession({
              ...active,
              name: updatedMatch.name,
              permissions: [...updatedMatch.permissions],
            });
          }
        }
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
      console.warn('Admins cloud listener warning:', msg);
    }
  );
}

export function createSubAdmin(
  name: string,
  pin: string,
  permissions: AdminPermission[],
  lang: 'ar' | 'en' = 'ar'
): { ok: boolean; error?: string; subAdmin?: SubAdminAccount } {
  const cleanName = name.trim();
  const cleanPin = normalizeArabicDigits(pin).trim();

  if (!cleanName) {
    return {
      ok: false,
      error: lang === 'en' ? 'Please enter the sub-admin name.' : 'يرجى إدخال اسم المدير المساعد.',
    };
  }
  if (cleanPin.length < 4) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'PIN must be at least 4 characters or digits.'
          : 'يجب أن يتكون الرمز السري من 4 أرقام أو أحرف على الأقل.',
    };
  }
  if (sha256Hex(cleanPin) === getMasterAdminPinHash()) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'This PIN matches the General Manager PIN. Please choose a different PIN.'
          : 'هذا الرمز مطابق لرمز المدير العام. يرجى اختيار رمز سري مختلف للمدير المساعد.',
    };
  }

  const existing = getSubAdmins();
  if (existing.some((sa) => normalizeArabicDigits(sa.pin).trim() === cleanPin)) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Another sub-admin already uses this PIN. Choose a unique PIN.'
          : 'يوجد مدير مساعد آخر يستخدم نفس الرمز السري. يرجى اختيار رمز فريد.',
    };
  }

  const created: SubAdminAccount = {
    id: `sa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    pin: cleanPin,
    permissions: Array.from(new Set(permissions)),
    createdAt: new Date().toISOString(),
  };

  saveSubAdminsLocalOnly([created, ...existing]);
  void syncSubAdminToCloud(created);
  return { ok: true, subAdmin: created };
}

export function updateSubAdminPermissions(
  id: string,
  permissions: AdminPermission[]
): SubAdminAccount[] {
  const updated = getSubAdmins().map((sa) =>
    sa.id === id ? { ...sa, permissions: Array.from(new Set(permissions)) } : sa
  );
  saveSubAdminsLocalOnly(updated);

  const target = updated.find((sa) => sa.id === id);
  if (target) {
    void syncSubAdminToCloud(target);
  }

  // Sync active session if that sub-admin is currently logged in
  const active = getActiveAdminSession();
  if (active && active.adminId === id) {
    saveActiveAdminSession({
      ...active,
      permissions: Array.from(new Set(permissions)),
    });
  }
  return updated;
}

export function deleteSubAdmin(id: string): void {
  const next = getSubAdmins().filter((sa) => sa.id !== id);
  saveSubAdminsLocalOnly(next);

  const path = `admins/${id}`;
  void deleteDoc(doc(db, 'admins', id)).catch((error) => {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    console.warn('Sub-admin cloud delete deferred:', msg);
  });
}

export function getActiveAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    if (!parsed || !parsed.role) return null;
    if (parsed.role === 'super_admin') {
      const cfg = getSiteConfig();
      return {
        ...parsed,
        name: SUPER_ADMIN_DISPLAY_NAME,
        phone: cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE,
        email: parsed.email || cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL,
      };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveAdminSession(session: AdminSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (session) {
      window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    }
    emitAdminAuthEvent();
  } catch {
    // Ignore storage errors
  }
}

export function authenticateAdminPin(
  rawPin: string,
  lang: 'ar' | 'en' = 'ar'
): { ok: boolean; error?: string; session?: AdminSession } {
  const cleanPin = normalizeArabicDigits(rawPin).trim();
  if (!cleanPin) {
    return {
      ok: false,
      error: lang === 'en' ? 'Please enter your Admin PIN.' : 'يرجى إدخال الرمز السري للإدارة.',
    };
  }

  // 1. Check General Manager PIN (against cloud-synced hash)
  if (verifyAdminPin(cleanPin)) {
    const cfg = getSiteConfig();
    const linkedEmail = cfg.personalManagerEmail || DEFAULT_PERSONAL_MANAGER_EMAIL;
    const linkedPhone = cfg.personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE;
    const session: AdminSession = {
      role: 'super_admin',
      adminId: 'super_admin',
      name: SUPER_ADMIN_DISPLAY_NAME,
      phone: linkedPhone,
      email: linkedEmail,
      permissions: [...ALL_ADMIN_PERMISSIONS],
      loggedInAt: new Date().toISOString(),
      mode: 'dashboard',
    };
    saveActiveAdminSession(session);
    return { ok: true, session };
  }

  // 2. Check Sub-Admin PINs (synced from Firestore)
  const subAdmins = getSubAdmins();
  const matchedSub = subAdmins.find((sa) => normalizeArabicDigits(sa.pin).trim() === cleanPin);
  if (matchedSub) {
    const defaultMode: AdminSession['mode'] =
      !matchedSub.permissions.includes('manage_clients') &&
      !matchedSub.permissions.includes('activate_otp') &&
      matchedSub.permissions.includes('edit_content')
        ? 'live_editor'
        : 'dashboard';

    const session: AdminSession = {
      role: 'sub_admin',
      adminId: matchedSub.id,
      name: matchedSub.name,
      permissions: [...matchedSub.permissions],
      loggedInAt: new Date().toISOString(),
      mode: defaultMode,
    };
    saveActiveAdminSession(session);
    return { ok: true, session };
  }

  return {
    ok: false,
    error: lang === 'en' ? 'Incorrect Admin PIN.' : 'الرمز السري غير صحيح.',
  };
}

export async function syncSuperAdminEmailCloud(email: string, phone?: string): Promise<void> {
  const cleanEmail = String(email || DEFAULT_PERSONAL_MANAGER_EMAIL).trim().slice(0, 160);
  const cleanPhone = String(phone || getSiteConfig().personalManagerPhone || SUPER_ADMIN_PRIMARY_PHONE)
    .trim()
    .slice(0, 40);
  try {
    await setDoc(
      doc(db, 'admins', 'master'),
      {
        id: 'master',
        role: 'super_admin',
        name: SUPER_ADMIN_DISPLAY_NAME,
        phone: cleanPhone,
        email: cleanEmail,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    const active = getActiveAdminSession();
    if (active && active.role === 'super_admin') {
      saveActiveAdminSession({
        ...active,
        name: SUPER_ADMIN_DISPLAY_NAME,
        phone: cleanPhone,
        email: cleanEmail,
      });
    }
  } catch (error) {
    console.warn('Could not sync master admin personal email:', error);
  }
}

export function updateSubAdminAccountDetails(
  id: string,
  updates: { name?: string; pin?: string; permissions?: AdminPermission[] }
): { ok: boolean; list: SubAdminAccount[]; error?: string } {
  const existing = getSubAdmins();
  const target = existing.find((sa) => sa.id === id);
  if (!target) {
    return { ok: false, list: existing, error: 'Sub-admin not found.' };
  }

  const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
  const nextPin =
    updates.pin !== undefined ? normalizeArabicDigits(updates.pin).trim() : target.pin;
  const nextPerms =
    updates.permissions !== undefined ? Array.from(new Set(updates.permissions)) : target.permissions;

  if (!nextName) {
    return { ok: false, list: existing, error: 'يرجى إدخال الاسم.' };
  }
  if (nextPin.length < 4) {
    return { ok: false, list: existing, error: 'الرمز السري يجب أن يكون 4 أرقام على الأقل.' };
  }
  if (sha256Hex(nextPin) === getMasterAdminPinHash()) {
    return { ok: false, list: existing, error: 'الرمز السري مطابق للمدير العام.' };
  }
  if (existing.some((sa) => sa.id !== id && normalizeArabicDigits(sa.pin).trim() === nextPin)) {
    return { ok: false, list: existing, error: 'يوجد مشرف آخر بنفس الرمز السري.' };
  }

  const nextList = existing.map((sa) =>
    sa.id === id ? { ...sa, name: nextName, pin: nextPin, permissions: nextPerms } : sa
  );
  saveSubAdminsLocalOnly(nextList);
  const updatedSub = nextList.find((sa) => sa.id === id);
  if (updatedSub) {
    void syncSubAdminToCloud(updatedSub);
  }
  return { ok: true, list: nextList };
}

export function updateAdminSessionMode(mode: AdminSession['mode']): void {
  const current = getActiveAdminSession();
  if (!current) return;
  saveActiveAdminSession({ ...current, mode });
}

export function logoutAdminSession(): void {
  saveActiveAdminSession(null);
}
