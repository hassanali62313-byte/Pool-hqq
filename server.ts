import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { Request, Response, NextFunction } from 'express';
import type {
  AdminOverviewPayload,
  AlertItem,
  BotDirectoryItem,
  DeviceType,
  EmergencyContact,
  FamilyStatePayload,
  FinanceLedgerEntry,
  HrStaffRecord,
  Kid,
  ParentProfile,
  PortalDataPayload,
  PortalPosition,
  SafeZone,
  ShareLocationLink,
  SOSEvent,
  SupportTicketItem,
  UserRole,
  UserTabKey,
  VoiceMessageLog,
  WeeklyReportDay,
} from './src/types.ts';

function sanitizePortalPosition(raw: unknown): PortalPosition {
  if (raw === 'hr' || raw === 'finance' || raw === 'customer_support') return raw;
  return 'standard';
}

const ALL_USER_TABS: UserTabKey[] = [
  'dashboard',
  'map',
  'zones',
  'alerts',
  'reports',
  'settings',
  'coppa',
];

function sanitizeAllowedTabs(raw: unknown): UserTabKey[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const filtered = raw.filter(
    (item): item is UserTabKey => typeof item === 'string' && ALL_USER_TABS.includes(item as UserTabKey)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ['dashboard'];
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'kinder-shield-db.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredAccount {
  id: string;
  passwordHash: string;
  pinHash: string;
  profile: ParentProfile;
  kids: Kid[];
  zones: SafeZone[];
  contacts: EmergencyContact[];
  sosEvents: SOSEvent[];
  alerts: AlertItem[];
  voiceMessages: VoiceMessageLog[];
  shareLinks: ShareLocationLink[];
  weeklyReport: WeeklyReportDay[];
}

interface PendingOtp {
  code: string;
  expiresAt: number;
  purpose: 'signup' | 'login_2fa';
}

interface DatabaseSchema {
  accounts: Record<string, StoredAccount>;
  phoneToAccountId: Record<string, string>;
  emailToAccountId: Record<string, string>;
  shareTokenToAccountAndLink: Record<string, { accountId: string; kidId: string; expiresAt: string }>;
  superadminPasswordHash?: string;
  hrStaffMeta?: Record<string, HrStaffRecord>;
  financeLedger?: FinanceLedgerEntry[];
  supportTickets?: SupportTicketItem[];
}

const pendingOtps = new Map<string, PendingOtp>();
const sseClients = new Map<string, Set<Response>>();
const accountActivityMap = new Map<string, number>();

function touchAccountActivity(accountId: string) {
  accountActivityMap.set(accountId, Date.now());
}

function disconnectAccountClients(accountId: string) {
  accountActivityMap.delete(accountId);
  const clients = sseClients.get(accountId);
  if (clients) {
    for (const res of clients) {
      try {
        res.end();
      } catch {
        // Ignore already-closed responses
      }
    }
    sseClients.delete(accountId);
  }
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(payload: { accountId: string; role: UserRole; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): { accountId: string; role: UserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.accountId !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizePkPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length >= 12) return `+${digits.slice(0, 12)}`;
  if (digits.startsWith('03') && digits.length >= 11) return `+92${digits.slice(1, 11)}`;
  if (digits.startsWith('3') && digits.length >= 10) return `+92${digits.slice(0, 10)}`;
  return raw.trim();
}

function isValidChipId(chipId: string): boolean {
  return /^KS-\d{6}$/.test(chipId.trim().toUpperCase());
}

function createDemoAccount(): StoredAccount {
  const now = new Date();
  const isoAgo = (mins: number) => new Date(now.getTime() - mins * 60000).toISOString();
  const accountId = 'acc_syed_family';

  const profile: ParentProfile = {
    id: accountId,
    name: 'Syed',
    phone: '+92 300 1234567',
    email: 'syed@kindershield.pk',
    relationship: 'Father',
    role: 'parent',
    twoFactorEnabled: true,
    pinConfigured: true,
    plan: 'plus',
    paymentMethod: 'jazzcash',
    retentionDays: 30,
    locationVisibility: 'parent_and_guardians',
    notifications: {
      sos: true,
      zone: true,
      lowBattery: true,
      dailySummary: true,
      fallDetection: true,
    },
    createdAt: isoAgo(1440 * 14),
  };

  const zones: SafeZone[] = [
    {
      id: 'zone_home',
      name: 'Home (Abbottabad)',
      presetType: 'home',
      address: 'Supply Bazaar Road, Abbottabad',
      lat: 34.1688,
      lng: 73.2215,
      radiusM: 160,
      kidIds: ['kid_ayesha', 'kid_ali', 'kid_hira'],
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: false,
      schoolHoursRange: '00:00 - 23:59',
    },
    {
      id: 'zone_school',
      name: 'School - Beacon High',
      presetType: 'school',
      address: 'Mandian Main Campus, Abbottabad',
      lat: 34.1842,
      lng: 73.2356,
      radiusM: 220,
      kidIds: ['kid_ayesha', 'kid_ali'],
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: true,
      schoolHoursRange: '07:30 - 14:30',
    },
    {
      id: 'zone_park',
      name: 'Ladies & Kids Park',
      presetType: 'park',
      address: 'Jinnahabad Park Sector, Abbottabad',
      lat: 34.1739,
      lng: 73.2292,
      radiusM: 180,
      kidIds: ['kid_ayesha', 'kid_ali', 'kid_hira'],
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: false,
      schoolHoursRange: '08:00 - 20:00',
    },
    {
      id: 'zone_grandma',
      name: "Grandma's House",
      presetType: 'grandma',
      address: 'Bilal Town Lane 4, Abbottabad',
      lat: 34.1615,
      lng: 73.2140,
      radiusM: 150,
      kidIds: ['kid_ayesha', 'kid_ali', 'kid_hira'],
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: false,
      schoolHoursRange: '00:00 - 23:59',
    },
  ];

  const kids: Kid[] = [
    {
      id: 'kid_ayesha',
      name: 'Ayesha',
      age: 8,
      gender: 'Girl',
      photoUrl: '/src/assets/images/avatar_ayesha_1796044342170.jpg',
      school: 'Beacon High School',
      className: 'Grade 3-B',
      bloodGroup: 'O+',
      allergies: 'Peanuts',
      pickupPersons: ['Syed (Father)', 'Mother', 'Grandma'],
      deviceId: 'dev_ks_882341',
      chipId: 'KS-882341',
      deviceType: 'watch',
      status: 'safe',
      statusLabel: 'At School',
      currentPlace: 'School - Beacon High',
      lat: 34.1842,
      lng: 73.2356,
      speedKmh: 0.4,
      gpsAccuracyM: 4,
      etaLabel: '12 min to Home',
      batteryPct: 86,
      batteryHealthPct: 97,
      signalBars: 4,
      firmwareVersion: 'v2.4.1',
      lastSyncAt: isoAgo(1),
      stepsToday: 4280,
      distanceKmToday: 2.9,
      zonesVisitedToday: 2,
      todayRoute: [
        { lat: 34.1688, lng: 73.2215, timestamp: isoAgo(210), speedKmh: 0, placeName: 'Home (Abbottabad)' },
        { lat: 34.1725, lng: 73.2248, timestamp: isoAgo(200), speedKmh: 18, placeName: 'Mansehra Rd' },
        { lat: 34.1786, lng: 73.2304, timestamp: isoAgo(192), speedKmh: 22, placeName: 'Mandian Chowk' },
        { lat: 34.1842, lng: 73.2356, timestamp: isoAgo(185), speedKmh: 0.4, placeName: 'School - Beacon High' },
      ],
      timeline: [
        { id: 'tl_a1', timeLabel: '7:42 AM', title: 'Left Home', placeName: 'Home (Abbottabad)', type: 'departed' },
        { id: 'tl_a2', timeLabel: '8:05 AM', title: 'Arrived School', placeName: 'School - Beacon High', type: 'arrived' },
      ],
      todayPickup: {
        personName: 'Mother',
        phone: '+92 300 1112222',
        relationship: 'Mother',
        codeWord: 'Sunny Mango',
        schoolNotifiedAt: isoAgo(45),
      },
    },
    {
      id: 'kid_ali',
      name: 'Ali',
      age: 6,
      gender: 'Boy',
      photoUrl: '/src/assets/images/avatar_ali_1796044343777.jpg',
      school: 'Beacon High School',
      className: 'Grade 1-A',
      bloodGroup: 'A+',
      allergies: 'None',
      pickupPersons: ['Syed (Father)', 'Father (+92 300 3334444)'],
      deviceId: 'dev_ks_991203',
      chipId: 'KS-991203',
      deviceType: 'bracelet',
      status: 'safe',
      statusLabel: 'At Home',
      currentPlace: 'Home (Abbottabad)',
      lat: 34.1688,
      lng: 73.2215,
      speedKmh: 0.0,
      gpsAccuracyM: 3,
      etaLabel: 'Inside Safe Zone',
      batteryPct: 92,
      batteryHealthPct: 99,
      signalBars: 4,
      firmwareVersion: 'v2.4.1',
      lastSyncAt: isoAgo(2),
      stepsToday: 2640,
      distanceKmToday: 1.4,
      zonesVisitedToday: 2,
      todayRoute: [
        { lat: 34.1688, lng: 73.2215, timestamp: isoAgo(190), speedKmh: 0, placeName: 'Home (Abbottabad)' },
        { lat: 34.1649, lng: 73.2175, timestamp: isoAgo(130), speedKmh: 4.5, placeName: 'Morning Walk' },
        { lat: 34.1615, lng: 73.2140, timestamp: isoAgo(115), speedKmh: 0.2, placeName: "Grandma's House" },
        { lat: 34.1688, lng: 73.2215, timestamp: isoAgo(30), speedKmh: 0, placeName: 'Home (Abbottabad)' },
      ],
      timeline: [
        { id: 'tl_l1', timeLabel: '9:10 AM', title: "Visited Grandma's House", placeName: "Grandma's House", type: 'arrived' },
        { id: 'tl_l2', timeLabel: '10:35 AM', title: 'Returned Home', placeName: 'Home (Abbottabad)', type: 'arrived' },
      ],
    },
    {
      id: 'kid_hira',
      name: 'Hira',
      age: 5,
      gender: 'Girl',
      photoUrl: '/src/assets/images/avatar_hira_1796044342612.jpg',
      school: 'Little Stars Montessori',
      className: 'KG-Blue',
      bloodGroup: 'B+',
      allergies: 'Dust',
      pickupPersons: ['Mother', 'Grandma'],
      deviceId: 'dev_ks_773920',
      chipId: 'KS-773920',
      deviceType: 'pony_clip',
      status: 'safe',
      statusLabel: 'At Park',
      currentPlace: 'Ladies & Kids Park',
      lat: 34.1739,
      lng: 73.2292,
      speedKmh: 1.1,
      gpsAccuracyM: 5,
      etaLabel: '6 min to Home',
      batteryPct: 74,
      batteryHealthPct: 95,
      signalBars: 3,
      firmwareVersion: 'v2.4.0',
      lastSyncAt: isoAgo(1),
      stepsToday: 3510,
      distanceKmToday: 2.1,
      zonesVisitedToday: 2,
      todayRoute: [
        { lat: 34.1688, lng: 73.2215, timestamp: isoAgo(90), speedKmh: 0, placeName: 'Home (Abbottabad)' },
        { lat: 34.1712, lng: 73.2255, timestamp: isoAgo(75), speedKmh: 4.1, placeName: 'Park Walk' },
        { lat: 34.1739, lng: 73.2292, timestamp: isoAgo(65), speedKmh: 1.1, placeName: 'Ladies & Kids Park' },
      ],
      timeline: [
        { id: 'tl_h1', timeLabel: '10:00 AM', title: 'Left Home with Mother', placeName: 'Home (Abbottabad)', type: 'departed' },
        { id: 'tl_h2', timeLabel: '10:18 AM', title: 'Arrived Park', placeName: 'Ladies & Kids Park', type: 'arrived' },
      ],
    },
  ];

  const contacts: EmergencyContact[] = [
    {
      id: 'ec_mother',
      name: 'Mother',
      phone: '+92 300 1112222',
      relationship: 'Mother',
      isPrimary: true,
    },
    {
      id: 'ec_father',
      name: 'Father',
      phone: '+92 300 3334444',
      relationship: 'Father',
      isPrimary: false,
    },
  ];

  const alerts: AlertItem[] = [
    {
      id: 'al_1',
      type: 'zone',
      title: 'Ayesha arrived at School - Beacon High',
      message: 'Watch KS-882341 entered the 220m safe zone on schedule.',
      kidId: 'kid_ayesha',
      kidName: 'Ayesha',
      locationName: 'School - Beacon High',
      lat: 34.1842,
      lng: 73.2356,
      createdAt: isoAgo(185),
      status: 'resolved',
      read: true,
    },
    {
      id: 'al_2',
      type: 'zone',
      title: 'Hira arrived at Ladies & Kids Park',
      message: 'Pony Clip KS-773920 entered Ladies & Kids Park safe zone.',
      kidId: 'kid_hira',
      kidName: 'Hira',
      locationName: 'Ladies & Kids Park',
      lat: 34.1739,
      lng: 73.2292,
      createdAt: isoAgo(65),
      status: 'resolved',
      read: false,
    },
    {
      id: 'al_3',
      type: 'system',
      title: 'Daily 8:00 PM Summary Enabled',
      message: 'Automatic evening safety digest is active for all 3 kids.',
      kidId: 'kid_ali',
      kidName: 'All Kids',
      locationName: 'Abbottabad',
      lat: 34.1688,
      lng: 73.2215,
      createdAt: isoAgo(240),
      status: 'resolved',
      read: true,
    },
  ];

  const weeklyReport: WeeklyReportDay[] = [
    { day: 'Mon', distanceKm: 5.8, steps: 9240, schoolMinutes: 390, homeMinutes: 910, alertsCount: 1 },
    { day: 'Tue', distanceKm: 6.2, steps: 10120, schoolMinutes: 395, homeMinutes: 890, alertsCount: 0 },
    { day: 'Wed', distanceKm: 5.4, steps: 8810, schoolMinutes: 385, homeMinutes: 920, alertsCount: 1 },
    { day: 'Thu', distanceKm: 6.7, steps: 11050, schoolMinutes: 390, homeMinutes: 870, alertsCount: 0 },
    { day: 'Fri', distanceKm: 5.9, steps: 9640, schoolMinutes: 310, homeMinutes: 960, alertsCount: 0 },
    { day: 'Sat', distanceKm: 7.4, steps: 12180, schoolMinutes: 0, homeMinutes: 1120, alertsCount: 1 },
    { day: 'Today', distanceKm: 6.4, steps: 10430, schoolMinutes: 245, homeMinutes: 640, alertsCount: 2 },
  ];

  return {
    id: accountId,
    passwordHash: hashSecret('KinderDemo2026!'),
    pinHash: hashSecret('1234'),
    profile,
    kids,
    zones,
    contacts,
    sosEvents: [],
    alerts,
    voiceMessages: [
      {
        id: 'vm_1',
        kidId: 'kid_ayesha',
        kidName: 'Ayesha',
        text: 'I am coming',
        sentAt: isoAgo(50),
        delivered: true,
      },
    ],
    shareLinks: [],
    weeklyReport,
  } as StoredAccount;
}

function ensureHassanAccount(db: DatabaseSchema): boolean {
  const key = 'hassa@kindershield';
  if (db.emailToAccountId[key] && db.accounts[db.emailToAccountId[key]]) {
    return false;
  }
  const base = createDemoAccount();
  const hassanId = 'acc_hassan_family';
  const hassanAccount: StoredAccount = {
    ...base,
    id: hassanId,
    passwordHash: hashSecret('1234'),
    pinHash: hashSecret('1234'),
    profile: {
      ...base.profile,
      id: hassanId,
      name: 'Hassan',
      email: 'hassa@KinderShield',
      phone: '+92 300 7654321',
      twoFactorEnabled: false,
    },
  };
  db.accounts[hassanId] = hassanAccount;
  db.emailToAccountId[key] = hassanId;
  db.phoneToAccountId[normalizePkPhone(hassanAccount.profile.phone)] = hassanId;
  return true;
}

function createBotAccountSpec(spec: {
  id: string;
  name: string;
  email: string;
  phone: string;
  relationship: string;
  role: UserRole;
  plan: 'free' | 'plus';
  city: string;
  botScenario: string;
  lat: number;
  lng: number;
  kids: Array<{
    id: string;
    name: string;
    age: number;
    gender: 'Girl' | 'Boy';
    chipId: string;
    deviceType: DeviceType;
    status: Kid['status'];
    statusLabel: string;
    currentPlace: string;
    batteryPct: number;
    signalBars: 1 | 2 | 3 | 4;
    latOffset?: number;
    lngOffset?: number;
  }>;
}): StoredAccount {
  const now = new Date();
  const isoAgo = (mins: number) => new Date(now.getTime() - mins * 60000).toISOString();
  const base = createDemoAccount();
  const mappedKids: Kid[] = spec.kids.map((k, idx) => {
    const kLat = Number((spec.lat + (k.latOffset ?? idx * 0.004)).toFixed(6));
    const kLng = Number((spec.lng + (k.lngOffset ?? idx * 0.004)).toFixed(6));
    return {
      id: k.id,
      name: k.name,
      age: k.age,
      gender: k.gender,
      photoUrl: '',
      school: `${spec.city} Model School`,
      className: `Grade ${Math.max(1, k.age - 4)}`,
      bloodGroup: idx % 2 === 0 ? 'O+' : 'B+',
      allergies: 'None',
      pickupPersons: [spec.name, 'Emergency Contact 1'],
      deviceId: `dev_${k.chipId.toLowerCase()}`,
      chipId: k.chipId,
      deviceType: k.deviceType,
      status: k.status,
      statusLabel: k.statusLabel,
      currentPlace: k.currentPlace,
      lat: kLat,
      lng: kLng,
      speedKmh: k.status === 'moving' ? 14.5 : k.status === 'outside_zone' ? 4.2 : 0.3,
      gpsAccuracyM: 4,
      etaLabel: k.status === 'safe' ? 'Inside Safe Zone' : '8 min to Home',
      batteryPct: k.batteryPct,
      batteryHealthPct: k.batteryPct < 20 ? 78 : 96,
      signalBars: k.signalBars,
      firmwareVersion: 'v2.4.1',
      lastSyncAt: isoAgo(idx + 1),
      stepsToday: 2100 + idx * 950,
      distanceKmToday: Number((1.4 + idx * 0.8).toFixed(1)),
      zonesVisitedToday: 2,
      todayRoute: [
        { lat: spec.lat, lng: spec.lng, timestamp: isoAgo(90), speedKmh: 0, placeName: `Home (${spec.city})` },
        { lat: kLat, lng: kLng, timestamp: isoAgo(5), speedKmh: 3.1, placeName: k.currentPlace },
      ],
      timeline: [
        {
          id: `tl_${k.id}_1`,
          timeLabel: '8:00 AM',
          title: 'Bot Chip Online',
          placeName: k.currentPlace,
          type: k.status === 'outside_zone' ? 'zone_alert' : 'arrived',
        },
      ],
    };
  });

  const zones: SafeZone[] = [
    {
      id: `zone_${spec.id}_home`,
      name: `Home (${spec.city})`,
      presetType: 'home',
      address: `Sector Central, ${spec.city}`,
      lat: spec.lat,
      lng: spec.lng,
      radiusM: 180,
      kidIds: mappedKids.map((k) => k.id),
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: false,
      schoolHoursRange: '00:00 - 23:59',
    },
  ];

  const alerts: AlertItem[] = mappedKids.map((k, idx) => ({
    id: `al_${spec.id}_${idx}`,
    type: k.status === 'low_battery' ? 'battery' : k.status === 'outside_zone' ? 'zone' : 'system',
    title:
      k.status === 'outside_zone'
        ? `${k.name} outside safe zone`
        : k.status === 'low_battery'
        ? `${k.name} chip battery low (${k.batteryPct}%)`
        : `${k.name} (${k.chipId}) online in ${spec.city}`,
    message: `Bot Test Scenario: ${spec.botScenario}`,
    kidId: k.id,
    kidName: k.name,
    locationName: k.currentPlace,
    lat: k.lat,
    lng: k.lng,
    createdAt: isoAgo(10 + idx * 5),
    status: k.status === 'outside_zone' || k.status === 'low_battery' ? 'active' : 'resolved',
    read: false,
  }));

  return {
    ...base,
    id: spec.id,
    passwordHash: hashSecret(crypto.randomBytes(16).toString('hex')),
    pinHash: hashSecret('1234'),
    profile: {
      ...base.profile,
      id: spec.id,
      name: spec.name,
      email: spec.email,
      phone: spec.phone,
      relationship: spec.relationship,
      role: spec.role,
      isBot: true,
      botScenario: spec.botScenario,
      suspended: false,
      twoFactorEnabled: false,
      plan: spec.plan,
      createdAt: isoAgo(720),
    },
    kids: mappedKids,
    zones,
    alerts,
    sosEvents: [],
    voiceMessages: [],
    shareLinks: [],
  };
}

function ensureBotUsersAndSuperAdmin(db: DatabaseSchema): boolean {
  let modified = false;

  const botSpecs = [
    {
      id: 'acc_bot_1',
      name: 'Zara Bot (Lahore)',
      email: 'bot1@kindershield.bot',
      phone: '+92 301 1000001',
      relationship: 'Mother',
      role: 'parent' as UserRole,
      plan: 'plus' as const,
      city: 'Lahore',
      botScenario: 'Safe at School · Smart Watch',
      lat: 31.5204,
      lng: 74.3587,
      kids: [
        {
          id: 'kid_bot1_bilal',
          name: 'Bilal',
          age: 7,
          gender: 'Boy' as const,
          chipId: 'KS-100001',
          deviceType: 'watch' as DeviceType,
          status: 'safe' as const,
          statusLabel: 'At School',
          currentPlace: 'Home (Lahore)',
          batteryPct: 89,
          signalBars: 4 as const,
        },
      ],
    },
    {
      id: 'acc_bot_2',
      name: 'Omar Bot (Islamabad)',
      email: 'bot2@kindershield.bot',
      phone: '+92 302 2000002',
      relationship: 'Father',
      role: 'parent' as UserRole,
      plan: 'plus' as const,
      city: 'Islamabad',
      botScenario: 'Moving Commute · Safety Bracelet',
      lat: 33.7215,
      lng: 73.0433,
      kids: [
        {
          id: 'kid_bot2_sana',
          name: 'Sana',
          age: 9,
          gender: 'Girl' as const,
          chipId: 'KS-100002',
          deviceType: 'bracelet' as DeviceType,
          status: 'moving' as const,
          statusLabel: 'On the Way',
          currentPlace: 'F-7 Markaz Route, Islamabad',
          batteryPct: 76,
          signalBars: 4 as const,
          latOffset: 0.002,
          lngOffset: 0.002,
        },
      ],
    },
    {
      id: 'acc_bot_3',
      name: 'Fatima Bot (Karachi)',
      email: 'bot3@kindershield.bot',
      phone: '+92 303 3000003',
      relationship: 'Mother',
      role: 'parent' as UserRole,
      plan: 'plus' as const,
      city: 'Karachi',
      botScenario: 'Outside Safe Zone Alert · Pony Clip',
      lat: 24.8138,
      lng: 67.0299,
      kids: [
        {
          id: 'kid_bot3_zain',
          name: 'Zain',
          age: 6,
          gender: 'Boy' as const,
          chipId: 'KS-100003',
          deviceType: 'pony_clip' as DeviceType,
          status: 'outside_zone' as const,
          statusLabel: 'Outside Zone',
          currentPlace: 'Clifton Block 5 Rd, Karachi',
          batteryPct: 68,
          signalBars: 3 as const,
          latOffset: 0.011,
          lngOffset: 0.011,
        },
      ],
    },
    {
      id: 'acc_bot_4',
      name: 'Usman Bot (Rawalpindi)',
      email: 'bot4@kindershield.bot',
      phone: '+92 304 4000004',
      relationship: 'Father',
      role: 'parent' as UserRole,
      plan: 'free' as const,
      city: 'Rawalpindi',
      botScenario: 'Low Battery (<20%) · Free Plan',
      lat: 33.5973,
      lng: 73.0479,
      kids: [
        {
          id: 'kid_bot4_mina',
          name: 'Mina',
          age: 5,
          gender: 'Girl' as const,
          chipId: 'KS-100004',
          deviceType: 'watch' as DeviceType,
          status: 'low_battery' as const,
          statusLabel: 'Low Battery',
          currentPlace: 'Home (Rawalpindi)',
          batteryPct: 15,
          signalBars: 2 as const,
        },
      ],
    },
    {
      id: 'acc_bot_5',
      name: 'Sana Bot (Multi-Kid)',
      email: 'bot5@kindershield.bot',
      phone: '+92 305 5000005',
      relationship: 'Mother',
      role: 'parent' as UserRole,
      plan: 'plus' as const,
      city: 'Abbottabad',
      botScenario: '2 Kids Dual-Device Test · Watch + Clip',
      lat: 34.1735,
      lng: 73.2281,
      kids: [
        {
          id: 'kid_bot5_hamza',
          name: 'Hamza',
          age: 10,
          gender: 'Boy' as const,
          chipId: 'KS-100005',
          deviceType: 'watch' as DeviceType,
          status: 'safe' as const,
          statusLabel: 'At School',
          currentPlace: 'Home (Abbottabad)',
          batteryPct: 91,
          signalBars: 4 as const,
        },
        {
          id: 'kid_bot5_noor',
          name: 'Noor',
          age: 4,
          gender: 'Girl' as const,
          chipId: 'KS-100006',
          deviceType: 'pony_clip' as DeviceType,
          status: 'safe' as const,
          statusLabel: 'At Home',
          currentPlace: 'Home (Abbottabad)',
          batteryPct: 84,
          signalBars: 4 as const,
          latOffset: 0.001,
          lngOffset: -0.001,
        },
      ],
    },
    {
      id: 'acc_bot_6',
      name: 'Tariq Bot (Guardian)',
      email: 'bot6@kindershield.bot',
      phone: '+92 306 6000006',
      relationship: 'Grandfather',
      role: 'guardian' as UserRole,
      plan: 'plus' as const,
      city: 'Peshawar',
      botScenario: 'View-Only Guardian Role Test',
      lat: 34.0151,
      lng: 71.5249,
      kids: [
        {
          id: 'kid_bot6_eman',
          name: 'Eman',
          age: 8,
          gender: 'Girl' as const,
          chipId: 'KS-100007',
          deviceType: 'bracelet' as DeviceType,
          status: 'safe' as const,
          statusLabel: 'At Home',
          currentPlace: 'Home (Peshawar)',
          batteryPct: 95,
          signalBars: 4 as const,
        },
      ],
    },
  ];

  for (const spec of botSpecs) {
    if (!db.accounts[spec.id]) {
      const botAcc = createBotAccountSpec(spec);
      db.accounts[spec.id] = botAcc;
      db.emailToAccountId[spec.email.toLowerCase()] = spec.id;
      db.phoneToAccountId[normalizePkPhone(spec.phone)] = spec.id;
      modified = true;
    }
  }

  if (!db.accounts['acc_superadmin']) {
    const base = createDemoAccount();
    const superAdminId = 'acc_superadmin';
    const superAdminAccount: StoredAccount = {
      ...base,
      id: superAdminId,
      passwordHash: '',
      pinHash: hashSecret('1234'),
      profile: {
        ...base.profile,
        id: superAdminId,
        name: 'Super Administrator',
        email: 'superadmin@KinderShield',
        phone: '+92 300 0000001',
        relationship: 'Super Administrator',
        role: 'superadmin',
        isBot: false,
        twoFactorEnabled: false,
        plan: 'plus',
      },
    };
    db.accounts[superAdminId] = superAdminAccount;
    db.emailToAccountId['superadmin@kindershield'] = superAdminId;
    db.phoneToAccountId[normalizePkPhone(superAdminAccount.profile.phone)] = superAdminId;
    modified = true;
  }

  return modified;
}

function ensurePortalData(db: DatabaseSchema): boolean {
  let modified = false;
  if (!db.hrStaffMeta) {
    db.hrStaffMeta = {};
    modified = true;
  }
  if (!Array.isArray(db.financeLedger)) {
    const sampleAcc = db.accounts['acc_hassan_family'] || Object.values(db.accounts)[0];
    db.financeLedger = sampleAcc
      ? [
          {
            id: `fin_${crypto.randomUUID().slice(0, 8)}`,
            accountId: sampleAcc.id,
            accountName: sampleAcc.profile.name,
            amountPkr: 499,
            method: sampleAcc.profile.paymentMethod || 'jazzcash',
            status: 'paid',
            note: 'Kinder Shield Plus monthly subscription',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
          },
        ]
      : [];
    modified = true;
  }
  if (!Array.isArray(db.supportTickets)) {
    const sampleAcc = db.accounts['acc_hassan_family'] || Object.values(db.accounts)[0];
    const sampleKid = sampleAcc?.kids[0];
    db.supportTickets = sampleAcc
      ? [
          {
            id: `sup_${crypto.randomUUID().slice(0, 8)}`,
            accountId: sampleAcc.id,
            accountName: sampleAcc.profile.name,
            kidName: sampleKid?.name || 'Child Device',
            chipId: sampleKid?.chipId || 'KS-100001',
            subject: 'Verify 4G LTE-M signal & geofence sync check',
            priority: 'normal',
            status: 'open',
            resolutionNote: '',
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            updatedAt: new Date(Date.now() - 3600000).toISOString(),
          },
        ]
      : [];
    modified = true;
  }
  return modified;
}

function loadDatabase(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && parsed.accounts && parsed.accounts['acc_syed_family']) {
        const changedHassan = ensureHassanAccount(parsed);
        const changedBots = ensureBotUsersAndSuperAdmin(parsed);
        const changedPortal = ensurePortalData(parsed);
        if (changedHassan || changedBots || changedPortal) saveDatabase(parsed);
        return parsed;
      }
    } catch {
      // Fall through to re-seed cleanly
    }
  }
  const demo = createDemoAccount();
  const db: DatabaseSchema = {
    accounts: { [demo.id]: demo },
    phoneToAccountId: { [normalizePkPhone(demo.profile.phone)]: demo.id },
    emailToAccountId: { [demo.profile.email.toLowerCase()]: demo.id },
    shareTokenToAccountAndLink: {},
  };
  ensureHassanAccount(db);
  ensureBotUsersAndSuperAdmin(db);
  ensurePortalData(db);
  saveDatabase(db);
  return db;
}

function saveDatabase(db: DatabaseSchema) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

const db = loadDatabase();

function toFamilyState(account: StoredAccount, roleOverride?: UserRole): FamilyStatePayload {
  const effectiveRole = roleOverride || account.profile.role;
  return {
    user: {
      ...account.profile,
      role: effectiveRole,
    },
    kids: account.kids,
    zones: account.zones,
    contacts: account.contacts,
    sosEvents: account.sosEvents,
    alerts: account.alerts,
    voiceMessages: account.voiceMessages,
    shareLinks: account.shareLinks,
    weeklyReport: account.weeklyReport,
  };
}

function broadcastAccountUpdate(accountId: string, eventName = 'state') {
  const account = db.accounts[accountId];
  if (!account) return;
  const clients = sseClients.get(accountId);
  if (!clients || clients.size === 0) return;
  for (const res of clients) {
    const role = (res.locals.role as UserRole) || 'parent';
    const payload = JSON.stringify(toFamilyState(account, role));
    res.write(`event: ${eventName}\ndata: ${payload}\n\n`);
  }
}

function evaluateGeofencesForKid(account: StoredAccount, kid: Kid) {
  if (kid.status === 'sos') return;
  const matchingZones = account.zones.filter((z) => z.kidIds.includes(kid.id));
  let insideZone: SafeZone | null = null;
  for (const z of matchingZones) {
    const dist = distanceMeters(kid.lat, kid.lng, z.lat, z.lng);
    if (dist <= z.radiusM) {
      insideZone = z;
      break;
    }
  }

  const prevPlace = kid.currentPlace;
  if (insideZone) {
    kid.currentPlace = insideZone.name;
    kid.status = kid.batteryPct < 20 ? 'low_battery' : kid.speedKmh > 2.5 ? 'moving' : 'safe';
    kid.statusLabel =
      insideZone.presetType === 'home'
        ? 'At Home'
        : insideZone.presetType === 'school'
        ? 'At School'
        : insideZone.presetType === 'park'
        ? 'At Park'
        : `At ${insideZone.name}`;
    kid.etaLabel = 'Inside Safe Zone';

    if (prevPlace !== insideZone.name && insideZone.alertOnEnter && account.profile.notifications.zone) {
      const nowIso = new Date().toISOString();
      account.alerts.unshift({
        id: `al_${crypto.randomUUID().slice(0, 8)}`,
        type: 'zone',
        title: `${kid.name} entered ${insideZone.name}`,
        message: `${kid.chipId} detected inside ${insideZone.name} (${insideZone.radiusM}m safe zone).`,
        kidId: kid.id,
        kidName: kid.name,
        locationName: insideZone.name,
        lat: kid.lat,
        lng: kid.lng,
        createdAt: nowIso,
        status: 'resolved',
        read: false,
      });
      kid.zonesVisitedToday += 1;
      kid.timeline.push({
        id: `tl_${crypto.randomUUID().slice(0, 6)}`,
        timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        title: `Arrived ${insideZone.name}`,
        placeName: insideZone.name,
        type: 'arrived',
      });
    }
  } else {
    const outsidePlace = 'Outside Safe Zones (Mandian Rd)';
    kid.status = 'outside_zone';
    kid.statusLabel = 'Outside Zone';
    kid.currentPlace = outsidePlace;
    kid.etaLabel = '9 min to Home';

    if (prevPlace !== outsidePlace && account.profile.notifications.zone) {
      const nowIso = new Date().toISOString();
      const primaryContact = account.contacts.find((c) => c.isPrimary) || account.contacts[0];
      account.alerts.unshift({
        id: `al_${crypto.randomUUID().slice(0, 8)}`,
        type: 'zone',
        title: `${kid.name} left safe zone`,
        message: `${kid.chipId} exited ${prevPlace}. Push + SMS sent to ${account.profile.phone}${
          primaryContact ? ` and ${primaryContact.name}` : ''
        }.`,
        kidId: kid.id,
        kidName: kid.name,
        locationName: outsidePlace,
        lat: kid.lat,
        lng: kid.lng,
        createdAt: nowIso,
        status: 'active',
        read: false,
      });
      kid.timeline.push({
        id: `tl_${crypto.randomUUID().slice(0, 6)}`,
        timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        title: `Left ${prevPlace}`,
        placeName: outsidePlace,
        type: 'zone_alert',
      });
    }
  }
}

function triggerSOSForKid(
  account: StoredAccount,
  kid: Kid,
  triggerType: 'button_3s' | 'fall_detection'
): SOSEvent {
  const now = new Date();
  const timeFmt = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const contact1 = account.contacts[0];
  const contact2 = account.contacts[1];

  kid.status = 'sos';
  kid.statusLabel = 'SOS Active';
  kid.lastSyncAt = now.toISOString();

  const sosEvent: SOSEvent = {
    id: `sos_${crypto.randomUUID().slice(0, 8)}`,
    kidId: kid.id,
    kidName: kid.name,
    kidPhotoUrl: kid.photoUrl,
    chipId: kid.chipId,
    triggerType,
    lat: kid.lat,
    lng: kid.lng,
    placeName: kid.currentPlace,
    batteryPct: kid.batteryPct,
    startedAt: now.toISOString(),
    status: 'active',
    escalationLog: [
      {
        id: 'esc_1',
        timeLabel: timeFmt,
        title:
          triggerType === 'fall_detection'
            ? 'Sudden Fall Detected + 30s No Movement (Auto SOS)'
            : 'SOS Hardware Button Held 3 Seconds on Chip',
        channel: triggerType === 'fall_detection' ? 'Auto Fall Sensor' : 'Push',
        status: 'completed',
      },
      {
        id: 'esc_2',
        timeLabel: timeFmt,
        title: `Parent ${account.profile.name} Notified (${account.profile.phone})`,
        channel: 'Push + SMS',
        status: 'completed',
      },
      {
        id: 'esc_3',
        timeLabel: timeFmt,
        title: contact1
          ? `Emergency Contact 1 (${contact1.name} ${contact1.phone}) Notified`
          : 'Emergency Contact 1 Notified',
        channel: 'SMS',
        status: 'completed',
      },
      {
        id: 'esc_4',
        timeLabel: '+5 min if unresolved',
        title: contact2
          ? `Escalate to ${contact2.name} (${contact2.phone}) + Rescue 1122 Option`
          : 'Escalate to Backup Contact + Rescue 1122',
        channel: 'Emergency 1122',
        status: 'scheduled',
      },
    ],
  };

  account.sosEvents.unshift(sosEvent);
  account.alerts.unshift({
    id: `al_${crypto.randomUUID().slice(0, 8)}`,
    type: 'sos',
    title:
      triggerType === 'fall_detection'
        ? `FALL DETECTION SOS: ${kid.name}`
        : `SOS EMERGENCY: ${kid.name}`,
    message: `${kid.name}'s ${kid.deviceType.replace('_', ' ')} (${kid.chipId}) triggered SOS near ${kid.currentPlace}.`,
    kidId: kid.id,
    kidName: kid.name,
    locationName: kid.currentPlace,
    lat: kid.lat,
    lng: kid.lng,
    createdAt: now.toISOString(),
    status: 'active',
    read: false,
  });

  kid.timeline.push({
    id: `tl_${crypto.randomUUID().slice(0, 6)}`,
    timeLabel: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    title: triggerType === 'fall_detection' ? 'Auto Fall SOS Triggered' : 'SOS Button Pressed',
    placeName: kid.currentPlace,
    type: 'sos',
  });

  return sosEvent;
}

interface AuthedRequest extends Request {
  auth?: { accountId: string; role: UserRole };
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const h1 = crypto.createHash('sha256').update(input).digest();
  const h2 = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(h1, h2);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
  const rawToken = header.startsWith('Bearer ') ? header.slice(7) : queryToken;
  if (!rawToken) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const verified = verifyToken(rawToken);
  const account = verified ? db.accounts[verified.accountId] : undefined;
  if (!verified || !account) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  if (account.profile.suspended && verified.role !== 'superadmin') {
    res.status(403).json({ error: 'Account has been suspended by Super Administrator.' });
    return;
  }
  req.auth = { accountId: verified.accountId, role: verified.role };
  touchAccountActivity(verified.accountId);
  next();
}

function requireParentRole(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth || (req.auth.role !== 'parent' && req.auth.role !== 'superadmin')) {
    res.status(403).json({ error: 'Guardian accounts are view-only. Parent or Super Admin access required.' });
    return;
  }
  next();
}

function requireSuperAdminRole(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.role !== 'superadmin') {
    res.status(403).json({ error: 'Super Administrator privileges required.' });
    return;
  }
  next();
}

function buildAdminOverview(): AdminOverviewPayload {
  const now = Date.now();
  const accounts = Object.values(db.accounts).map((acc) => {
    const activeConnections = sseClients.get(acc.id)?.size || 0;
    const lastSeenMs = accountActivityMap.get(acc.id);
    const isOnline =
      !acc.profile.suspended &&
      (activeConnections > 0 || (lastSeenMs !== undefined && now - lastSeenMs < 120_000));
    return {
      profile: {
        ...acc.profile,
        isOnline,
        activeConnections,
        lastActiveAt: lastSeenMs ? new Date(lastSeenMs).toISOString() : undefined,
      },
      kids: acc.kids,
      zones: acc.zones,
      contacts: acc.contacts,
      sosEvents: acc.sosEvents,
      alerts: acc.alerts,
    };
  });
  const totalBotUsers = accounts.filter((a) => a.profile.isBot).length;
  const onlineCount = accounts.filter((a) => a.profile.isOnline).length;
  const downCount = accounts.length - onlineCount;
  const totalKids = accounts.reduce((sum, a) => sum + a.kids.length, 0);
  const totalZones = accounts.reduce((sum, a) => sum + a.zones.length, 0);
  const activeSosCount = accounts.reduce(
    (sum, a) => sum + a.sosEvents.filter((s) => s.status === 'active').length,
    0
  );
  return {
    totalAccounts: accounts.length,
    totalBotUsers,
    onlineCount,
    downCount,
    totalKids,
    totalZones,
    activeSosCount,
    accounts,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kinder-shield', timestamp: new Date().toISOString() });
  });

  // Bot test users are managed exclusively inside the Super Administrator account (/api/admin/bots*)

  // Super Administrator Status (env var vs claimed vs unclaimed)
  app.get('/api/auth/superadmin-status', (_req, res) => {
    const envPasscode = String(process.env.SUPERADMIN_PASSCODE || '').trim();
    const source = envPasscode ? 'env' : db.superadminPasswordHash ? 'claimed' : 'unclaimed';
    res.json({
      configured: source !== 'unclaimed',
      source,
    });
  });

  // One-Time First-Run Super Administrator Claim (locks immediately once claimed or when env var is set)
  app.post('/api/auth/superadmin-claim', (req, res) => {
    const envPasscode = String(process.env.SUPERADMIN_PASSCODE || '').trim();
    if (envPasscode || db.superadminPasswordHash) {
      res.status(409).json({ error: 'Super Administrator password is already configured.' });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 4) {
      res.status(400).json({ error: 'Super Administrator password must be at least 4 characters.' });
      return;
    }
    db.superadminPasswordHash = hashSecret(password);
    saveDatabase(db);

    const superAcc = db.accounts['acc_superadmin'];
    touchAccountActivity(superAcc.id);
    const token = signToken({
      accountId: superAcc.id,
      role: 'superadmin',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(superAcc, 'superadmin') });
  });

  // Super Administrator Login
  app.post('/api/auth/superadmin-login', (req, res) => {
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({ error: 'Super Administrator password is required.' });
      return;
    }
    const envPasscode = String(process.env.SUPERADMIN_PASSCODE || '').trim();
    let valid = false;
    if (envPasscode) {
      valid = verifyEnvPasscode(password, envPasscode);
    } else if (db.superadminPasswordHash) {
      valid = verifySecret(password, db.superadminPasswordHash);
    } else {
      res.status(409).json({ error: 'Super Administrator has not been claimed yet.' });
      return;
    }
    if (!valid) {
      res.status(401).json({ error: 'Invalid Super Administrator password.' });
      return;
    }
    const superAcc = db.accounts['acc_superadmin'];
    touchAccountActivity(superAcc.id);
    const token = signToken({
      accountId: superAcc.id,
      role: 'superadmin',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(superAcc, 'superadmin') });
  });

  // Demo quick sign-in (Parent or Guardian view-only)
  app.post('/api/auth/demo', (req, res) => {
    const role: UserRole = req.body?.role === 'guardian' ? 'guardian' : 'parent';
    const account = db.accounts['acc_syed_family'];
    touchAccountActivity(account.id);
    const token = signToken({
      accountId: account.id,
      role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(account, role) });
  });

  // Request Pakistan +92 Phone OTP
  app.post('/api/auth/request-otp', (req, res) => {
    const rawPhone = String(req.body?.phone || '').trim();
    const phone = normalizePkPhone(rawPhone);
    if (!/^\+923\d{9}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid Pakistan mobile number (+92 3XX XXXXXXX).' });
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pendingOtps.set(phone, {
      code,
      expiresAt: Date.now() + 5 * 60 * 1000,
      purpose: 'signup',
    });
    res.json({
      ok: true,
      phone,
      message: `OTP sent to ${phone}`,
      // Exposed strictly for testing/preview evaluation in AI Studio
      previewOtp: code,
    });
  });

  // Complete Parent Sign Up
  app.post('/api/auth/signup', (req, res) => {
    const { name, phone, email, password, relationship, otp, pin } = req.body || {};
    const normPhone = normalizePkPhone(String(phone || ''));
    const normEmail = String(email || '').trim().toLowerCase();
    if (!name || String(name).trim().length < 2) {
      res.status(400).json({ error: 'Parent name is required.' });
      return;
    }
    if (!/^\+923\d{9}$/.test(normPhone)) {
      res.status(400).json({ error: 'Valid Pakistan +92 mobile number is required.' });
      return;
    }
    if (!normEmail.includes('@')) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (!password || String(password).length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }
    const otpEntry = pendingOtps.get(normPhone);
    if (!otpEntry || otpEntry.code !== String(otp || '').trim() || Date.now() > otpEntry.expiresAt) {
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    if (db.emailToAccountId[normEmail]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    pendingOtps.delete(normPhone);

    const accountId = `acc_${crypto.randomUUID().slice(0, 10)}`;
    const nowIso = new Date().toISOString();
    const profile: ParentProfile = {
      id: accountId,
      name: String(name).trim().slice(0, 60),
      phone: normPhone,
      email: normEmail,
      relationship: String(relationship || 'Parent').trim().slice(0, 30),
      role: 'parent',
      twoFactorEnabled: true,
      pinConfigured: true,
      plan: 'free',
      paymentMethod: null,
      retentionDays: 7,
      locationVisibility: 'parent_and_guardians',
      notifications: {
        sos: true,
        zone: true,
        lowBattery: true,
        dailySummary: true,
        fallDetection: true,
      },
      createdAt: nowIso,
    };

    const newAccount: StoredAccount = {
      id: accountId,
      passwordHash: hashSecret(String(password)),
      pinHash: hashSecret(String(pin || '1234')),
      profile,
      kids: [],
      zones: [
        {
          id: `zone_${crypto.randomUUID().slice(0, 8)}`,
          name: 'Home (Abbottabad)',
          presetType: 'home',
          address: 'Abbottabad City Center',
          lat: 34.1688,
          lng: 73.2215,
          radiusM: 150,
          kidIds: [],
          alertOnEnter: true,
          alertOnLeave: true,
          schoolHoursOnly: false,
          schoolHoursRange: '00:00 - 23:59',
        },
      ],
      contacts: [],
      sosEvents: [],
      alerts: [
        {
          id: `al_${crypto.randomUUID().slice(0, 8)}`,
          type: 'system',
          title: 'Welcome to Kinder Shield',
          message: 'Account verified with COPPA privacy & 2FA. Add your emergency contacts and pair a KS-XXXXXX chip.',
          kidId: '',
          kidName: 'Family',
          locationName: 'Abbottabad',
          lat: 34.1688,
          lng: 73.2215,
          createdAt: nowIso,
          status: 'resolved',
          read: false,
        },
      ],
      voiceMessages: [],
      shareLinks: [],
      weeklyReport: [
        { day: 'Mon', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Tue', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Wed', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Thu', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Fri', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Sat', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 0 },
        { day: 'Today', distanceKm: 0, steps: 0, schoolMinutes: 0, homeMinutes: 0, alertsCount: 1 },
      ],
    };

    db.accounts[accountId] = newAccount;
    db.phoneToAccountId[normPhone] = accountId;
    db.emailToAccountId[normEmail] = accountId;
    saveDatabase(db);
    touchAccountActivity(accountId);

    const token = signToken({
      accountId,
      role: 'parent',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(newAccount, 'parent') });
  });

  // Email + Password Login (supports optional 2FA challenge)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password, twoFactorCode } = req.body || {};
    const rawId = String(identifier || '').trim();
    const accountId =
      db.emailToAccountId[rawId.toLowerCase()] || db.phoneToAccountId[normalizePkPhone(rawId)];
    const account = accountId ? db.accounts[accountId] : undefined;
    if (!account) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    if (account.id === 'acc_superadmin') {
      res.status(403).json({ error: 'Use the Super Admin tab to sign in as Super Administrator.' });
      return;
    }
    if (account.profile.suspended) {
      res.status(403).json({ error: 'Account suspended by Super Administrator.' });
      return;
    }
    if (!account.passwordHash || !verifySecret(String(password || ''), account.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    if (account.profile.twoFactorEnabled) {
      const otpKey = `2fa:${account.id}`;
      if (!twoFactorCode) {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        pendingOtps.set(otpKey, { code, expiresAt: Date.now() + 5 * 60 * 1000, purpose: 'login_2fa' });
        res.json({
          requires2FA: true,
          phoneMasked: account.profile.phone.replace(/(\+923\d{2})\d{4}(\d{3})/, '$1****$2'),
          previewOtp: code,
        });
        return;
      }
      const entry = pendingOtps.get(otpKey);
      if (!entry || entry.code !== String(twoFactorCode).trim() || Date.now() > entry.expiresAt) {
        res.status(401).json({ error: 'Invalid or expired 2FA verification code.' });
        return;
      }
      pendingOtps.delete(otpKey);
    }

    const effectiveRole: UserRole = account.profile.role || 'parent';
    touchAccountActivity(account.id);
    const token = signToken({
      accountId: account.id,
      role: effectiveRole,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(account, effectiveRole) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    disconnectAccountClients(req.auth!.accountId);
    res.json({ ok: true });
  });

  // Real-time Server-Sent Events stream
  app.get('/api/events', requireAuth, (req: AuthedRequest, res: Response) => {
    const { accountId, role } = req.auth!;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.locals.role = role;
    if (!sseClients.has(accountId)) sseClients.set(accountId, new Set());
    sseClients.get(accountId)!.add(res);
    touchAccountActivity(accountId);

    const account = db.accounts[accountId];
    if (account) {
      res.write(`event: state\ndata: ${JSON.stringify(toFamilyState(account, role))}\n\n`);
    }

    const keepAlive = setInterval(() => {
      touchAccountActivity(accountId);
      res.write(': keepalive\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.get(accountId)?.delete(res);
      if ((sseClients.get(accountId)?.size || 0) === 0) {
        accountActivityMap.delete(accountId);
      }
    });
  });

  app.get('/api/state', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    res.json(toFamilyState(account, req.auth!.role));
  });

  // Public 30-min Live Share Link viewer
  app.get('/api/share/:token', (req, res) => {
    const entry = db.shareTokenToAccountAndLink[req.params.token];
    if (!entry || Date.now() > new Date(entry.expiresAt).getTime()) {
      res.status(404).json({ error: 'Share link expired or invalid.' });
      return;
    }
    const account = db.accounts[entry.accountId];
    const kid = account?.kids.find((k) => k.id === entry.kidId);
    if (!kid) {
      res.status(404).json({ error: 'Kid location not found.' });
      return;
    }
    res.json({
      kidName: kid.name,
      statusLabel: kid.statusLabel,
      currentPlace: kid.currentPlace,
      lat: kid.lat,
      lng: kid.lng,
      gpsAccuracyM: kid.gpsAccuracyM,
      batteryPct: kid.batteryPct,
      lastSyncAt: kid.lastSyncAt,
      expiresAt: entry.expiresAt,
    });
  });

  // Test Hardware Chip Connection (KS-XXXXXX)
  app.post('/api/devices/test-connection', requireAuth, (req: AuthedRequest, res: Response) => {
    const chipId = String(req.body?.chipId || '').trim().toUpperCase();
    const deviceType = (req.body?.deviceType || 'watch') as DeviceType;
    if (!isValidChipId(chipId)) {
      res.status(400).json({ error: 'Chip ID must match KS-XXXXXX (6 digits).' });
      return;
    }
    res.json({
      connected: true,
      chipId,
      deviceType,
      firmwareVersion: 'v2.4.1',
      batteryPct: 94,
      batteryHealthPct: 99,
      signalBars: 4,
      gpsAccuracyM: 4,
      positioningMode: 'GPS + LBS + WiFi',
      simNetwork: '4G LTE-M / NB-IoT',
      locationName: 'Abbottabad City Center',
      lat: 34.1688,
      lng: 73.2215,
    });
  });

  // Add Kid + Pair Chip
  app.post('/api/kids', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const body = req.body || {};
    const chipId = String(body.chipId || '').trim().toUpperCase();
    if (!body.name || String(body.name).trim().length < 1) {
      res.status(400).json({ error: 'Child name is required.' });
      return;
    }
    if (!isValidChipId(chipId)) {
      res.status(400).json({ error: 'Chip ID must be in KS-XXXXXX format.' });
      return;
    }
    if (account.profile.plan === 'free' && account.kids.length >= 1) {
      res.status(402).json({ error: 'Free plan supports 1 Kid. Upgrade to Plus (Rs. 499/mo) for unlimited kids.' });
      return;
    }
    const deviceType: DeviceType =
      body.deviceType === 'bracelet' || body.deviceType === 'pony_clip' ? body.deviceType : 'watch';
    const homeZone = account.zones[0];
    const startLat = homeZone ? homeZone.lat : 34.1688;
    const startLng = homeZone ? homeZone.lng : 73.2215;
    const startPlace = homeZone ? homeZone.name : 'Home (Abbottabad)';

    const kidId = `kid_${crypto.randomUUID().slice(0, 8)}`;
    const newKid: Kid = {
      id: kidId,
      name: String(body.name).trim().slice(0, 40),
      age: Math.max(1, Math.min(18, Number(body.age || 7))),
      gender: body.gender === 'Boy' ? 'Boy' : 'Girl',
      photoUrl: String(body.photoUrl || ''),
      pinColor:
        typeof body.pinColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.pinColor.trim())
          ? body.pinColor.trim().toUpperCase()
          : undefined,
      school: String(body.school || 'Beacon High School').trim().slice(0, 80),
      className: String(body.className || 'Grade 2').trim().slice(0, 40),
      bloodGroup: String(body.bloodGroup || 'O+').trim().slice(0, 10),
      allergies: String(body.allergies || 'None').trim().slice(0, 80),
      pickupPersons: Array.isArray(body.pickupPersons)
        ? body.pickupPersons.map((p: unknown) => String(p).slice(0, 40)).slice(0, 6)
        : [account.profile.name],
      deviceId: `dev_${chipId.toLowerCase()}`,
      chipId,
      deviceType,
      status: 'safe',
      statusLabel: 'At Home',
      currentPlace: startPlace,
      lat: startLat,
      lng: startLng,
      speedKmh: 0,
      gpsAccuracyM: 4,
      etaLabel: 'Inside Safe Zone',
      batteryPct: 94,
      batteryHealthPct: 99,
      signalBars: 4,
      firmwareVersion: 'v2.4.1',
      lastSyncAt: new Date().toISOString(),
      stepsToday: 420,
      distanceKmToday: 0.3,
      zonesVisitedToday: 1,
      todayRoute: [{ lat: startLat, lng: startLng, timestamp: new Date().toISOString(), speedKmh: 0, placeName: startPlace }],
      timeline: [
        {
          id: `tl_${crypto.randomUUID().slice(0, 6)}`,
          timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
          title: 'Chip Paired & Online',
          placeName: startPlace,
          type: 'arrived',
        },
      ],
    };

    account.kids.push(newKid);
    account.zones.forEach((z) => {
      if (!z.kidIds.includes(kidId)) z.kidIds.push(kidId);
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ kid: newKid, state: toFamilyState(account, 'parent') });
  });

  // Update Kid
  app.patch('/api/kids/:id', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const body = req.body || {};
    if (body.name) kid.name = String(body.name).trim().slice(0, 40);
    if (body.age) kid.age = Math.max(1, Math.min(18, Number(body.age)));
    if (body.school) kid.school = String(body.school).trim().slice(0, 80);
    if (body.className) kid.className = String(body.className).trim().slice(0, 40);
    if (body.bloodGroup) kid.bloodGroup = String(body.bloodGroup).trim().slice(0, 10);
    if (typeof body.allergies === 'string') kid.allergies = body.allergies.trim().slice(0, 80);
    if (typeof body.currentPlace === 'string' && body.currentPlace.trim()) {
      kid.currentPlace = body.currentPlace.trim().slice(0, 80);
    }
    if (body.deviceType && ['watch', 'bracelet', 'pony_clip'].includes(body.deviceType)) {
      kid.deviceType = body.deviceType;
    }
    if (body.chipId && isValidChipId(String(body.chipId))) {
      kid.chipId = String(body.chipId).trim().toUpperCase();
    }
    if (body.pinColor === '' || body.pinColor === null) {
      kid.pinColor = undefined;
    } else if (
      typeof body.pinColor === 'string' &&
      /^#[0-9A-Fa-f]{6}$/.test(body.pinColor.trim())
    ) {
      kid.pinColor = body.pinColor.trim().toUpperCase();
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ kid, state: toFamilyState(account, 'parent') });
  });

  // Delete Kid / Unpair Device
  app.delete('/api/kids/:id', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    account.kids = account.kids.filter((k) => k.id !== req.params.id);
    account.zones.forEach((z) => {
      z.kidIds = z.kidIds.filter((id) => id !== req.params.id);
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Simulate Kid Movement / Zone Boundary Test
  app.post('/api/kids/:id/simulate-move', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const mode = String(req.body?.mode || 'moving');
    if (mode === 'outside_zone') {
      kid.lat = 34.1795;
      kid.lng = 73.2415;
      kid.speedKmh = 6.4;
    } else if (mode === 'return_safe') {
      const home = account.zones.find((z) => z.presetType === 'home') || account.zones[0];
      kid.lat = home ? home.lat : 34.1688;
      kid.lng = home ? home.lng : 73.2215;
      kid.speedKmh = 0.2;
    } else if (mode === 'low_battery') {
      kid.batteryPct = 14;
      kid.speedKmh = 0.5;
    } else {
      kid.lat = Number((kid.lat + 0.0018).toFixed(6));
      kid.lng = Number((kid.lng + 0.0014).toFixed(6));
      kid.speedKmh = 4.8;
    }
    kid.lastSyncAt = new Date().toISOString();
    kid.stepsToday += 280;
    kid.distanceKmToday = Number((kid.distanceKmToday + 0.2).toFixed(1));
    kid.todayRoute.push({
      lat: kid.lat,
      lng: kid.lng,
      timestamp: kid.lastSyncAt,
      speedKmh: kid.speedKmh,
      placeName: kid.currentPlace,
    });
    evaluateGeofencesForKid(account, kid);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Simulate Hardware 3s SOS or Fall Detection
  app.post('/api/kids/:id/simulate-sos', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const triggerType = req.body?.triggerType === 'fall_detection' ? 'fall_detection' : 'button_3s';
    const sosEvent = triggerSOSForKid(account, kid, triggerType);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ sosEvent, state: toFamilyState(account, req.auth!.role) });
  });

  // Resolve SOS (Requires Parent PIN!)
  app.post('/api/sos/:id/resolve', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const { pin, falseAlarm } = req.body || {};
    if (!verifySecret(String(pin || ''), account.pinHash)) {
      res.status(403).json({ error: 'Incorrect Parent PIN. Enter your 4-digit PIN (demo: 1234).' });
      return;
    }
    const sos = account.sosEvents.find((s) => s.id === req.params.id);
    if (!sos) {
      res.status(404).json({ error: 'SOS event not found.' });
      return;
    }
    sos.status = falseAlarm ? 'false_alarm' : 'resolved';
    sos.resolvedAt = new Date().toISOString();
    sos.resolvedBy = account.profile.name;
    sos.escalationLog.push({
      id: `esc_${crypto.randomUUID().slice(0, 6)}`,
      timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      title: falseAlarm
        ? `Marked as False Alarm by ${account.profile.name} (PIN Verified)`
        : `SOS Marked Resolved by ${account.profile.name} (PIN Verified)`,
      channel: 'Push',
      status: 'completed',
    });

    const kid = account.kids.find((k) => k.id === sos.kidId);
    if (kid) {
      kid.status = 'safe';
      evaluateGeofencesForKid(account, kid);
    }
    account.alerts.forEach((a) => {
      if (a.type === 'sos' && a.kidId === sos.kidId && a.status === 'active') {
        a.status = 'resolved';
        a.read = true;
      }
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Safe Zones CRUD
  app.post('/api/zones', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    if (account.profile.plan === 'free' && account.zones.length >= 1) {
      res.status(402).json({ error: 'Free plan supports 1 Safe Zone. Upgrade to Plus (Rs. 499/mo) for unlimited zones.' });
      return;
    }
    const body = req.body || {};
    const zoneName = String(body.name || '').trim().slice(0, 60);
    if (!zoneName) {
      res.status(400).json({ error: 'Zone name is required.' });
      return;
    }
    const zoneLat = Number.isFinite(Number(body.lat)) ? Number(body.lat) : 34.1705;
    const zoneLng = Number.isFinite(Number(body.lng)) ? Number(body.lng) : 73.2245;
    const areaLabel =
      typeof body.areaName === 'string' && body.areaName.trim()
        ? body.areaName.trim().slice(0, 80)
        : undefined;
    const resolvedAddress =
      typeof body.address === 'string' && body.address.trim()
        ? body.address.trim().slice(0, 140)
        : areaLabel
        ? `${areaLabel} (${zoneLat.toFixed(4)}, ${zoneLng.toFixed(4)})`
        : `Pinned Place (${zoneLat.toFixed(4)}, ${zoneLng.toFixed(4)})`;
    const radiusM = Math.max(50, Math.min(500, Number(body.radiusM || 150)));
    const validKidIds = new Set(account.kids.map((k) => k.id));
    const requestedKidIds = Array.isArray(body.kidIds)
      ? body.kidIds.map(String).filter((id: string) => validKidIds.has(id))
      : account.kids.map((k) => k.id);
    const newZone: SafeZone = {
      id: `zone_${crypto.randomUUID().slice(0, 8)}`,
      name: zoneName,
      areaName: areaLabel,
      presetType: ['home', 'school', 'park', 'masjid', 'grandma', 'custom'].includes(body.presetType)
        ? body.presetType
        : 'custom',
      address: resolvedAddress,
      lat: zoneLat,
      lng: zoneLng,
      radiusM,
      kidIds: requestedKidIds,
      alertOnEnter: Boolean(body.alertOnEnter ?? true),
      alertOnLeave: Boolean(body.alertOnLeave ?? true),
      schoolHoursOnly: Boolean(body.schoolHoursOnly ?? false),
      schoolHoursRange: String(body.schoolHoursRange || '07:30 - 14:30').slice(0, 25),
    };
    account.zones.push(newZone);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ zone: newZone, state: toFamilyState(account, 'parent') });
  });

  app.patch('/api/zones/:id', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const zone = account.zones.find((z) => z.id === req.params.id);
    if (!zone) {
      res.status(404).json({ error: 'Safe zone not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) zone.name = body.name.trim().slice(0, 60);
    if (typeof body.areaName === 'string') {
      zone.areaName = body.areaName.trim() ? body.areaName.trim().slice(0, 80) : undefined;
    }
    if (['home', 'school', 'park', 'masjid', 'grandma', 'custom'].includes(body.presetType)) {
      zone.presetType = body.presetType;
    }
    if (typeof body.address === 'string' && body.address.trim()) zone.address = body.address.trim().slice(0, 140);
    if (typeof body.lat === 'number' && Number.isFinite(body.lat)) zone.lat = body.lat;
    if (typeof body.lng === 'number' && Number.isFinite(body.lng)) zone.lng = body.lng;
    if (typeof body.radiusM === 'number') zone.radiusM = Math.max(50, Math.min(500, body.radiusM));
    if (typeof body.alertOnEnter === 'boolean') zone.alertOnEnter = body.alertOnEnter;
    if (typeof body.alertOnLeave === 'boolean') zone.alertOnLeave = body.alertOnLeave;
    if (typeof body.schoolHoursOnly === 'boolean') zone.schoolHoursOnly = body.schoolHoursOnly;
    if (typeof body.schoolHoursRange === 'string') zone.schoolHoursRange = body.schoolHoursRange.slice(0, 25);
    if (Array.isArray(body.kidIds)) {
      const validKidIds = new Set(account.kids.map((k) => k.id));
      zone.kidIds = body.kidIds.map(String).filter((id: string) => validKidIds.has(id));
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ zone, state: toFamilyState(account, 'parent') });
  });

  app.delete('/api/zones/:id', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    account.zones = account.zones.filter((z) => z.id !== req.params.id);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Alerts Inbox actions
  app.post('/api/alerts/mark-all-read', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    account.alerts.forEach((a) => {
      a.read = true;
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, req.auth!.role) });
  });

  app.post('/api/alerts/clear-resolved', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    account.alerts = account.alerts.filter((a) => a.status !== 'resolved');
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  app.post('/api/alerts/:id/resolve', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const alert = account.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    alert.status = 'resolved';
    alert.read = true;
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Communication: Voice message, Pickup Person, Share 30-min Live Location
  app.post('/api/kids/:id/voice-message', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const text = String(req.body?.text || '').trim().slice(0, 120);
    if (!text) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    account.voiceMessages.unshift({
      id: `vm_${crypto.randomUUID().slice(0, 8)}`,
      kidId: kid.id,
      kidName: kid.name,
      text,
      sentAt: new Date().toISOString(),
      delivered: true,
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, req.auth!.role) });
  });

  app.post('/api/kids/:id/pickup', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const { personName, phone, relationship, codeWord, notifySchool } = req.body || {};
    if (!personName || !codeWord) {
      res.status(400).json({ error: 'Pickup person name and code word are required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    kid.todayPickup = {
      personName: String(personName).trim().slice(0, 50),
      phone: normalizePkPhone(String(phone || '+92 300 1112222')),
      relationship: String(relationship || 'Family').trim().slice(0, 30),
      codeWord: String(codeWord).trim().slice(0, 30),
      schoolNotifiedAt: notifySchool ? nowIso : undefined,
    };
    kid.timeline.push({
      id: `tl_${crypto.randomUUID().slice(0, 6)}`,
      timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      title: `Pickup Assigned: ${kid.todayPickup.personName}`,
      placeName: kid.school,
      type: 'pickup',
    });
    if (notifySchool) {
      account.alerts.unshift({
        id: `al_${crypto.randomUUID().slice(0, 8)}`,
        type: 'system',
        title: `School Notified for ${kid.name}'s Pickup`,
        message: `${kid.school} received pickup authorization for ${kid.todayPickup.personName} (Code Word: ${kid.todayPickup.codeWord}).`,
        kidId: kid.id,
        kidName: kid.name,
        locationName: kid.school,
        lat: kid.lat,
        lng: kid.lng,
        createdAt: nowIso,
        status: 'resolved',
        read: false,
      });
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  app.post('/api/kids/:id/share-link', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const kid = account.kids.find((k) => k.id === req.params.id);
    if (!kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const token = crypto.randomBytes(8).toString('hex');
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const link: ShareLocationLink = {
      token,
      kidId: kid.id,
      kidName: kid.name,
      createdAt,
      expiresAt,
      url: `${req.protocol}://${req.get('host')}/?share=${token}`,
    };
    account.shareLinks.unshift(link);
    account.shareLinks = account.shareLinks.slice(0, 8);
    db.shareTokenToAccountAndLink[token] = { accountId: account.id, kidId: kid.id, expiresAt };
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ link, state: toFamilyState(account, req.auth!.role) });
  });

  // Emergency Contacts CRUD
  app.post('/api/contacts', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const { name, phone, relationship, isPrimary } = req.body || {};
    if (!name || !phone) {
      res.status(400).json({ error: 'Contact name and Pakistan phone are required.' });
      return;
    }
    if (isPrimary) {
      account.contacts.forEach((c) => {
        c.isPrimary = false;
      });
    }
    account.contacts.push({
      id: `ec_${crypto.randomUUID().slice(0, 8)}`,
      name: String(name).trim().slice(0, 50),
      phone: normalizePkPhone(String(phone)),
      relationship: String(relationship || 'Relative').trim().slice(0, 30),
      isPrimary: Boolean(isPrimary),
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  app.delete('/api/contacts/:id', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    if (account.contacts.length <= 2) {
      res.status(400).json({ error: 'Minimum 2 emergency contacts are required for SOS escalation.' });
      return;
    }
    account.contacts = account.contacts.filter((c) => c.id !== req.params.id);
    if (!account.contacts.some((c) => c.isPrimary) && account.contacts[0]) {
      account.contacts[0].isPrimary = true;
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  // Settings, Notifications, Privacy, Subscription
  app.patch('/api/settings', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    const body = req.body || {};
    if (body.notifications) {
      account.profile.notifications = {
        ...account.profile.notifications,
        ...body.notifications,
      };
    }
    if ([7, 30, 90].includes(body.retentionDays)) {
      account.profile.retentionDays = body.retentionDays;
    }
    if (body.locationVisibility === 'parent_only' || body.locationVisibility === 'parent_and_guardians') {
      account.profile.locationVisibility = body.locationVisibility;
    }
    if (typeof body.twoFactorEnabled === 'boolean') {
      account.profile.twoFactorEnabled = body.twoFactorEnabled;
    }
    if (body.newPin && /^\d{4}$/.test(String(body.newPin))) {
      account.pinHash = hashSecret(String(body.newPin));
    }
    if (body.plan === 'free' || body.plan === 'plus') {
      account.profile.plan = body.plan;
      if (body.paymentMethod && ['jazzcash', 'easypaisa', 'card'].includes(body.paymentMethod)) {
        account.profile.paymentMethod = body.paymentMethod;
      }
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ state: toFamilyState(account, 'parent') });
  });

  app.get('/api/export', requireAuth, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.auth!.accountId];
    res.setHeader('Content-Disposition', 'attachment; filename="kinder-shield-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      brand: 'Kinder Shield — Powered by TechFinderHQ',
      data: toFamilyState(account, req.auth!.role),
    });
  });

  app.delete('/api/account', requireAuth, requireParentRole, (req: AuthedRequest, res: Response) => {
    const accountId = req.auth!.accountId;
    if (accountId === 'acc_syed_family' || accountId === 'acc_superadmin') {
      res.status(400).json({ error: 'System protected account cannot be deleted from user settings.' });
      return;
    }
    const account = db.accounts[accountId];
    if (account) {
      delete db.phoneToAccountId[normalizePkPhone(account.profile.phone)];
      delete db.emailToAccountId[account.profile.email.toLowerCase()];
      delete db.accounts[accountId];
      saveDatabase(db);
    }
    res.json({ deleted: true });
  });

  // ============================================================================
  // SUPER ADMINISTRATOR ROUTES — FULL EDIT ACCESS ACROSS ALL ACCOUNTS & DATA
  // ============================================================================
  app.get('/api/admin/overview', requireAuth, requireSuperAdminRole, (_req: AuthedRequest, res: Response) => {
    res.json(buildAdminOverview());
  });

  app.post('/api/admin/accounts', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const phone = normalizePkPhone(String(body.phone || '+92 300 0000000'));
    if (!name || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    if (db.emailToAccountId[email.toLowerCase()]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const isBot = Boolean(body.isBot);
    const id = isBot ? `acc_bot_${crypto.randomUUID().slice(0, 6)}` : `acc_${crypto.randomUUID().slice(0, 8)}`;
    const role: UserRole =
      body.role === 'guardian' || body.role === 'superadmin' ? body.role : 'parent';
    const portalPosition = isBot ? 'standard' : sanitizePortalPosition(body.portalPosition);
    const portalOnlyAccess =
      portalPosition !== 'standard' ? Boolean(body.portalOnlyAccess ?? true) : false;
    const plan: 'free' | 'plus' = body.plan === 'free' ? 'free' : 'plus';
    const userUsesOnly = isBot ? false : Boolean(body.userUsesOnly ?? true);
    const allowedTabs = sanitizeAllowedTabs(body.allowedTabs) || [...ALL_USER_TABS];
    const base = createDemoAccount();
    const created: StoredAccount = {
      ...base,
      id,
      passwordHash: hashSecret(String(body.password || (isBot ? crypto.randomBytes(12).toString('hex') : '1234'))),
      pinHash: hashSecret(String(body.pin || '1234')),
      profile: {
        ...base.profile,
        id,
        name: name.slice(0, 60),
        email,
        phone,
        relationship: String(
          body.relationship ||
            (portalPosition === 'hr'
              ? 'HR Staff'
              : portalPosition === 'finance'
              ? 'Finance Officer'
              : portalPosition === 'customer_support'
              ? 'Customer Support'
              : 'Parent')
        ).slice(0, 30),
        role,
        portalPosition,
        portalOnlyAccess,
        isBot,
        botScenario: isBot ? String(body.botScenario || 'Custom Admin Bot User').slice(0, 80) : undefined,
        suspended: false,
        userUsesOnly,
        allowedTabs,
        twoFactorEnabled: false,
        plan,
        createdAt: new Date().toISOString(),
      },
      kids: [],
      sosEvents: [],
      voiceMessages: [],
      shareLinks: [],
    };
    db.accounts[id] = created;
    db.emailToAccountId[email.toLowerCase()] = id;
    db.phoneToAccountId[phone] = id;
    saveDatabase(db);
    res.json({ accountId: id, overview: buildAdminOverview() });
  });

  // Admin: Bulk / Selective Removal for Selected People ("remove things" or accounts)
  app.post('/api/admin/accounts/bulk-remove', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const body = req.body || {};
    const accountIds: string[] = Array.isArray(body.accountIds)
      ? Array.from(
          new Set<string>(
            body.accountIds
              .map((id: unknown) => String(id).trim())
              .filter((id: string) => Boolean(id))
          )
        )
      : [];
    const target = String(body.target || '');
    const allowedTargets = new Set([
      'zones',
      'kids',
      'alerts',
      'contacts',
      'suspend',
      'activate',
      'delete_accounts',
    ]);
    if (accountIds.length === 0 || !allowedTargets.has(target)) {
      res.status(400).json({ error: 'Select at least one account and a valid removal/status action.' });
      return;
    }

    let affectedCount = 0;
    for (const id of accountIds) {
      const account = db.accounts[id];
      if (!account) continue;

      if (target === 'zones') {
        account.zones = [];
        affectedCount += 1;
        broadcastAccountUpdate(id);
      } else if (target === 'kids') {
        account.kids = [];
        account.zones.forEach((z) => {
          z.kidIds = [];
        });
        affectedCount += 1;
        broadcastAccountUpdate(id);
      } else if (target === 'alerts') {
        account.alerts = [];
        account.sosEvents = [];
        affectedCount += 1;
        broadcastAccountUpdate(id);
      } else if (target === 'contacts') {
        account.contacts = [];
        affectedCount += 1;
        broadcastAccountUpdate(id);
      } else if (target === 'suspend') {
        if (id === 'acc_superadmin') continue;
        account.profile.suspended = true;
        broadcastAccountUpdate(id);
        disconnectAccountClients(id);
        affectedCount += 1;
      } else if (target === 'activate') {
        account.profile.suspended = false;
        broadcastAccountUpdate(id);
        affectedCount += 1;
      } else if (target === 'delete_accounts') {
        if (id === 'acc_superadmin') continue;
        delete db.emailToAccountId[account.profile.email.toLowerCase()];
        delete db.phoneToAccountId[normalizePkPhone(account.profile.phone)];
        disconnectAccountClients(id);
        delete db.accounts[id];
        affectedCount += 1;
      }
    }

    if (affectedCount === 0 && (target === 'delete_accounts' || target === 'suspend')) {
      res.status(400).json({ error: 'Primary Super Administrator account cannot be suspended or deleted.' });
      return;
    }

    saveDatabase(db);
    res.json({ affectedCount, target, overview: buildAdminOverview() });
  });

  app.patch('/api/admin/accounts/:accountId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) {
      account.profile.name = body.name.trim().slice(0, 60);
    }
    if (typeof body.email === 'string' && body.email.includes('@')) {
      const nextEmail = body.email.trim();
      if (nextEmail.toLowerCase() !== account.profile.email.toLowerCase()) {
        delete db.emailToAccountId[account.profile.email.toLowerCase()];
        account.profile.email = nextEmail;
        db.emailToAccountId[nextEmail.toLowerCase()] = account.id;
      }
    }
    if (typeof body.phone === 'string' && body.phone.trim()) {
      const nextPhone = normalizePkPhone(body.phone);
      delete db.phoneToAccountId[normalizePkPhone(account.profile.phone)];
      account.profile.phone = nextPhone;
      db.phoneToAccountId[nextPhone] = account.id;
    }
    if (typeof body.relationship === 'string' && body.relationship.trim()) {
      account.profile.relationship = body.relationship.trim().slice(0, 30);
    }
    if (body.role === 'parent' || body.role === 'guardian' || body.role === 'superadmin') {
      account.profile.role = body.role;
    }
    if (body.plan === 'free' || body.plan === 'plus') {
      account.profile.plan = body.plan;
    }
    if ([7, 30, 90].includes(body.retentionDays)) {
      account.profile.retentionDays = body.retentionDays;
    }
    if (body.locationVisibility === 'parent_only' || body.locationVisibility === 'parent_and_guardians') {
      account.profile.locationVisibility = body.locationVisibility;
    }
    if (typeof body.twoFactorEnabled === 'boolean') {
      account.profile.twoFactorEnabled = body.twoFactorEnabled;
    }
    if (typeof body.suspended === 'boolean' && account.id !== 'acc_superadmin') {
      account.profile.suspended = body.suspended;
    }
    if (typeof body.userUsesOnly === 'boolean') {
      account.profile.userUsesOnly = body.userUsesOnly;
    }
    if (body.portalPosition !== undefined && account.id !== 'acc_superadmin') {
      const nextPos = sanitizePortalPosition(body.portalPosition);
      account.profile.portalPosition = nextPos;
      if (nextPos === 'standard') {
        account.profile.portalOnlyAccess = false;
      } else if (typeof body.portalOnlyAccess !== 'boolean') {
        account.profile.portalOnlyAccess = true;
      }
    }
    if (typeof body.portalOnlyAccess === 'boolean' && account.id !== 'acc_superadmin') {
      account.profile.portalOnlyAccess =
        (account.profile.portalPosition || 'standard') === 'standard' ? false : body.portalOnlyAccess;
    }
    if (Array.isArray(body.allowedTabs)) {
      account.profile.allowedTabs = sanitizeAllowedTabs(body.allowedTabs);
    }
    if (typeof body.isBot === 'boolean') {
      account.profile.isBot = body.isBot;
    }
    if (typeof body.botScenario === 'string') {
      account.profile.botScenario = body.botScenario.trim().slice(0, 80);
    }
    if (body.notifications) {
      account.profile.notifications = { ...account.profile.notifications, ...body.notifications };
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length >= 4) {
      account.passwordHash = hashSecret(body.newPassword);
    }
    if (typeof body.newPin === 'string' && /^\d{4}$/.test(body.newPin)) {
      account.pinHash = hashSecret(body.newPin);
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    if (account.profile.suspended) {
      disconnectAccountClients(account.id);
    }
    res.json({ overview: buildAdminOverview() });
  });

  app.delete('/api/admin/accounts/:accountId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const targetId = req.params.accountId;
    if (targetId === 'acc_superadmin') {
      res.status(400).json({ error: 'Cannot delete primary Super Administrator account.' });
      return;
    }
    const account = db.accounts[targetId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    delete db.emailToAccountId[account.profile.email.toLowerCase()];
    delete db.phoneToAccountId[normalizePkPhone(account.profile.phone)];
    disconnectAccountClients(targetId);
    delete db.accounts[targetId];
    saveDatabase(db);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: Add Kid + Chip to ANY account (bypasses free limits)
  app.post('/api/admin/accounts/:accountId/kids', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = req.body || {};
    const chipId = String(body.chipId || `KS-${Math.floor(100000 + Math.random() * 899999)}`).trim().toUpperCase();
    if (!isValidChipId(chipId)) {
      res.status(400).json({ error: 'Chip ID must match KS-XXXXXX.' });
      return;
    }
    const homeZone = account.zones[0];
    const startLat = Number(body.lat ?? homeZone?.lat ?? 34.1688);
    const startLng = Number(body.lng ?? homeZone?.lng ?? 73.2215);
    const kidId = `kid_${crypto.randomUUID().slice(0, 8)}`;
    const newKid: Kid = {
      id: kidId,
      name: String(body.name || 'New Child').trim().slice(0, 40),
      age: Math.max(1, Math.min(18, Number(body.age || 7))),
      gender: body.gender === 'Boy' ? 'Boy' : 'Girl',
      photoUrl: String(body.photoUrl || ''),
      pinColor:
        typeof body.pinColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.pinColor.trim())
          ? body.pinColor.trim().toUpperCase()
          : undefined,
      school: String(body.school || 'Beacon High School').trim().slice(0, 80),
      className: String(body.className || 'Grade 2').trim().slice(0, 40),
      bloodGroup: String(body.bloodGroup || 'O+').trim().slice(0, 10),
      allergies: String(body.allergies || 'None').trim().slice(0, 80),
      pickupPersons: [account.profile.name],
      deviceId: `dev_${chipId.toLowerCase()}`,
      chipId,
      deviceType: ['watch', 'bracelet', 'pony_clip'].includes(body.deviceType) ? body.deviceType : 'watch',
      status: ['safe', 'moving', 'outside_zone', 'sos', 'low_battery'].includes(body.status) ? body.status : 'safe',
      statusLabel: String(body.statusLabel || 'At Home').slice(0, 30),
      currentPlace: String(body.currentPlace || homeZone?.name || 'Home').slice(0, 80),
      lat: startLat,
      lng: startLng,
      speedKmh: Number(body.speedKmh ?? 0),
      gpsAccuracyM: Number(body.gpsAccuracyM ?? 4),
      etaLabel: String(body.etaLabel || 'Inside Safe Zone').slice(0, 40),
      batteryPct: Math.max(0, Math.min(100, Number(body.batteryPct ?? 95))),
      batteryHealthPct: Math.max(0, Math.min(100, Number(body.batteryHealthPct ?? 99))),
      signalBars: ([1, 2, 3, 4].includes(Number(body.signalBars)) ? Number(body.signalBars) : 4) as 1 | 2 | 3 | 4,
      firmwareVersion: String(body.firmwareVersion || 'v2.4.1').slice(0, 20),
      lastSyncAt: new Date().toISOString(),
      stepsToday: Number(body.stepsToday ?? 500),
      distanceKmToday: Number(body.distanceKmToday ?? 0.4),
      zonesVisitedToday: 1,
      todayRoute: [{ lat: startLat, lng: startLng, timestamp: new Date().toISOString(), speedKmh: 0, placeName: homeZone?.name || 'Home' }],
      timeline: [{ id: `tl_${crypto.randomUUID().slice(0, 6)}`, timeLabel: 'Now', title: 'Added by Super Admin', placeName: homeZone?.name || 'Home', type: 'arrived' }],
    };
    account.kids.push(newKid);
    account.zones.forEach((z) => {
      if (!z.kidIds.includes(kidId)) z.kidIds.push(kidId);
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: Edit ANY Kid & Chip telemetry/specs on ANY account
  app.patch('/api/admin/accounts/:accountId/kids/:kidId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const kid = account?.kids.find((k) => k.id === req.params.kidId);
    if (!account || !kid) {
      res.status(404).json({ error: 'Kid not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) kid.name = body.name.trim().slice(0, 40);
    if (body.age !== undefined) kid.age = Math.max(1, Math.min(18, Number(body.age)));
    if (body.gender === 'Boy' || body.gender === 'Girl') kid.gender = body.gender;
    if (typeof body.school === 'string') kid.school = body.school.trim().slice(0, 80);
    if (typeof body.className === 'string') kid.className = body.className.trim().slice(0, 40);
    if (typeof body.bloodGroup === 'string') kid.bloodGroup = body.bloodGroup.trim().slice(0, 10);
    if (typeof body.allergies === 'string') kid.allergies = body.allergies.trim().slice(0, 80);
    if (typeof body.chipId === 'string' && isValidChipId(body.chipId)) {
      kid.chipId = body.chipId.trim().toUpperCase();
      kid.deviceId = `dev_${kid.chipId.toLowerCase()}`;
    }
    if (body.deviceType && ['watch', 'bracelet', 'pony_clip'].includes(body.deviceType)) {
      kid.deviceType = body.deviceType;
    }
    if (body.status && ['safe', 'moving', 'outside_zone', 'sos', 'low_battery'].includes(body.status)) {
      kid.status = body.status;
    }
    if (typeof body.statusLabel === 'string') kid.statusLabel = body.statusLabel.trim().slice(0, 40);
    if (typeof body.currentPlace === 'string') kid.currentPlace = body.currentPlace.trim().slice(0, 80);
    if (typeof body.batteryPct === 'number') kid.batteryPct = Math.max(0, Math.min(100, body.batteryPct));
    if (typeof body.batteryHealthPct === 'number') kid.batteryHealthPct = Math.max(0, Math.min(100, body.batteryHealthPct));
    if ([1, 2, 3, 4].includes(Number(body.signalBars))) kid.signalBars = Number(body.signalBars) as 1 | 2 | 3 | 4;
    if (typeof body.firmwareVersion === 'string') kid.firmwareVersion = body.firmwareVersion.trim().slice(0, 20);
    if (typeof body.lat === 'number' && Number.isFinite(body.lat)) kid.lat = body.lat;
    if (typeof body.lng === 'number' && Number.isFinite(body.lng)) kid.lng = body.lng;
    if (typeof body.speedKmh === 'number' && Number.isFinite(body.speedKmh)) kid.speedKmh = body.speedKmh;
    if (typeof body.gpsAccuracyM === 'number' && Number.isFinite(body.gpsAccuracyM)) kid.gpsAccuracyM = body.gpsAccuracyM;
    if (typeof body.stepsToday === 'number' && Number.isFinite(body.stepsToday)) kid.stepsToday = body.stepsToday;
    if (typeof body.distanceKmToday === 'number' && Number.isFinite(body.distanceKmToday)) kid.distanceKmToday = body.distanceKmToday;
    if (body.pinColor === '' || body.pinColor === null) {
      kid.pinColor = undefined;
    } else if (
      typeof body.pinColor === 'string' &&
      /^#[0-9A-Fa-f]{6}$/.test(body.pinColor.trim())
    ) {
      kid.pinColor = body.pinColor.trim().toUpperCase();
    }
    kid.lastSyncAt = new Date().toISOString();
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.delete('/api/admin/accounts/:accountId/kids/:kidId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    account.kids = account.kids.filter((k) => k.id !== req.params.kidId);
    account.zones.forEach((z) => {
      z.kidIds = z.kidIds.filter((id) => id !== req.params.kidId);
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: Zones CRUD on ANY account
  app.post('/api/admin/accounts/:accountId/zones', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = req.body || {};
    const validKidIds = new Set(account.kids.map((k) => k.id));
    const requestedKidIds = Array.isArray(body.kidIds)
      ? body.kidIds.map(String).filter((id: string) => validKidIds.has(id))
      : account.kids.map((k) => k.id);
    const newZone: SafeZone = {
      id: `zone_${crypto.randomUUID().slice(0, 8)}`,
      name: String(body.name || 'New Safe Zone').trim().slice(0, 60),
      areaName: typeof body.areaName === 'string' && body.areaName.trim()
        ? body.areaName.trim().slice(0, 80)
        : undefined,
      presetType: ['home', 'school', 'park', 'masjid', 'grandma', 'custom'].includes(body.presetType) ? body.presetType : 'custom',
      address: String(body.address || 'Abbottabad').trim().slice(0, 140),
      lat: Number.isFinite(Number(body.lat)) ? Number(body.lat) : 34.1705,
      lng: Number.isFinite(Number(body.lng)) ? Number(body.lng) : 73.2245,
      radiusM: Math.max(50, Math.min(500, Number(body.radiusM || 160))),
      kidIds: requestedKidIds,
      alertOnEnter: Boolean(body.alertOnEnter ?? true),
      alertOnLeave: Boolean(body.alertOnLeave ?? true),
      schoolHoursOnly: Boolean(body.schoolHoursOnly ?? false),
      schoolHoursRange: String(body.schoolHoursRange || '07:30 - 14:30').slice(0, 25),
    };
    account.zones.push(newZone);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.patch('/api/admin/accounts/:accountId/zones/:zoneId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const zone = account?.zones.find((z) => z.id === req.params.zoneId);
    if (!account || !zone) {
      res.status(404).json({ error: 'Safe zone not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) zone.name = body.name.trim().slice(0, 60);
    if (typeof body.areaName === 'string') {
      zone.areaName = body.areaName.trim() ? body.areaName.trim().slice(0, 80) : undefined;
    }
    if (typeof body.address === 'string' && body.address.trim()) zone.address = body.address.trim().slice(0, 140);
    if (['home', 'school', 'park', 'masjid', 'grandma', 'custom'].includes(body.presetType)) zone.presetType = body.presetType;
    if (typeof body.radiusM === 'number') zone.radiusM = Math.max(50, Math.min(500, body.radiusM));
    if (typeof body.lat === 'number' && Number.isFinite(body.lat)) zone.lat = body.lat;
    if (typeof body.lng === 'number' && Number.isFinite(body.lng)) zone.lng = body.lng;
    if (typeof body.alertOnEnter === 'boolean') zone.alertOnEnter = body.alertOnEnter;
    if (typeof body.alertOnLeave === 'boolean') zone.alertOnLeave = body.alertOnLeave;
    if (typeof body.schoolHoursOnly === 'boolean') zone.schoolHoursOnly = body.schoolHoursOnly;
    if (typeof body.schoolHoursRange === 'string') zone.schoolHoursRange = body.schoolHoursRange.slice(0, 25);
    if (Array.isArray(body.kidIds)) {
      const validKidIds = new Set(account.kids.map((k) => k.id));
      zone.kidIds = body.kidIds.map(String).filter((id: string) => validKidIds.has(id));
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.delete('/api/admin/accounts/:accountId/zones/:zoneId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    account.zones = account.zones.filter((z) => z.id !== req.params.zoneId);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: Contacts CRUD on ANY account
  app.post('/api/admin/accounts/:accountId/contacts', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const { name, phone, relationship, isPrimary } = req.body || {};
    if (!name || !phone) {
      res.status(400).json({ error: 'Name and phone are required.' });
      return;
    }
    if (isPrimary) account.contacts.forEach((c) => { c.isPrimary = false; });
    account.contacts.push({
      id: `ec_${crypto.randomUUID().slice(0, 8)}`,
      name: String(name).trim().slice(0, 50),
      phone: normalizePkPhone(String(phone)),
      relationship: String(relationship || 'Relative').trim().slice(0, 30),
      isPrimary: Boolean(isPrimary),
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.patch('/api/admin/accounts/:accountId/contacts/:contactId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const contact = account?.contacts.find((c) => c.id === req.params.contactId);
    if (!account || !contact) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) contact.name = body.name.trim().slice(0, 50);
    if (typeof body.phone === 'string' && body.phone.trim()) contact.phone = normalizePkPhone(body.phone);
    if (typeof body.relationship === 'string') contact.relationship = body.relationship.trim().slice(0, 30);
    if (typeof body.isPrimary === 'boolean') {
      if (body.isPrimary) account.contacts.forEach((c) => { c.isPrimary = false; });
      contact.isPrimary = body.isPrimary;
    }
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.delete('/api/admin/accounts/:accountId/contacts/:contactId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    account.contacts = account.contacts.filter((c) => c.id !== req.params.contactId);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: SOS Trigger / Force Resolve (no PIN needed) & Alerts Edit/Delete
  app.post('/api/admin/accounts/:accountId/sos/trigger', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const kid = account?.kids.find((k) => k.id === req.body?.kidId) || account?.kids[0];
    if (!account || !kid) {
      res.status(404).json({ error: 'Target kid not found.' });
      return;
    }
    triggerSOSForKid(account, kid, req.body?.triggerType === 'fall_detection' ? 'fall_detection' : 'button_3s');
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.post('/api/admin/accounts/:accountId/sos/:sosId/resolve', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const sos = account?.sosEvents.find((s) => s.id === req.params.sosId);
    if (!account || !sos) {
      res.status(404).json({ error: 'SOS event not found.' });
      return;
    }
    const falseAlarm = Boolean(req.body?.falseAlarm);
    sos.status = falseAlarm ? 'false_alarm' : 'resolved';
    sos.resolvedAt = new Date().toISOString();
    sos.resolvedBy = 'Super Administrator (Override)';
    sos.escalationLog.push({
      id: `esc_${crypto.randomUUID().slice(0, 6)}`,
      timeLabel: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      title: `Resolved via Super Administrator Override`,
      channel: 'Push',
      status: 'completed',
    });
    const kid = account.kids.find((k) => k.id === sos.kidId);
    if (kid) {
      kid.status = 'safe';
      evaluateGeofencesForKid(account, kid);
    }
    account.alerts.forEach((a) => {
      if (a.type === 'sos' && a.kidId === sos.kidId && a.status === 'active') {
        a.status = 'resolved';
        a.read = true;
      }
    });
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.patch('/api/admin/accounts/:accountId/alerts/:alertId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    const alert = account?.alerts.find((a) => a.id === req.params.alertId);
    if (!account || !alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.title === 'string') alert.title = body.title.trim().slice(0, 120);
    if (typeof body.message === 'string') alert.message = body.message.trim().slice(0, 240);
    if (body.status === 'active' || body.status === 'resolved') alert.status = body.status;
    if (typeof body.read === 'boolean') alert.read = body.read;
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  app.delete('/api/admin/accounts/:accountId/alerts/:alertId', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.accountId];
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    account.alerts = account.alerts.filter((a) => a.id !== req.params.alertId);
    saveDatabase(db);
    broadcastAccountUpdate(account.id);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: System-Wide Broadcast Alert
  app.post('/api/admin/broadcast', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const message = String(req.body?.message || '').trim().slice(0, 240);
    const targetAccountId = String(req.body?.targetAccountId || 'all');
    if (!title || !message) {
      res.status(400).json({ error: 'Broadcast title and message are required.' });
      return;
    }
    const targets = targetAccountId === 'all'
      ? Object.values(db.accounts)
      : db.accounts[targetAccountId] ? [db.accounts[targetAccountId]] : [];
    const nowIso = new Date().toISOString();
    targets.forEach((acc) => {
      acc.alerts.unshift({
        id: `al_${crypto.randomUUID().slice(0, 8)}`,
        type: 'system',
        title,
        message,
        kidId: acc.kids[0]?.id || '',
        kidName: 'System Broadcast',
        locationName: 'Kinder Shield HQ',
        lat: acc.kids[0]?.lat ?? 34.1688,
        lng: acc.kids[0]?.lng ?? 73.2215,
        createdAt: nowIso,
        status: 'active',
        read: false,
      });
      broadcastAccountUpdate(acc.id);
    });
    saveDatabase(db);
    res.json({ sentCount: targets.length, overview: buildAdminOverview() });
  });

  // Admin: List All Bots inside Super Administrator Console
  app.get('/api/admin/bots', requireAuth, requireSuperAdminRole, (_req: AuthedRequest, res: Response) => {
    const bots: BotDirectoryItem[] = Object.values(db.accounts)
      .filter((a) => a.profile.isBot)
      .map((a) => {
        const primaryKid = a.kids[0];
        const cityMatch = a.zones[0]?.name.match(/\(([^)]+)\)/);
        return {
          id: a.id,
          name: a.profile.name,
          email: a.profile.email,
          phone: a.profile.phone,
          role: a.profile.role,
          city: cityMatch ? cityMatch[1] : 'Pakistan',
          botScenario: a.profile.botScenario || 'Live Telemetry Test Bot',
          kidsCount: a.kids.length,
          primaryChipId: primaryKid?.chipId || 'KS-000000',
          statusSummary: primaryKid ? `${primaryKid.name}: ${primaryKid.statusLabel}` : 'Idle',
        };
      });
    res.json({ bots });
  });

  // Admin: Launch / Open a Bot Workspace from Super Administrator Console
  app.post('/api/admin/bots/:botId/login', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.botId];
    if (!account || !account.profile.isBot) {
      res.status(404).json({ error: 'Bot user not found.' });
      return;
    }
    const role: UserRole = account.profile.role === 'guardian' ? 'guardian' : 'parent';
    const token = signToken({
      accountId: account.id,
      role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(account, role) });
  });

  // Admin: Simulate Live Telemetry Tick for ONE Bot User
  app.post('/api/admin/bots/:botId/simulate', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const account = db.accounts[req.params.botId];
    if (!account || !account.profile.isBot) {
      res.status(404).json({ error: 'Bot user not found.' });
      return;
    }
    if (!account.profile.suspended) {
      touchAccountActivity(account.id);
    }
    account.kids.forEach((kid) => {
      if (kid.status !== 'sos') {
        kid.lat = Number((kid.lat + (Math.random() - 0.5) * 0.0014).toFixed(6));
        kid.lng = Number((kid.lng + (Math.random() - 0.5) * 0.0014).toFixed(6));
        kid.stepsToday += 150 + Math.floor(Math.random() * 200);
        kid.distanceKmToday = Number((kid.distanceKmToday + 0.1).toFixed(1));
        kid.lastSyncAt = new Date().toISOString();
      }
    });
    broadcastAccountUpdate(account.id);
    saveDatabase(db);
    res.json({ overview: buildAdminOverview() });
  });

  // Admin: Simulate Live Telemetry Tick Across All 6+ Bot Users
  app.post('/api/admin/bots/simulate-tick', requireAuth, requireSuperAdminRole, (_req: AuthedRequest, res: Response) => {
    let botsUpdated = 0;
    Object.values(db.accounts).forEach((acc) => {
      if (!acc.profile.isBot) return;
      botsUpdated += 1;
      if (!acc.profile.suspended) {
        touchAccountActivity(acc.id);
      }
      acc.kids.forEach((kid) => {
        if (kid.status !== 'sos') {
          kid.lat = Number((kid.lat + (Math.random() - 0.5) * 0.0012).toFixed(6));
          kid.lng = Number((kid.lng + (Math.random() - 0.5) * 0.0012).toFixed(6));
          kid.stepsToday += 120 + Math.floor(Math.random() * 180);
          kid.distanceKmToday = Number((kid.distanceKmToday + 0.1).toFixed(1));
          kid.lastSyncAt = new Date().toISOString();
        }
      });
      broadcastAccountUpdate(acc.id);
    });
    saveDatabase(db);
    res.json({ botsUpdated, overview: buildAdminOverview() });
  });

  // Admin: Impersonate / Open Any Account Workspace
  app.post('/api/admin/accounts/:accountId/impersonate', requireAuth, requireSuperAdminRole, (req: AuthedRequest, res: Response) => {
    const target = db.accounts[req.params.accountId];
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!target.profile.suspended) {
      touchAccountActivity(target.id);
    }
    const role: UserRole = target.profile.role === 'guardian' ? 'guardian' : target.id === 'acc_superadmin' ? 'superadmin' : 'parent';
    const token = signToken({
      accountId: target.id,
      role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    res.json({ token, state: toFamilyState(target, role) });
  });

  // ============================================================================
  // DEPARTMENT PORTAL ROUTES (HR, FINANCE, CUSTOMER SUPPORT — PORTAL ONLY ACCESS)
  // ============================================================================
  function buildPortalData(position: PortalPosition): PortalDataPayload {
    const now = Date.now();
    const isAccountOnline = (acc: StoredAccount) => {
      const activeConnections = sseClients.get(acc.id)?.size || 0;
      const lastSeenMs = accountActivityMap.get(acc.id);
      return (
        !acc.profile.suspended &&
        (activeConnections > 0 || (lastSeenMs !== undefined && now - lastSeenMs < 120_000))
      );
    };

    if (position === 'hr') {
      const metaMap = db.hrStaffMeta || {};
      const staff = Object.values(db.accounts).map((acc) => {
        const meta = metaMap[acc.id];
        return {
          accountId: acc.id,
          name: acc.profile.name,
          email: acc.profile.email,
          phone: acc.profile.phone,
          role: acc.profile.role,
          portalPosition: acc.profile.portalPosition || 'standard',
          isBot: Boolean(acc.profile.isBot),
          isOnline: isAccountOnline(acc),
          suspended: Boolean(acc.profile.suspended),
          shiftLabel: meta?.shiftLabel || 'Morning (09:00 - 17:00)',
          onboardingStatus: meta?.onboardingStatus || 'active',
          note: meta?.note || '',
          updatedAt: meta?.updatedAt,
        };
      });
      const onlineCount = staff.filter((s) => s.isOnline).length;
      const departmentStaffCount = staff.filter((s) => s.portalPosition !== 'standard').length;
      return {
        position: 'hr',
        hrSummary: {
          totalUsers: staff.length,
          onlineCount,
          downCount: staff.length - onlineCount,
          departmentStaffCount,
          staff,
        },
      };
    }

    if (position === 'finance') {
      const accounts = Object.values(db.accounts)
        .filter((acc) => acc.id !== 'acc_superadmin')
        .map((acc) => ({
          accountId: acc.id,
          name: acc.profile.name,
          email: acc.profile.email,
          plan: acc.profile.plan,
          paymentMethod: acc.profile.paymentMethod ?? null,
          monthlyPkr: acc.profile.plan === 'plus' ? 499 : 0,
          kidsCount: acc.kids.length,
          zonesCount: acc.zones.length,
          isOnline: isAccountOnline(acc),
          suspended: Boolean(acc.profile.suspended),
        }));
      const ledger = db.financeLedger || [];
      return {
        position: 'finance',
        financeSummary: {
          totalPlusAccounts: accounts.filter((a) => a.plan === 'plus').length,
          totalFreeAccounts: accounts.filter((a) => a.plan === 'free').length,
          monthlyRecurringPkr: accounts.reduce((sum, a) => sum + a.monthlyPkr, 0),
          paidTotalPkr: ledger
            .filter((l) => l.status === 'paid')
            .reduce((sum, l) => sum + l.amountPkr, 0),
          pendingTotalPkr: ledger
            .filter((l) => l.status === 'pending')
            .reduce((sum, l) => sum + l.amountPkr, 0),
          accounts,
          ledger,
        },
      };
    }

    // Customer Support Portal
    const devices = Object.values(db.accounts).flatMap((acc) =>
      acc.kids.map((kid) => ({
        accountId: acc.id,
        accountName: acc.profile.name,
        phone: acc.profile.phone,
        kidId: kid.id,
        kidName: kid.name,
        chipId: kid.chipId,
        deviceType: kid.deviceType,
        status: kid.status,
        statusLabel: kid.statusLabel,
        batteryPct: kid.batteryPct,
        signalBars: kid.signalBars,
        firmwareVersion: kid.firmwareVersion,
        lastSyncAt: kid.lastSyncAt,
      }))
    );
    const activeAlerts = Object.values(db.accounts).flatMap((acc) =>
      acc.alerts
        .filter((a) => a.status === 'active')
        .map((a) => ({
          ...a,
          accountId: acc.id,
          accountName: acc.profile.name,
        }))
    );
    const tickets = db.supportTickets || [];
    return {
      position: 'customer_support',
      supportSummary: {
        openTickets: tickets.filter((t) => t.status !== 'resolved').length,
        activeSosCount: Object.values(db.accounts).reduce(
          (sum, acc) => sum + acc.sosEvents.filter((s) => s.status === 'active').length,
          0
        ),
        lowBatteryCount: devices.filter((d) => d.batteryPct < 20).length,
        totalDevices: devices.length,
        tickets,
        devices,
        activeAlerts,
      },
    };
  }

  function resolveAuthorizedPortalPosition(
    req: AuthedRequest,
    required?: PortalPosition
  ): PortalPosition | null {
    const account = db.accounts[req.auth!.accountId];
    if (!account) return null;
    if (req.auth!.role === 'superadmin') {
      const requested = sanitizePortalPosition(req.query.position || req.body?.position);
      if (required) return required;
      return requested === 'standard' ? 'hr' : requested;
    }
    const assigned = account.profile.portalPosition || 'standard';
    if (assigned === 'standard') return null;
    if (required && assigned !== required) return null;
    return assigned;
  }

  app.get('/api/portal/data', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req);
    if (!position) {
      res.status(403).json({ error: 'Department Portal position required.' });
      return;
    }
    res.json(buildPortalData(position));
  });

  app.post('/api/portal/hr/update', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'hr');
    if (!position) {
      res.status(403).json({ error: 'HR Portal access required.' });
      return;
    }
    const accountId = String(req.body?.accountId || '').trim();
    if (!accountId || !db.accounts[accountId]) {
      res.status(404).json({ error: 'Staff or user account not found.' });
      return;
    }
    const onboardingStatus = ['active', 'onboarding', 'on_leave'].includes(req.body?.onboardingStatus)
      ? (req.body.onboardingStatus as HrStaffRecord['onboardingStatus'])
      : 'active';
    db.hrStaffMeta = db.hrStaffMeta || {};
    db.hrStaffMeta[accountId] = {
      shiftLabel: String(req.body?.shiftLabel || 'Morning (09:00 - 17:00)').trim().slice(0, 50),
      onboardingStatus,
      note: String(req.body?.note || '').trim().slice(0, 200),
      updatedAt: new Date().toISOString(),
    };
    saveDatabase(db);
    res.json(buildPortalData('hr'));
  });

  app.post('/api/portal/finance/ledger', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'finance');
    if (!position) {
      res.status(403).json({ error: 'Finance Portal access required.' });
      return;
    }
    const accountId = String(req.body?.accountId || '').trim();
    const targetAcc = db.accounts[accountId];
    if (!targetAcc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const amountPkr = Math.max(0, Math.min(100000, Number(req.body?.amountPkr ?? 499)));
    const method: FinanceLedgerEntry['method'] = ['jazzcash', 'easypaisa', 'card', 'invoice'].includes(
      req.body?.method
    )
      ? req.body.method
      : 'jazzcash';
    const status: FinanceLedgerEntry['status'] = ['paid', 'pending', 'refunded'].includes(
      req.body?.status
    )
      ? req.body.status
      : 'paid';
    if (req.body?.nextPlan === 'free' || req.body?.nextPlan === 'plus') {
      targetAcc.profile.plan = req.body.nextPlan;
      if (method !== 'invoice') {
        targetAcc.profile.paymentMethod = method;
      }
      broadcastAccountUpdate(targetAcc.id);
    }
    db.financeLedger = db.financeLedger || [];
    db.financeLedger.unshift({
      id: `fin_${crypto.randomUUID().slice(0, 8)}`,
      accountId: targetAcc.id,
      accountName: targetAcc.profile.name,
      amountPkr,
      method,
      status,
      note: String(req.body?.note || 'Subscription billing entry').trim().slice(0, 140),
      createdAt: new Date().toISOString(),
    });
    saveDatabase(db);
    res.json(buildPortalData('finance'));
  });

  app.patch('/api/portal/finance/ledger/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'finance');
    if (!position) {
      res.status(403).json({ error: 'Finance Portal access required.' });
      return;
    }
    const entry = (db.financeLedger || []).find((l) => l.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Ledger record not found.' });
      return;
    }
    if (['paid', 'pending', 'refunded'].includes(req.body?.status)) {
      entry.status = req.body.status;
    }
    saveDatabase(db);
    res.json(buildPortalData('finance'));
  });

  app.post('/api/portal/support/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'customer_support');
    if (!position) {
      res.status(403).json({ error: 'Customer Support Portal access required.' });
      return;
    }
    const accountId = String(req.body?.accountId || '').trim();
    const targetAcc = db.accounts[accountId];
    if (!targetAcc) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }
    const subject = String(req.body?.subject || '').trim();
    if (!subject) {
      res.status(400).json({ error: 'Ticket subject is required.' });
      return;
    }
    const priority: SupportTicketItem['priority'] = ['normal', 'high', 'urgent'].includes(
      req.body?.priority
    )
      ? req.body.priority
      : 'normal';
    const matchingKid = targetAcc.kids.find((k) => k.chipId === req.body?.chipId) || targetAcc.kids[0];
    const nowIso = new Date().toISOString();
    db.supportTickets = db.supportTickets || [];
    db.supportTickets.unshift({
      id: `sup_${crypto.randomUUID().slice(0, 8)}`,
      accountId: targetAcc.id,
      accountName: targetAcc.profile.name,
      kidName: matchingKid?.name || 'General Account',
      chipId: String(req.body?.chipId || matchingKid?.chipId || 'KS-000000').slice(0, 20),
      subject: subject.slice(0, 140),
      priority,
      status: 'open',
      resolutionNote: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    saveDatabase(db);
    res.json(buildPortalData('customer_support'));
  });

  app.patch('/api/portal/support/tickets/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'customer_support');
    if (!position) {
      res.status(403).json({ error: 'Customer Support Portal access required.' });
      return;
    }
    const ticket = (db.supportTickets || []).find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (['open', 'in_progress', 'resolved'].includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (typeof req.body?.resolutionNote === 'string') {
      ticket.resolutionNote = req.body.resolutionNote.trim().slice(0, 200);
    }
    ticket.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(buildPortalData('customer_support'));
  });

  app.post('/api/portal/support/alerts/:accountId/:alertId/resolve', requireAuth, (req: AuthedRequest, res: Response) => {
    const position = resolveAuthorizedPortalPosition(req, 'customer_support');
    if (!position) {
      res.status(403).json({ error: 'Customer Support Portal access required.' });
      return;
    }
    const targetAcc = db.accounts[req.params.accountId];
    const alert = targetAcc?.alerts.find((a) => a.id === req.params.alertId);
    if (!targetAcc || !alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    alert.status = 'resolved';
    alert.read = true;
    saveDatabase(db);
    broadcastAccountUpdate(targetAcc.id);
    res.json(buildPortalData('customer_support'));
  });

  // Periodic live chip telemetry heartbeat (every 15 seconds)
  setInterval(() => {
    let changed = false;
    for (const account of Object.values(db.accounts)) {
      if (sseClients.get(account.id)?.size) {
        for (const kid of account.kids) {
          if (kid.status !== 'sos') {
            // Subtle micro-jitter to simulate live GPS updates every 15s
            const jitterLat = (Math.random() - 0.5) * 0.00012;
            const jitterLng = (Math.random() - 0.5) * 0.00012;
            kid.lat = Number((kid.lat + jitterLat).toFixed(6));
            kid.lng = Number((kid.lng + jitterLng).toFixed(6));
            kid.lastSyncAt = new Date().toISOString();
            kid.stepsToday += Math.floor(Math.random() * 12);
            changed = true;
          }
        }
        broadcastAccountUpdate(account.id);
      }
    }
    if (changed) saveDatabase(db);
  }, 15000);

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kinder Shield server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
