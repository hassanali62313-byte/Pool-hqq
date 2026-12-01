export type UserRole = 'parent' | 'guardian' | 'superadmin';
export type PortalPosition = 'standard' | 'hr' | 'finance' | 'customer_support';
export type UserTabKey = 'dashboard' | 'map' | 'zones' | 'alerts' | 'reports' | 'settings' | 'coppa';
export type DeviceType = 'watch' | 'bracelet' | 'pony_clip';
export type KidStatus = 'safe' | 'moving' | 'outside_zone' | 'sos' | 'low_battery';
export type AlertCategory = 'sos' | 'zone' | 'battery' | 'system';

export interface NotificationSettings {
  sos: boolean;
  zone: boolean;
  lowBattery: boolean;
  dailySummary: boolean;
  fallDetection: boolean;
}

export interface ParentProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  relationship: string;
  role: UserRole;
  portalPosition?: PortalPosition;
  portalOnlyAccess?: boolean;
  isBot?: boolean;
  botScenario?: string;
  suspended?: boolean;
  userUsesOnly?: boolean;
  allowedTabs?: UserTabKey[];
  isOnline?: boolean;
  lastActiveAt?: string;
  activeConnections?: number;
  twoFactorEnabled: boolean;
  pinConfigured: boolean;
  plan: 'free' | 'plus';
  paymentMethod?: 'jazzcash' | 'easypaisa' | 'card' | null;
  retentionDays: 7 | 30 | 90;
  locationVisibility: 'parent_only' | 'parent_and_guardians';
  notifications: NotificationSettings;
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  isPrimary: boolean;
}

export interface RoutePoint {
  lat: number;
  lng: number;
  timestamp: string;
  speedKmh: number;
  placeName?: string;
}

export interface TimelineEvent {
  id: string;
  timeLabel: string;
  title: string;
  placeName: string;
  type: 'departed' | 'arrived' | 'zone_alert' | 'sos' | 'pickup';
}

export interface PickupAssignment {
  personName: string;
  phone: string;
  relationship: string;
  codeWord: string;
  photoUrl?: string;
  schoolNotifiedAt?: string;
}

export interface Kid {
  id: string;
  name: string;
  age: number;
  gender: 'Girl' | 'Boy';
  photoUrl: string;
  school: string;
  className: string;
  bloodGroup: string;
  allergies: string;
  pickupPersons: string[];
  deviceId: string;
  chipId: string;
  deviceType: DeviceType;
  pinColor?: string;
  status: KidStatus;
  statusLabel: string;
  currentPlace: string;
  lat: number;
  lng: number;
  speedKmh: number;
  gpsAccuracyM: number;
  etaLabel: string;
  batteryPct: number;
  batteryHealthPct: number;
  signalBars: 1 | 2 | 3 | 4;
  firmwareVersion: string;
  lastSyncAt: string;
  stepsToday: number;
  distanceKmToday: number;
  zonesVisitedToday: number;
  todayRoute: RoutePoint[];
  timeline: TimelineEvent[];
  todayPickup?: PickupAssignment;
}

export interface SafeZone {
  id: string;
  name: string;
  areaName?: string;
  presetType: 'home' | 'school' | 'park' | 'masjid' | 'grandma' | 'custom';
  address: string;
  lat: number;
  lng: number;
  radiusM: number;
  kidIds: string[];
  alertOnEnter: boolean;
  alertOnLeave: boolean;
  schoolHoursOnly: boolean;
  schoolHoursRange: string;
}

export interface EscalationStep {
  id: string;
  timeLabel: string;
  title: string;
  channel: 'Push' | 'SMS' | 'Push + SMS' | 'Auto Fall Sensor' | 'Emergency 1122';
  status: 'completed' | 'pending' | 'scheduled';
}

export interface SOSEvent {
  id: string;
  kidId: string;
  kidName: string;
  kidPhotoUrl: string;
  chipId: string;
  triggerType: 'button_3s' | 'fall_detection';
  lat: number;
  lng: number;
  placeName: string;
  batteryPct: number;
  startedAt: string;
  status: 'active' | 'resolved' | 'false_alarm';
  resolvedAt?: string;
  resolvedBy?: string;
  escalationLog: EscalationStep[];
}

export interface AlertItem {
  id: string;
  type: AlertCategory;
  title: string;
  message: string;
  kidId: string;
  kidName: string;
  locationName: string;
  lat: number;
  lng: number;
  createdAt: string;
  status: 'active' | 'resolved';
  read: boolean;
}

export interface VoiceMessageLog {
  id: string;
  kidId: string;
  kidName: string;
  text: string;
  sentAt: string;
  delivered: boolean;
}

export interface ShareLocationLink {
  token: string;
  kidId: string;
  kidName: string;
  createdAt: string;
  expiresAt: string;
  url: string;
}

export interface WeeklyReportDay {
  day: string;
  distanceKm: number;
  steps: number;
  schoolMinutes: number;
  homeMinutes: number;
  alertsCount: number;
}

export interface FamilyStatePayload {
  user: ParentProfile;
  kids: Kid[];
  zones: SafeZone[];
  contacts: EmergencyContact[];
  sosEvents: SOSEvent[];
  alerts: AlertItem[];
  voiceMessages: VoiceMessageLog[];
  shareLinks: ShareLocationLink[];
  weeklyReport: WeeklyReportDay[];
}

export interface BotDirectoryItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  city: string;
  botScenario: string;
  kidsCount: number;
  primaryChipId: string;
  statusSummary: string;
}

export interface AdminAccountBundle {
  profile: ParentProfile;
  kids: Kid[];
  zones: SafeZone[];
  contacts: EmergencyContact[];
  sosEvents: SOSEvent[];
  alerts: AlertItem[];
}

export interface AdminOverviewPayload {
  totalAccounts: number;
  totalBotUsers: number;
  onlineCount?: number;
  downCount?: number;
  totalKids: number;
  totalZones: number;
  activeSosCount: number;
  accounts: AdminAccountBundle[];
}

export interface HrStaffRecord {
  shiftLabel: string;
  onboardingStatus: 'active' | 'onboarding' | 'on_leave';
  note: string;
  updatedAt: string;
}

export interface HrPortalStaffItem {
  accountId: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  portalPosition: PortalPosition;
  isBot: boolean;
  isOnline: boolean;
  suspended: boolean;
  shiftLabel: string;
  onboardingStatus: 'active' | 'onboarding' | 'on_leave';
  note: string;
  updatedAt?: string;
}

export interface FinanceLedgerEntry {
  id: string;
  accountId: string;
  accountName: string;
  amountPkr: number;
  method: 'jazzcash' | 'easypaisa' | 'card' | 'invoice';
  status: 'paid' | 'pending' | 'refunded';
  note: string;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  accountId: string;
  accountName: string;
  kidName: string;
  chipId: string;
  subject: string;
  priority: 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved';
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortalDataPayload {
  position: PortalPosition;
  hrSummary?: {
    totalUsers: number;
    onlineCount: number;
    downCount: number;
    departmentStaffCount: number;
    staff: HrPortalStaffItem[];
  };
  financeSummary?: {
    totalPlusAccounts: number;
    totalFreeAccounts: number;
    monthlyRecurringPkr: number;
    paidTotalPkr: number;
    pendingTotalPkr: number;
    accounts: Array<{
      accountId: string;
      name: string;
      email: string;
      plan: 'free' | 'plus';
      paymentMethod: 'jazzcash' | 'easypaisa' | 'card' | null;
      monthlyPkr: number;
      kidsCount: number;
      zonesCount: number;
      isOnline: boolean;
      suspended: boolean;
    }>;
    ledger: FinanceLedgerEntry[];
  };
  supportSummary?: {
    openTickets: number;
    activeSosCount: number;
    lowBatteryCount: number;
    totalDevices: number;
    tickets: SupportTicketItem[];
    devices: Array<{
      accountId: string;
      accountName: string;
      phone: string;
      kidId: string;
      kidName: string;
      chipId: string;
      deviceType: DeviceType;
      status: KidStatus;
      statusLabel: string;
      batteryPct: number;
      signalBars: 1 | 2 | 3 | 4;
      firmwareVersion: string;
      lastSyncAt: string;
    }>;
    activeAlerts: Array<AlertItem & { accountId: string; accountName: string }>;
  };
}
