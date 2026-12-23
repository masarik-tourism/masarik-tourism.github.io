export interface ServiceCategory {
  id: string;
  titleAr: string;
}

export interface TravelService {
  id: string;
  categoryId: string;
  title: string;
  badge?: string;
  speedBadge?: string;
  features: string[];
  requiredDocs?: string[];
}

export interface ClientReview {
  id: string;
  author: string;
  tripType: string;
  year: string;
  comment: string;
  rating?: number;
}

export interface FeatureBadge {
  title: string;
  subtitle: string;
  icon?: string;
}

export interface WhyChooseItem {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export type CanonicalVisaOrderStatus =
  | 'none'
  | 'تم استلام الطلب'
  | 'قيد المراجعة والتنفيذ'
  | 'تم الحجز / الإصدار'
  | 'تم تنفيذ الطلب'
  | 'مكتمل';

export type LegacyVisaOrderStatus =
  | 'تم استلام الأوراق'
  | 'تم حجز موعد تساهيل'
  | 'تحت المراجعة'
  | 'صدرت التأشيرة';

export type VisaOrderStatus = CanonicalVisaOrderStatus | LegacyVisaOrderStatus;

export interface IssuedDocument {
  id: string;
  docTypeLabel: string;
  fileName: string;
  mimeType: string;
  downloadUrl: string;
  viewUrl?: string;
  storagePath?: string;
  fileSizeBytes?: number;
  notes?: string;
  issuedAt: string;
  issuedBy?: string;
}

export interface ClientNotification {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  type: 'deliverable' | 'status';
  docId?: string;
  createdAt: string;
  read: boolean;
}

export type AccountType = 'individual' | 'b2b_partner';

export type ClientPriorityTier = 'vip' | 'new' | 'delayed';

export type DocumentReviewStatus = 'pending_completion' | 'received' | 'completed';

export type DocumentAuditAction =
  | 'uploaded'
  | 'replaced'
  | 'received'
  | 'approved'
  | 'rejected'
  | 'note_updated';

export interface DocumentAuditEntry {
  id: string;
  action: DocumentAuditAction;
  status?: DocumentReviewStatus;
  statusLabelAr: string;
  statusLabelEn: string;
  actorName: string;
  actorRole: 'client' | 'admin' | 'system';
  note?: string;
  timestamp: string;
}

export type OrderAuditAction =
  | 'order_opened'
  | 'stage_updated'
  | 'order_completed'
  | 'deliverable_issued'
  | 'account_verified';

export interface OrderAuditEntry {
  id: string;
  action: OrderAuditAction;
  fromStatus?: VisaOrderStatus;
  toStatus?: VisaOrderStatus;
  actorName: string;
  actorId?: string;
  note?: string;
  timestamp: string;
}

export interface TravelerDocument {
  id: string;
  label: string;
  docType: 'passport' | 'photo' | 'visa' | 'contract' | 'receipt' | 'other';
  fileName: string;
  dataUrl: string;
  viewUrl?: string;
  storagePath?: string;
  sizeBytes?: number;
  uploadedAt: string;
  uploadedBy?: string;
  lastReviewedBy?: string;
  status?: DocumentReviewStatus;
  statusNote?: string;
  statusUpdatedAt?: string;
  auditLog?: DocumentAuditEntry[];
}

export interface AppointmentDetails {
  serviceType: string;
  appointmentDate: string;
  appointmentTime: string;
  location?: string;
  referenceNumber?: string;
  notes?: string;
  reminder24hSentAt?: string;
  autoReminderEnabled?: boolean;
  updatedAt?: string;
}

export type FamilyRelationship =
  | 'spouse'
  | 'child'
  | 'parent'
  | 'sibling'
  | 'other';

export interface FamilyMember {
  id: string;
  relationship: FamilyRelationship;
  firstName: string;
  lastName: string;
  passportFullName?: string;
  passportFullNameEn?: string;
  passportFullNameAr?: string;
  passportNumber: string;
  birthDate?: string;
  passportIssueDate?: string;
  passportExpiryDate?: string;
  nationality?: string;
  passportPhotoUrl: string;
  passportStoragePath?: string;
  passportSizeBytes?: number;
  personalPhotoUrl: string;
  personalPhotoStoragePath?: string;
  personalPhotoSizeBytes?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface TrustedDevice {
  deviceId: string;
  label: string;
  addedAt: string;
  lastUsedAt: string;
}

export interface TravelerSessionMeta {
  sessionId?: string;
  phone: string;
  mode: 'trusted' | 'temporary';
  deviceId: string;
  startedAt: number;
  lastActivityAt?: number;
  expiresAt: number | null;
  persistInLocalStorage?: boolean;
  cloudRegistered?: boolean;
}

export type AccountVerificationStatus = 'pending_verification' | 'verified';

export type PendingLoginRequestStatus =
  | 'pending'
  | 'approved'
  | 'approved_trusted'
  | 'approved_temporary'
  | 'rejected'
  | 'blocked'
  | 'expired';

export interface PendingLoginRequest {
  requestId: string;
  deviceId: string;
  deviceLabel: string;
  status: PendingLoginRequestStatus;
  approvalMode?: 'trusted' | 'temporary';
  temporaryDurationHours?: 1 | 24;
  createdAt: string;
  expiresAt: string;
  respondedAt?: string;
}

export interface PendingDeviceRequest {
  requestId: string;
  phoneId?: string;
  deviceId: string;
  deviceName: string;
  status: 'pending' | 'approved_trusted' | 'approved_temporary' | 'rejected' | 'blocked' | 'expired';
  approvalMode?: 'trusted' | 'temporary';
  temporaryDurationHours?: 1 | 24;
  createdAt: string;
  expiresAt: string;
  respondedAt?: string;
}

export type ActiveSessionMode = 'trusted' | 'temporary';

export interface ActiveSessionRecord {
  sessionId: string;
  deviceId: string;
  deviceName: string;
  mode: ActiveSessionMode;
  loggedInAt: string;
  lastActiveAt: string;
  expiresAt: string | null;
  authMethod?: 'pin' | 'otp' | 'approval' | 'google';
}

export type DriveEndpointScope = 'all' | 'client_docs' | 'admin_deliverables';

export interface DriveStorageEndpoint {
  id: string;
  label: string;
  url: string;
  scope: DriveEndpointScope;
  enabled: boolean;
}

export interface TravelerProfile {
  phone: string;
  phoneNormalized?: string;
  email?: string;
  googleUid?: string;
  googlePhotoUrl?: string;
  authProvider?: 'phone_pin' | 'google' | 'google_and_phone';
  orderCode?: string;
  accountType?: AccountType;
  clientTier?: ClientPriorityTier;
  companyName?: string;
  contactPersonName?: string;
  firstName?: string;
  lastName?: string;
  name: string;
  avatarUrl?: string;
  avatarStoragePath?: string;
  avatarSizeBytes?: number;
  otp: string;
  otpGeneratedAt?: string;
  otpExpiresAt?: string;
  otpConsumed?: boolean;
  activatedByAdmin?: boolean;
  adminBypassOtpAt?: string;
  pinHash?: string;
  pinUpdatedAt?: string;
  trustedDevices?: TrustedDevice[];
  pendingLoginRequests?: PendingLoginRequest[];
  pendingDevices?: PendingDeviceRequest[];
  activeSessions?: ActiveSessionRecord[];
  blockedDevices?: string[];
  verified: boolean;
  accountStatus?: AccountVerificationStatus;
  verifiedAt?: string;
  isOnline?: boolean;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt?: string;
  orderStatus: VisaOrderStatus;
  hasActiveOrder?: boolean;
  completedBy?: string;
  completedAt?: string;
  orderAuditLog?: OrderAuditEntry[];
  adminNotes?: string;
  adminPrivateNotes?: string;
  preferredVisaType?: string;
  passportNumber?: string;
  passportFullName?: string;
  passportFullNameEn?: string;
  passportFullNameAr?: string;
  birthDate?: string;
  passportIssueDate?: string;
  passportExpiryDate?: string;
  nationality?: string;
  city?: string;
  visaDocumentNumber?: string;
  saudiSponsorId?: string;
  sponsorName?: string;
  sponsorPhone?: string;
  visaApplicationValidUntil?: string;
  applicantNameAr?: string;
  applicantNameEn?: string;
  documentPassportNumber?: string;
  portOfEntry?: string;
  visitorsList?: SaudiVisaVisitor[];
  documents: TravelerDocument[];
  familyMembers?: FamilyMember[];
  issuedDocuments?: IssuedDocument[];
  notifications?: ClientNotification[];
  appointmentDetails?: AppointmentDetails;
  b2cVisa?: B2cVisaRecord;
  fcmToken?: string;
  fcmTokens?: string[];
  fcmUpdatedAt?: string;
  pushNotificationsEnabled?: boolean;
}

export type B2cVisaType = 'umrah_b2c' | 'free_b2c';
export type B2cVisaStatus = 'active' | 'exited';

export interface B2cVisaRecord {
  visaType: B2cVisaType;
  entryDate: string;
  stayDays: number;
  expectedExitDate: string;
  status: B2cVisaStatus;
  exitedAt?: string;
  notes?: string;
  updatedAt?: string;
}

export interface SaudiVisaVisitor {
  name: string;
  passportNumber: string;
  portOfEntry?: string;
  relationship?: string;
  visaType?: string;
  nationality?: string;
}

export interface DailyAnalyticsRecord {
  date: string;
  total: number;
  app: number;
  web: number;
  updatedAt?: string;
}

export interface AnalyticsSummaryTotals {
  id: string;
  total: number;
  app: number;
  web: number;
  updatedAt?: string;
}

export type ChatSenderRole = 'admin' | 'client';

export interface ChatAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  downloadUrl: string;
  viewUrl?: string;
  storagePath?: string;
  sizeBytes?: number;
}

export interface ChatMessage {
  id: string;
  phoneId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  attachments: ChatAttachment[];
  messageType: 'text' | 'files' | 'status_notice' | 'quick_reply';
  readByAdmin: boolean;
  readByClient: boolean;
  createdAt: string;
}

export type QuickReplyCategory =
  | 'general'
  | 'documents'
  | 'visas'
  | 'appointments'
  | 'payment'
  | 'order_stages';

export interface ChatQuickReplyTemplate {
  id: string;
  title: string;
  text: string;
  category: QuickReplyCategory;
  orderStatusTrigger?: VisaOrderStatus | 'all_stages';
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface ChatThreadSummary {
  phoneId: string;
  accountType?: AccountType;
  clientName?: string;
  companyName?: string;
  lastMessageText: string;
  lastMessageAt: string;
  lastSenderRole: ChatSenderRole;
  unreadAdminCount: number;
  unreadClientCount: number;
  updatedAt: string;
  adminClearedAt?: string;
}

export interface PublicOrderStatusSummary {
  phoneId: string;
  orderCode: string;
  orderStatus: VisaOrderStatus;
  hasIssuedDocuments: boolean;
  updatedAt: string;
}

export type DocumentClarityStatus = 'clear' | 'blurry' | 'cropped' | 'unclear';
export type DetectedDocumentKind = 'passport' | 'saudi_visa' | 'other';

export interface PassportAiCheckResult {
  detectedDocumentKind?: DetectedDocumentKind;
  documentType: string;
  fullName: string;
  passportFullNameEn?: string;
  passportFullNameAr?: string;
  passportNumber: string;
  nationality: string;
  birthDate: string;
  issueDate?: string;
  expiryDate: string;
  visaDocumentNumber?: string;
  saudiSponsorId?: string;
  sponsorName?: string;
  sponsorPhone?: string;
  visaApplicationValidUntil?: string;
  applicantNameAr?: string;
  applicantNameEn?: string;
  documentPassportNumber?: string;
  portOfEntry?: string;
  visitorsList?: SaudiVisaVisitor[];
  hasSixMonthsValidity: boolean;
  remainingDays: number;
  validityStatus: 'valid_6m' | 'warning_under_6m' | 'expired' | 'unclear';
  summaryAr: string;
  missingRequirements: string[];
  confidenceNote: string;
  isReadable?: boolean;
  clarityStatus?: DocumentClarityStatus;
  clarityIssueAr?: string;
  clarityIssueEn?: string;
}

export interface DocumentClarityCheckResult {
  isClear: boolean;
  clarityStatus: DocumentClarityStatus;
  issueAr: string;
  issueEn: string;
}

export type AdminPermission =
  | 'manage_clients'
  | 'activate_otp'
  | 'edit_content'
  | 'delete_records';

export interface SubAdminAccount {
  id: string;
  name: string;
  pin: string;
  permissions: AdminPermission[];
  fcmToken?: string;
  fcmTokens?: string[];
  fcmUpdatedAt?: string;
  pushNotificationsEnabled?: boolean;
  createdAt: string;
}

export interface AdminSession {
  role: 'super_admin' | 'sub_admin';
  adminId: string;
  name: string;
  phone?: string;
  email?: string;
  permissions: AdminPermission[];
  loggedInAt: string;
  mode: 'dashboard' | 'live_editor' | 'personal';
}

export type PromoOfferTheme = 'gold' | 'navy' | 'emerald' | 'sky';

export interface PromoOfferItem {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  badgeAr?: string;
  badgeEn?: string;
  priceTextAr?: string;
  priceTextEn?: string;
  accentTheme: PromoOfferTheme;
  active: boolean;
  sortOrder: number;
  ctaServiceTitleAr?: string;
  ctaServiceTitleEn?: string;
  updatedAt?: string;
}

export interface FeatureVisibilitySettings {
  showAnnouncementsBanner: boolean;
  showOffersSection: boolean;
  showStepsSection: boolean;
  showQuickLookup: boolean;
  showServicesSection: boolean;
  showInteractiveGuide: boolean;
  showTravelerTools: boolean;
  showWhyChooseUs: boolean;
  showFaqSection: boolean;
  showReviewsSection: boolean;
  showB2cFeatures: boolean;
  showLiveChatWidget: boolean;
}

export interface HomeServiceOverride {
  titleAr?: string;
  titleEn?: string;
  badgeAr?: string;
  badgeEn?: string;
  priceAr?: string;
  priceEn?: string;
  hidden?: boolean;
}

export type PersonalBackdropTheme =
  | 'royal_navy'
  | 'emerald_oasis'
  | 'sunset_gold'
  | 'slate_minimal';

export interface CmsCustomItem {
  id: string;
  gridId: string;
  categoryId?: string;
  titleAr: string;
  titleEn: string;
  badgeAr?: string;
  badgeEn?: string;
  priceOfferAr?: string;
  priceOfferEn?: string;
  featuresAr: string[];
  featuresEn: string[];
  createdAt: string;
}

