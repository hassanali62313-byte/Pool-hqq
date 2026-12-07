import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Bot,
  Briefcase,
  CheckSquare,
  Cpu,
  DollarSign,
  Edit3,
  ExternalLink,
  KeyRound,
  MapPin,
  Megaphone,
  Navigation,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  AdminAccountBundle,
  AdminOverviewPayload,
  AlertItem,
  DeviceType,
  EmergencyContact,
  FamilyStatePayload,
  Kid,
  KidStatus,
  PortalPosition,
  SafeZone,
  UserRole,
  UserTabKey,
} from '../types';
import { DepartmentPortalView } from './DepartmentPortalView';
import { MonetagAds } from './MonetagAds';
import { ZoneAreaMap, formatZoneAreaStats } from './ZoneAreaMap';

const PORTAL_POSITION_OPTIONS: Array<{ value: PortalPosition; label: string; badge: string }> = [
  { value: 'standard', label: 'Standard Family User (App)', badge: 'STANDARD' },
  { value: 'hr', label: 'HR — Only Access HR Portal', badge: 'HR PORTAL' },
  { value: 'finance', label: 'Finance — Only Access Finance Portal', badge: 'FINANCE PORTAL' },
  {
    value: 'customer_support',
    label: 'Customer Support — Only Access Support Portal',
    badge: 'SUPPORT PORTAL',
  },
];

const USER_USES_OPTIONS: Array<{ key: UserTabKey; label: string; desc: string }> = [
  { key: 'dashboard', label: 'Overview', desc: 'Kids list, stats & quick actions' },
  { key: 'map', label: 'Live Map', desc: 'GPS pins, routes & 30m share link' },
  { key: 'zones', label: 'Safe Zones', desc: 'Geofence zones & boundary rules' },
  { key: 'alerts', label: 'Alerts', desc: 'SOS, zone & battery notifications' },
  { key: 'reports', label: 'Reports', desc: 'Weekly safety & steps reports' },
  { key: 'settings', label: 'Settings', desc: 'Devices, contacts & subscription' },
  { key: 'coppa', label: 'COPPA & Terms', desc: 'Child privacy & legal terms' },
];

const DEFAULT_USER_TABS: UserTabKey[] = USER_USES_OPTIONS.map((o) => o.key);

interface SuperAdminViewProps {
  token: string;
  onRefreshParentState: () => Promise<void>;
  onImpersonateAccount: (newToken: string, newState: FamilyStatePayload) => void;
  onShowToast: (msg: string) => void;
}

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({
  token,
  onRefreshParentState,
  onImpersonateAccount,
  onShowToast,
}) => {
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [monetagZoneId, setMonetagZoneId] = useState('zone_ks_98214');
  const [monetagBannerEnabled, setMonetagBannerEnabled] = useState(true);
  const [monetagInterstitialEnabled, setMonetagInterstitialEnabled] = useState(true);
  const [monetagPopunderEnabled, setMonetagPopunderEnabled] = useState(true);

  const [workspaceMode, setWorkspaceMode] = useState<
    'users_access' | 'accounts' | 'create_user' | 'portals' | 'monetag_ads' | 'bots' | 'zones'
  >('users_access');
  const [previewPortalPos, setPreviewPortalPos] = useState<Exclude<PortalPosition, 'standard'>>('hr');
  const [filter, setFilter] = useState<'all' | 'online' | 'down' | 'portal_staff' | 'bots' | 'families'>('all');
  const [search, setSearch] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('acc_hassan_family');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [subTab, setSubTab] = useState<'profile' | 'kids' | 'zones' | 'contacts' | 'alerts'>(
    'profile'
  );

  // Top Drawers
  const [showCreateAccount, setShowCreateAccount] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);

  // Create User / Bot Account Form
  const [newAccName, setNewAccName] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccPhone, setNewAccPhone] = useState('+92 300 7770001');
  const [newAccRel, setNewAccRel] = useState('Parent');
  const [newAccRole, setNewAccRole] = useState<UserRole>('parent');
  const [newAccPosition, setNewAccPosition] = useState<PortalPosition>('standard');
  const [newAccPortalOnly, setNewAccPortalOnly] = useState(true);
  const [newAccPlan, setNewAccPlan] = useState<'free' | 'plus'>('plus');
  const [newAccIsBot, setNewAccIsBot] = useState(false);
  const [newAccBotScenario, setNewAccBotScenario] = useState('Custom Bot Test Scenario');
  const [newAccPassword, setNewAccPassword] = useState('1234');
  const [newAccPin, setNewAccPin] = useState('1234');
  const [newAccUserUsesOnly, setNewAccUserUsesOnly] = useState(true);
  const [newAccAllowedTabs, setNewAccAllowedTabs] = useState<UserTabKey[]>([...DEFAULT_USER_TABS]);

  // Broadcast Form
  const [bcTitle, setBcTitle] = useState('Kinder Shield Safety Notice');
  const [bcMessage, setBcMessage] = useState(
    'Firmware check complete. All GPS & 4G LTE-M chips operating normally.'
  );
  const [bcTarget, setBcTarget] = useState('all');

  // Profile Edit State
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profRel, setProfRel] = useState('');
  const [profRole, setProfRole] = useState<UserRole>('parent');
  const [profPosition, setProfPosition] = useState<PortalPosition>('standard');
  const [profPortalOnly, setProfPortalOnly] = useState(true);
  const [profPlan, setProfPlan] = useState<'free' | 'plus'>('plus');
  const [profRetention, setProfRetention] = useState<7 | 30 | 90>(30);
  const [profVisibility, setProfVisibility] = useState<'parent_only' | 'parent_and_guardians'>(
    'parent_and_guardians'
  );
  const [prof2FA, setProf2FA] = useState(false);
  const [profSuspended, setProfSuspended] = useState(false);
  const [profUserUsesOnly, setProfUserUsesOnly] = useState(true);
  const [profAllowedTabs, setProfAllowedTabs] = useState<UserTabKey[]>([...DEFAULT_USER_TABS]);
  const [profIsBot, setProfIsBot] = useState(false);
  const [profBotScenario, setProfBotScenario] = useState('');
  const [profNewPassword, setProfNewPassword] = useState('');
  const [profNewPin, setProfNewPin] = useState('');

  // Kid Editor / Adder
  const [editingKid, setEditingKid] = useState<Kid | null>(null);
  const [addingKid, setAddingKid] = useState(false);
  const [kidForm, setKidForm] = useState({
    name: '',
    age: 7,
    gender: 'Girl' as 'Girl' | 'Boy',
    school: 'Beacon High School',
    className: 'Grade 2-A',
    bloodGroup: 'O+',
    allergies: 'None',
    chipId: 'KS-771204',
    deviceType: 'watch' as DeviceType,
    status: 'safe' as KidStatus,
    statusLabel: 'At Home',
    currentPlace: 'Home',
    batteryPct: 92,
    batteryHealthPct: 98,
    signalBars: 4 as 1 | 2 | 3 | 4,
    firmwareVersion: 'v2.4.1',
    lat: 34.1688,
    lng: 73.2215,
    speedKmh: 0,
    gpsAccuracyM: 4,
    stepsToday: 640,
    distanceKmToday: 0.5,
  });

  // Zone Editor / Adder
  const [editingZone, setEditingZone] = useState<SafeZone | null>(null);
  const [addingZone, setAddingZone] = useState(false);
  const [focusedZoneId, setFocusedZoneId] = useState<string | null>(null);
  const [zoneForm, setZoneForm] = useState({
    name: '',
    areaName: 'Abbottabad Central',
    presetType: 'custom' as SafeZone['presetType'],
    address: '',
    radiusM: 180,
    lat: 34.1688,
    lng: 73.2215,
    alertOnEnter: true,
    alertOnLeave: true,
    schoolHoursOnly: false,
    schoolHoursRange: '07:30 - 14:30',
    kidIds: [] as string[],
  });

  // Contact Editor / Adder
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);
  const [addingContact, setAddingContact] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '+92 300 5550199',
    relationship: 'Relative',
    isPrimary: false,
  });

  // Alert Editor
  const [editingAlert, setEditingAlert] = useState<AlertItem | null>(null);
  const [alertForm, setAlertForm] = useState({
    title: '',
    message: '',
    status: 'active' as 'active' | 'resolved',
    read: false,
  });

  const adminFetch = useCallback(
    async <T = { overview: AdminOverviewPayload }>(
      url: string,
      options: RequestInit = {}
    ): Promise<T> => {
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin request failed');
      if (data.overview) setOverview(data.overview);
      return data as T;
    },
    [token]
  );

  const loadOverview = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminFetch<AdminOverviewPayload>('/api/admin/overview');
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Super Admin overview');
    } finally {
      setLoading(false);
    }
  }, [adminFetch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Auto-refresh live Online/Working (Green) vs Down (Red) status every 10s
  useEffect(() => {
    const timer = setInterval(() => {
      fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.accounts)) {
            setOverview(data as AdminOverviewPayload);
          }
        })
        .catch(() => {
          // Ignore transient poll errors
        });
    }, 10000);
    return () => clearInterval(timer);
  }, [token]);

  const filteredAccounts = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return overview.accounts.filter((bundle) => {
      if (filter === 'online' && !bundle.profile.isOnline) return false;
      if (filter === 'down' && bundle.profile.isOnline) return false;
      if (
        filter === 'portal_staff' &&
        (!bundle.profile.portalPosition || bundle.profile.portalPosition === 'standard')
      ) {
        return false;
      }
      if (filter === 'bots' && !bundle.profile.isBot) return false;
      if (filter === 'families' && bundle.profile.isBot) return false;
      if (!q) return true;
      return (
        bundle.profile.name.toLowerCase().includes(q) ||
        bundle.profile.email.toLowerCase().includes(q) ||
        bundle.profile.phone.toLowerCase().includes(q) ||
        (bundle.profile.portalPosition || '').toLowerCase().includes(q) ||
        (bundle.profile.botScenario || '').toLowerCase().includes(q) ||
        bundle.kids.some(
          (k) => k.name.toLowerCase().includes(q) || k.chipId.toLowerCase().includes(q)
        )
      );
    });
  }, [overview, filter, search]);

  const selectedBundle: AdminAccountBundle | null = useMemo(() => {
    if (!overview || overview.accounts.length === 0) return null;
    return (
      overview.accounts.find((a) => a.profile.id === selectedAccountId) || overview.accounts[0]
    );
  }, [overview, selectedAccountId]);

  useEffect(() => {
    if (!selectedBundle) return;
    const p = selectedBundle.profile;
    setProfName(p.name);
    setProfEmail(p.email);
    setProfPhone(p.phone);
    setProfRel(p.relationship);
    setProfRole(p.role);
    setProfPosition(p.portalPosition || 'standard');
    setProfPortalOnly(p.portalOnlyAccess ?? true);
    setProfPlan(p.plan);
    setProfRetention(p.retentionDays);
    setProfVisibility(p.locationVisibility);
    setProf2FA(p.twoFactorEnabled);
    setProfSuspended(Boolean(p.suspended));
    setProfUserUsesOnly(p.userUsesOnly ?? true);
    setProfAllowedTabs(
      Array.isArray(p.allowedTabs) && p.allowedTabs.length > 0
        ? p.allowedTabs
        : [...DEFAULT_USER_TABS]
    );
    setProfIsBot(Boolean(p.isBot));
    setProfBotScenario(p.botScenario || '');
    setProfNewPassword('');
    setProfNewPin('');
    setEditingKid(null);
    setAddingKid(false);
    setEditingZone(null);
    setAddingZone(false);
    setEditingContact(null);
    setAddingContact(false);
    setEditingAlert(null);
  }, [selectedBundle?.profile.id]);

  const runBusy = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await onRefreshParentState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const toggleAllowedTab = (
    list: UserTabKey[],
    setter: React.Dispatch<React.SetStateAction<UserTabKey[]>>,
    key: UserTabKey
  ) => {
    if (list.includes(key)) {
      if (list.length === 1) return; // keep at least 1 option active
      setter(list.filter((k) => k !== key));
    } else {
      setter([...list, key]);
    }
  };

  const toggleSelectUser = (accountId: string) => {
    setConfirmBulkDelete(false);
    setSelectedUserIds((prev) =>
      prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId]
    );
  };

  const handleBulkAction = (
    target: 'zones' | 'kids' | 'alerts' | 'contacts' | 'suspend' | 'activate' | 'delete_accounts'
  ) => {
    if (selectedUserIds.length === 0) return;
    runBusy(async () => {
      const res = await adminFetch<{ affectedCount: number; overview: AdminOverviewPayload }>(
        '/api/admin/accounts/bulk-remove',
        {
          method: 'POST',
          body: JSON.stringify({ accountIds: selectedUserIds, target }),
        }
      );
      setConfirmBulkDelete(false);
      if (target === 'delete_accounts') {
        setSelectedUserIds([]);
      }
      const actionLabels: Record<typeof target, string> = {
        zones: 'Removed Safe Zones',
        kids: 'Removed Kids & Chips',
        alerts: 'Cleared Alerts & SOS',
        contacts: 'Removed Emergency Contacts',
        suspend: 'Marked Down (Suspended)',
        activate: 'Set Working (Reactivated)',
        delete_accounts: 'Deleted user account(s)',
      };
      onShowToast(`${actionLabels[target]} across ${res.affectedCount} selected account(s).`);
    });
  };

  const handleQuickAllowTabToggle = (bundle: AdminAccountBundle, tabKey: UserTabKey) => {
    const currentTabs =
      Array.isArray(bundle.profile.allowedTabs) && bundle.profile.allowedTabs.length > 0
        ? bundle.profile.allowedTabs
        : [...DEFAULT_USER_TABS];
    if (currentTabs.includes(tabKey) && currentTabs.length === 1) {
      onShowToast('Keep at least one allowed screen active for the user.');
      return;
    }
    const nextTabs = currentTabs.includes(tabKey)
      ? currentTabs.filter((k) => k !== tabKey)
      : [...currentTabs, tabKey];

    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${bundle.profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ allowedTabs: nextTabs }),
      });
      const label = USER_USES_OPTIONS.find((o) => o.key === tabKey)?.label || tabKey;
      onShowToast(
        `${nextTabs.includes(tabKey) ? 'Allowed' : 'Blocked'} "${label}" for ${bundle.profile.name}.`
      );
    });
  };

  const handleQuickPositionVisibility = (
    bundle: AdminAccountBundle,
    locationVisibility: 'parent_only' | 'parent_and_guardians'
  ) => {
    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${bundle.profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ locationVisibility }),
      });
      onShowToast(
        `Updated Position visibility for ${bundle.profile.name} to ${
          locationVisibility === 'parent_only' ? 'Parent Only' : 'Parent + Guardians'
        }.`
      );
    });
  };

  const handleToggleWorkingStatus = (bundle: AdminAccountBundle) => {
    if (bundle.profile.id === 'acc_superadmin') return;
    const nextSuspended = !bundle.profile.suspended;
    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${bundle.profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended: nextSuspended }),
      });
      onShowToast(
        `${bundle.profile.name} marked ${nextSuspended ? 'Down (Suspended)' : 'Working (Active)'}.`
      );
    });
  };

  const handleQuickPortalPosition = (
    bundle: AdminAccountBundle,
    portalPosition: PortalPosition
  ) => {
    if (bundle.profile.id === 'acc_superadmin') return;
    const isPortal = portalPosition !== 'standard';
    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${bundle.profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          portalPosition,
          portalOnlyAccess: isPortal,
        }),
      });
      const label =
        PORTAL_POSITION_OPTIONS.find((o) => o.value === portalPosition)?.badge || portalPosition;
      onShowToast(`${bundle.profile.name} assigned to ${label}.`);
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) return;
    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${selectedBundle.profile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: profName,
          email: profEmail,
          phone: profPhone,
          relationship: profRel,
          role: profRole,
          portalPosition: profPosition,
          portalOnlyAccess: profPosition !== 'standard' ? profPortalOnly : false,
          plan: profPlan,
          retentionDays: profRetention,
          locationVisibility: profVisibility,
          twoFactorEnabled: prof2FA,
          suspended: profSuspended,
          userUsesOnly: profUserUsesOnly,
          allowedTabs: profAllowedTabs,
          isBot: profIsBot,
          botScenario: profBotScenario,
          ...(profNewPassword ? { newPassword: profNewPassword } : {}),
          ...(profNewPin ? { newPin: profNewPin } : {}),
        }),
      });
      setProfNewPassword('');
      setProfNewPin('');
      onShowToast(`Saved changes for ${profName}.`);
    });
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    runBusy(async () => {
      const data = await adminFetch<{ accountId: string; overview: AdminOverviewPayload }>(
        '/api/admin/accounts',
        {
          method: 'POST',
          body: JSON.stringify({
            name: newAccName,
            email: newAccEmail,
            phone: newAccPhone,
            relationship: newAccRel,
            role: newAccRole,
            portalPosition: newAccIsBot ? 'standard' : newAccPosition,
            portalOnlyAccess: newAccIsBot ? false : newAccPosition !== 'standard' && newAccPortalOnly,
            plan: newAccPlan,
            isBot: newAccIsBot,
            botScenario: newAccBotScenario,
            password: newAccPassword,
            pin: newAccPin,
            userUsesOnly: newAccIsBot ? false : newAccUserUsesOnly,
            allowedTabs: newAccIsBot ? [...DEFAULT_USER_TABS] : newAccAllowedTabs,
          }),
        }
      );
      setSelectedAccountId(data.accountId);
      setShowCreateAccount(false);
      setWorkspaceMode(newAccIsBot ? 'bots' : 'users_access');
      setNewAccName('');
      setNewAccEmail('');
      setNewAccPosition('standard');
      onShowToast(`Created ${newAccIsBot ? 'Bot Test User' : 'User Account'} ${newAccName}.`);
    });
  };

  const handleDeleteAccount = (accId: string, accName: string) => {
    runBusy(async () => {
      await adminFetch(`/api/admin/accounts/${accId}`, { method: 'DELETE' });
      setSelectedAccountId('acc_hassan_family');
      onShowToast(`Deleted account ${accName}.`);
    });
  };

  const handleImpersonate = (accId: string) => {
    runBusy(async () => {
      const data = await adminFetch<{ token: string; state: FamilyStatePayload }>(
        `/api/admin/accounts/${accId}/impersonate`,
        { method: 'POST' }
      );
      onImpersonateAccount(data.token, data.state);
      onShowToast(`Switched workspace to ${data.state.user.name}.`);
    });
  };

  const handleSimulateOneBot = (botId: string, botName: string) => {
    runBusy(async () => {
      await adminFetch(`/api/admin/bots/${botId}/simulate`, { method: 'POST' });
      onShowToast(`Simulated live GPS & step telemetry for ${botName}.`);
    });
  };

  const handleSimulateBots = () => {
    runBusy(async () => {
      const data = await adminFetch<{ botsUpdated: number; overview: AdminOverviewPayload }>(
        '/api/admin/bots/simulate-tick',
        { method: 'POST' }
      );
      onShowToast(`Simulated live GPS + step telemetry across ${data.botsUpdated} bot accounts.`);
    });
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    runBusy(async () => {
      const data = await adminFetch<{ sentCount: number; overview: AdminOverviewPayload }>(
        '/api/admin/broadcast',
        {
          method: 'POST',
          body: JSON.stringify({ title: bcTitle, message: bcMessage, targetAccountId: bcTarget }),
        }
      );
      setShowBroadcast(false);
      onShowToast(`Broadcast alert delivered to ${data.sentCount} account(s).`);
    });
  };

  const openEditKid = (k: Kid) => {
    setAddingKid(false);
    setEditingKid(k);
    setKidForm({
      name: k.name,
      age: k.age,
      gender: k.gender,
      school: k.school,
      className: k.className,
      bloodGroup: k.bloodGroup,
      allergies: k.allergies,
      chipId: k.chipId,
      deviceType: k.deviceType,
      status: k.status,
      statusLabel: k.statusLabel,
      currentPlace: k.currentPlace,
      batteryPct: k.batteryPct,
      batteryHealthPct: k.batteryHealthPct,
      signalBars: k.signalBars,
      firmwareVersion: k.firmwareVersion,
      lat: k.lat,
      lng: k.lng,
      speedKmh: k.speedKmh,
      gpsAccuracyM: k.gpsAccuracyM,
      stepsToday: k.stepsToday,
      distanceKmToday: k.distanceKmToday,
    });
  };

  const openAddKid = () => {
    setEditingKid(null);
    setAddingKid(true);
    const z = selectedBundle?.zones[0];
    setKidForm({
      name: '',
      age: 7,
      gender: 'Girl',
      school: 'Beacon High School',
      className: 'Grade 2',
      bloodGroup: 'O+',
      allergies: 'None',
      chipId: `KS-${Math.floor(100000 + Math.random() * 899999)}`,
      deviceType: 'watch',
      status: 'safe',
      statusLabel: 'At Home',
      currentPlace: z?.name || 'Home',
      batteryPct: 96,
      batteryHealthPct: 99,
      signalBars: 4,
      firmwareVersion: 'v2.4.1',
      lat: z?.lat ?? 34.1688,
      lng: z?.lng ?? 73.2215,
      speedKmh: 0,
      gpsAccuracyM: 4,
      stepsToday: 300,
      distanceKmToday: 0.2,
    });
  };

  const handleSaveKid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) return;
    runBusy(async () => {
      if (editingKid) {
        await adminFetch(
          `/api/admin/accounts/${selectedBundle.profile.id}/kids/${editingKid.id}`,
          { method: 'PATCH', body: JSON.stringify(kidForm) }
        );
        onShowToast(`Updated ${kidForm.name} (${kidForm.chipId}).`);
        setEditingKid(null);
      } else {
        await adminFetch(`/api/admin/accounts/${selectedBundle.profile.id}/kids`, {
          method: 'POST',
          body: JSON.stringify(kidForm),
        });
        onShowToast(`Added ${kidForm.name} (${kidForm.chipId}).`);
        setAddingKid(false);
      }
    });
  };

  const openEditZone = (z: SafeZone) => {
    setAddingZone(false);
    setEditingZone(z);
    setFocusedZoneId(z.id);
    setZoneForm({
      name: z.name,
      areaName: z.areaName || '',
      presetType: z.presetType,
      address: z.address,
      radiusM: z.radiusM,
      lat: z.lat,
      lng: z.lng,
      alertOnEnter: z.alertOnEnter,
      alertOnLeave: z.alertOnLeave,
      schoolHoursOnly: z.schoolHoursOnly,
      schoolHoursRange: z.schoolHoursRange,
      kidIds: z.kidIds,
    });
  };

  const openAddZone = () => {
    setEditingZone(null);
    setAddingZone(true);
    setZoneForm({
      name: '',
      areaName: 'Abbottabad Central',
      presetType: 'custom',
      address: '',
      radiusM: 180,
      lat: selectedBundle?.kids[0]?.lat ?? 34.1688,
      lng: selectedBundle?.kids[0]?.lng ?? 73.2215,
      alertOnEnter: true,
      alertOnLeave: true,
      schoolHoursOnly: false,
      schoolHoursRange: '07:30 - 14:30',
      kidIds: selectedBundle?.kids.map((k) => k.id) || [],
    });
  };

  const handleSaveZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) return;
    const trimmedName = zoneForm.name.trim() || zoneForm.areaName.trim() || 'Safe Zone';
    const resolvedAddress =
      zoneForm.address.trim() ||
      (zoneForm.areaName.trim()
        ? `${zoneForm.areaName.trim()} (${zoneForm.lat.toFixed(4)}, ${zoneForm.lng.toFixed(4)})`
        : `Pinned Place (${zoneForm.lat.toFixed(4)}, ${zoneForm.lng.toFixed(4)})`);
    const payload = { ...zoneForm, name: trimmedName, address: resolvedAddress };
    runBusy(async () => {
      if (editingZone) {
        await adminFetch(
          `/api/admin/accounts/${selectedBundle.profile.id}/zones/${editingZone.id}`,
          { method: 'PATCH', body: JSON.stringify(payload) }
        );
        onShowToast(`Updated Safe Zone "${trimmedName}".`);
        setEditingZone(null);
      } else {
        await adminFetch(`/api/admin/accounts/${selectedBundle.profile.id}/zones`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onShowToast(`Created Safe Zone "${trimmedName}".`);
        setAddingZone(false);
      }
    });
  };

  const openEditContact = (c: EmergencyContact) => {
    setAddingContact(false);
    setEditingContact(c);
    setContactForm({
      name: c.name,
      phone: c.phone,
      relationship: c.relationship,
      isPrimary: c.isPrimary,
    });
  };

  const openAddContact = () => {
    setEditingContact(null);
    setAddingContact(true);
    setContactForm({ name: '', phone: '+92 300 5550199', relationship: 'Relative', isPrimary: false });
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle) return;
    runBusy(async () => {
      if (editingContact) {
        await adminFetch(
          `/api/admin/accounts/${selectedBundle.profile.id}/contacts/${editingContact.id}`,
          { method: 'PATCH', body: JSON.stringify(contactForm) }
        );
        onShowToast(`Updated contact ${contactForm.name}.`);
        setEditingContact(null);
      } else {
        await adminFetch(`/api/admin/accounts/${selectedBundle.profile.id}/contacts`, {
          method: 'POST',
          body: JSON.stringify(contactForm),
        });
        onShowToast(`Added contact ${contactForm.name}.`);
        setAddingContact(false);
      }
    });
  };

  const handleSaveAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBundle || !editingAlert) return;
    runBusy(async () => {
      await adminFetch(
        `/api/admin/accounts/${selectedBundle.profile.id}/alerts/${editingAlert.id}`,
        { method: 'PATCH', body: JSON.stringify(alertForm) }
      );
      onShowToast('Alert updated.');
      setEditingAlert(null);
    });
  };

  if (loading && !overview) {
    return (
      <div className="ks-card p-8 text-center text-sm font-bold text-[#475569]">
        Loading Super Administrator Global Console...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Global Control Header & Action Bar */}
      <div className="ks-card p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[#2563EB]" />
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                Super Administrator — Global Edit Console
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#475569]">
              Full read, edit, override, simulation, and delete permissions across all Parent accounts, 6 Bot Test Users, Kids, Chips, Safe Zones, Contacts, and Alerts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNewAccIsBot(false);
                setWorkspaceMode('create_user');
                setShowBroadcast(false);
                setShowCreateAccount(false);
              }}
              className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Create User Account
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('bots');
                setShowBroadcast(false);
                setShowCreateAccount(false);
              }}
              className="min-h-[42px] rounded-full bg-[#0EA5E9] px-4 text-xs font-bold text-white hover:bg-[#0284C7] flex items-center gap-1.5 cursor-pointer"
            >
              <Bot className="h-4 w-4" />
              Manage All Bots ({overview?.totalBotUsers || 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBroadcast((v) => !v);
                setShowCreateAccount(false);
              }}
              className="min-h-[42px] rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] flex items-center gap-1.5 cursor-pointer"
            >
              <Megaphone className="h-4 w-4" />
              Broadcast
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={loadOverview}
              className="min-h-[42px] min-w-[42px] rounded-full border border-[#DBEAFE] bg-white flex items-center justify-center text-[#475569] hover:text-[#2563EB] cursor-pointer"
              title="Refresh Overview"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Super Admin Primary Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: 'users_access',
                label: `Users, Live Status & Allow (${overview?.totalAccounts || 0})`,
                icon: <CheckSquare className="h-4 w-4" />,
              },
              {
                id: 'portals',
                label: 'Department Portals (HR / Finance / Support)',
                icon: <Briefcase className="h-4 w-4" />,
              },
              {
                id: 'accounts',
                label: 'Global Account Editor',
                icon: <Users className="h-4 w-4" />,
              },
              {
                id: 'create_user',
                label: 'Create User Account',
                icon: <UserPlus className="h-4 w-4" />,
              },
              {
                id: 'zones',
                label: `Zone Area Manager (${overview?.totalZones || 0})`,
                icon: <MapPin className="h-4 w-4" />,
              },
              {
                id: 'bots',
                label: `Bot Fleet (${overview?.totalBotUsers || 0})`,
                icon: <Bot className="h-4 w-4" />,
              },
              {
                id: 'monetag_ads',
                label: 'Monetag Ads Manager',
                icon: <DollarSign className="h-4 w-4" />,
              },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setWorkspaceMode(m.id);
                if (m.id === 'create_user') setNewAccIsBot(false);
              }}
              className={`min-h-[42px] rounded-full px-4 text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                workspaceMode === m.id
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        {/* List-Based Global Metrics */}
        {overview && (
          <ul className="grid grid-cols-2 sm:grid-cols-6 rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] divide-y sm:divide-y-0 sm:divide-x divide-[#DBEAFE]">
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569]">Added Users</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {overview.totalAccounts}
              </p>
            </li>
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569] flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E] inline-block" />
                Working / Online
              </p>
              <p className="font-mono-num text-xl font-extrabold text-[#22C55E]">
                {overview.onlineCount ?? overview.accounts.filter((a) => a.profile.isOnline).length}
              </p>
            </li>
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569] flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444] inline-block" />
                Down / Offline
              </p>
              <p className="font-mono-num text-xl font-extrabold text-[#EF4444]">
                {overview.downCount ?? overview.accounts.filter((a) => !a.profile.isOnline).length}
              </p>
            </li>
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569]">Kids &amp; Chips</p>
              <p className="font-mono-num text-xl font-extrabold text-[#2563EB]">
                {overview.totalKids}
              </p>
            </li>
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569]">Safe Zones</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {overview.totalZones}
              </p>
            </li>
            <li className="px-4 py-3">
              <p className="text-[11px] font-bold text-[#475569]">Active SOS</p>
              <p
                className={`font-mono-num text-xl font-extrabold ${
                  overview.activeSosCount > 0 ? 'text-[#EF4444]' : 'text-[#22C55E]'
                }`}
              >
                {overview.activeSosCount}
              </p>
            </li>
          </ul>
        )}

        {error && (
          <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs font-bold text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* Inline System Broadcast Drawer */}
        {showBroadcast && overview && (
          <form
            onSubmit={handleSendBroadcast}
            className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-[#2563EB]" />
                Send System-Wide Push / Inbox Broadcast
              </p>
              <button
                type="button"
                onClick={() => setShowBroadcast(false)}
                className="text-xs font-bold text-[#475569] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="Alert Title"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                required
              />
              <select
                value={bcTarget}
                onChange={(e) => setBcTarget(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              >
                <option value="all">All Accounts ({overview.accounts.length})</option>
                {overview.accounts.map((a) => (
                  <option key={a.profile.id} value={a.profile.id}>
                    {a.profile.name} ({a.profile.email})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Send Broadcast Now
              </button>
            </div>
            <input
              type="text"
              value={bcMessage}
              onChange={(e) => setBcMessage(e.target.value)}
              placeholder="Broadcast message body..."
              className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              required
            />
          </form>
        )}

        {/* Inline Create Account / Bot Drawer */}
        {showCreateAccount && (
          <form
            onSubmit={handleCreateAccount}
            className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <UserPlus className="h-4 w-4 text-[#2563EB]" />
                Create New Family Account or Bot Test User
              </p>
              <button
                type="button"
                onClick={() => setShowCreateAccount(false)}
                className="text-xs font-bold text-[#475569] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <input
                type="text"
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                placeholder="Full Name"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                required
              />
              <input
                type="text"
                value={newAccEmail}
                onChange={(e) => setNewAccEmail(e.target.value)}
                placeholder="email@KinderShield"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                required
              />
              <input
                type="tel"
                value={newAccPhone}
                onChange={(e) => setNewAccPhone(e.target.value)}
                placeholder="+92 300 7770001"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
              />
              <input
                type="text"
                value={newAccRel}
                onChange={(e) => setNewAccRel(e.target.value)}
                placeholder="Relationship"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 items-center">
              <select
                value={newAccRole}
                onChange={(e) => setNewAccRole(e.target.value as UserRole)}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              >
                <option value="parent">Role: Parent</option>
                <option value="guardian">Role: Guardian</option>
                <option value="superadmin">Role: Super Admin</option>
              </select>
              <select
                value={newAccPlan}
                onChange={(e) => setNewAccPlan(e.target.value as 'free' | 'plus')}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              >
                <option value="plus">Plan: Plus</option>
                <option value="free">Plan: Free</option>
              </select>
              <input
                type="text"
                value={newAccPassword}
                onChange={(e) => setNewAccPassword(e.target.value)}
                placeholder="Password"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              />
              <input
                type="text"
                maxLength={4}
                value={newAccPin}
                onChange={(e) => setNewAccPin(e.target.value.replace(/\D/g, ''))}
                placeholder="4-digit PIN"
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
              />
              <label className="flex items-center gap-2 text-xs font-bold text-[#0F172A] px-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAccIsBot}
                  onChange={(e) => setNewAccIsBot(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                Bot Test User
              </label>
            </div>
            {newAccIsBot && (
              <input
                type="text"
                value={newAccBotScenario}
                onChange={(e) => setNewAccBotScenario(e.target.value)}
                placeholder="Bot test scenario description..."
                className="w-full min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Create Account Now
            </button>
          </form>
        )}
      </div>

      {/* MONETAG ADS MANAGER WORKSPACE */}
      {workspaceMode === 'monetag_ads' && (
        <div className="ks-card p-6 space-y-6 bg-white">
          <div className="border-b border-[#DBEAFE] pb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-[#2563EB]" />
                Monetag Ad Network Integration &amp; Zone Manager
              </h3>
              <p className="text-xs text-[#475569] mt-1">
                Configure Monetag Zone IDs, banner ads, interstitial ads, and popunder formats to monetize app traffic seamlessly across all client sessions and footers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onShowToast('Monetag ad settings updated successfully.')}
              className="min-h-[40px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Ad Settings
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4 rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-5">
              <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#2563EB]" />
                Zone Configuration &amp; Formats
              </h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Monetag Zone ID / Smart Tag Key
                  </label>
                  <input
                    type="text"
                    value={monetagZoneId}
                    onChange={(e) => setMonetagZoneId(e.target.value)}
                    placeholder="e.g. zone_ks_98214"
                    className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono text-sm"
                  />
                </div>
                <div className="space-y-2 pt-2">
                  <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#DBEAFE] text-xs font-bold text-[#0F172A] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={monetagBannerEnabled}
                        onChange={(e) => setMonetagBannerEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      Enable Banner Ads (Footer / Dashboard)
                    </span>
                    <span className="text-[10px] text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-md">Banner</span>
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#DBEAFE] text-xs font-bold text-[#0F172A] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={monetagInterstitialEnabled}
                        onChange={(e) => setMonetagInterstitialEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      Enable Interstitial Ads (Action Triggers)
                    </span>
                    <span className="text-[10px] text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-md">Interstitial</span>
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#DBEAFE] text-xs font-bold text-[#0F172A] cursor-pointer">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={monetagPopunderEnabled}
                        onChange={(e) => setMonetagPopunderEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                      Enable Popunder / In-Page Push
                    </span>
                    <span className="text-[10px] text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-md">Popunder</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-5">
              <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <ExternalLink className="h-4 w-4 text-[#2563EB]" />
                Live Ad Unit Previews
              </h4>
              <div className="space-y-4">
                {monetagBannerEnabled && (
                  <div>
                    <p className="text-[11px] font-bold text-[#475569] mb-1">Banner Format Preview:</p>
                    <MonetagAds zoneId={monetagZoneId} format="banner" />
                  </div>
                )}
                {monetagInterstitialEnabled && (
                  <div>
                    <p className="text-[11px] font-bold text-[#475569] mb-1">Interstitial / Popunder Format Preview:</p>
                    <MonetagAds zoneId={monetagZoneId} format="interstitial" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED ONE-SCREEN PORTAL: USER LIST, LIVE ONLINE/DOWN STATUS, BULK REMOVE & POSITION ALLOW */}
      {workspaceMode === 'users_access' && overview && (
        <div className="space-y-4">
          <div className="ks-card overflow-hidden bg-white">
            {/* Header & Search + Green/Red Filters */}
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                    <Users className="h-5 w-5 text-[#2563EB]" />
                    Kinder Shield Users — Live Status, Bulk Remove &amp; Position Allow Screen
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Green = Online &amp; Working · Red = Down / Offline / Suspended. Select users to remove zones, kids, alerts, contacts, or accounts, and toggle Position &amp; screen access in one view.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const visibleIds = filteredAccounts.map((a) => a.profile.id);
                      setSelectedUserIds(visibleIds);
                      setConfirmBulkDelete(false);
                    }}
                    className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    Select Visible ({filteredAccounts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserIds(
                        overview.accounts
                          .filter((a) => !a.profile.isOnline && a.profile.id !== 'acc_superadmin')
                          .map((a) => a.profile.id)
                      );
                      setConfirmBulkDelete(false);
                    }}
                    className="min-h-[36px] rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 text-xs font-bold text-[#B91C1C] cursor-pointer"
                  >
                    Select Down Users
                  </button>
                  {selectedUserIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserIds([]);
                        setConfirmBulkDelete(false);
                      }}
                      className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#475569] cursor-pointer"
                    >
                      Clear ({selectedUserIds.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${overview.accounts.length})`, dot: null },
                      {
                        id: 'online',
                        label: `Online · Working (${overview.accounts.filter((a) => a.profile.isOnline).length})`,
                        dot: 'bg-[#22C55E]',
                      },
                      {
                        id: 'down',
                        label: `Down · Offline (${overview.accounts.filter((a) => !a.profile.isOnline).length})`,
                        dot: 'bg-[#EF4444]',
                      },
                      {
                        id: 'portal_staff',
                        label: `Portal Staff (${
                          overview.accounts.filter(
                            (a) => a.profile.portalPosition && a.profile.portalPosition !== 'standard'
                          ).length
                        })`,
                        dot: null,
                      },
                      {
                        id: 'families',
                        label: `Added Users (${overview.accounts.filter((a) => !a.profile.isBot).length})`,
                        dot: null,
                      },
                      {
                        id: 'bots',
                        label: `Bots (${overview.accounts.filter((a) => a.profile.isBot).length})`,
                        dot: null,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        filter === f.id
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[#DBEAFE] bg-white text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {f.dot && (
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${f.dot} ${
                            filter === f.id ? 'ring-2 ring-white' : ''
                          }`}
                        />
                      )}
                      {f.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, phone, or chip KS-..."
                  className="w-full lg:w-80 min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3.5 text-xs text-[#0F172A]"
                />
              </div>
            </div>

            {/* Bulk Action Bar for Selected People ("access sum people to remove thing") */}
            {selectedUserIds.length > 0 && (
              <div className="border-b border-[#BFDBFE] bg-[#EFF6FF] px-5 py-3.5 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#0F172A]">
                    {selectedUserIds.length} User(s) Selected — Remove or Control Access:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('zones')}
                      className="min-h-[34px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-[11px] font-bold text-[#B91C1C] hover:bg-[#EF4444]/10 cursor-pointer"
                    >
                      Remove Zones
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('kids')}
                      className="min-h-[34px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-[11px] font-bold text-[#B91C1C] hover:bg-[#EF4444]/10 cursor-pointer"
                    >
                      Remove Kids &amp; Chips
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('alerts')}
                      className="min-h-[34px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-[11px] font-bold text-[#B91C1C] hover:bg-[#EF4444]/10 cursor-pointer"
                    >
                      Remove Alerts
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('contacts')}
                      className="min-h-[34px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-[11px] font-bold text-[#B91C1C] hover:bg-[#EF4444]/10 cursor-pointer"
                    >
                      Remove Contacts
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('suspend')}
                      className="min-h-[34px] rounded-full bg-[#EF4444] px-3.5 text-[11px] font-bold text-white hover:bg-[#DC2626] cursor-pointer"
                    >
                      Mark Down (Red)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkAction('activate')}
                      className="min-h-[34px] rounded-full bg-[#22C55E] px-3.5 text-[11px] font-bold text-white hover:bg-[#16A34A] cursor-pointer"
                    >
                      Set Working (Green)
                    </button>
                    {!confirmBulkDelete ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmBulkDelete(true)}
                        className="min-h-[34px] rounded-full border border-[#EF4444] bg-[#EF4444]/10 px-3.5 text-[11px] font-bold text-[#B91C1C] hover:bg-[#EF4444] hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Selected Users
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 rounded-full bg-[#EF4444] px-3 py-1 text-[11px] font-bold text-white">
                        <span>Confirm delete?</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleBulkAction('delete_accounts')}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[#EF4444] cursor-pointer"
                        >
                          Yes, Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBulkDelete(false)}
                          className="rounded-full border border-white/50 px-2 py-0.5 text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* One-Screen User Directory List */}
            <ul className="divide-y divide-[#DBEAFE]">
              {filteredAccounts.map((bundle) => {
                const p = bundle.profile;
                const isSelected = selectedUserIds.includes(p.id);
                const isOnline = Boolean(p.isOnline);
                const allowedTabs =
                  Array.isArray(p.allowedTabs) && p.allowedTabs.length > 0
                    ? p.allowedTabs
                    : DEFAULT_USER_TABS;
                const positionAllowed = allowedTabs.includes('map');
                const isPrimarySuperAdmin = p.id === 'acc_superadmin';

                return (
                  <li
                    key={p.id}
                    className={`p-4 sm:p-5 transition ${
                      isSelected ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F4F8FF]/60'
                    }`}
                  >
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      {/* Left: Checkbox + User Identity + Live Green/Red Status */}
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectUser(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="mt-1 h-4 w-4 accent-[#2563EB] shrink-0 cursor-pointer"
                        />
                        <div className="min-w-0 space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Green = Online Working / Red = Down */}
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                                isOnline
                                  ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#15803D]'
                                  : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#B91C1C]'
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  isOnline ? 'bg-[#22C55E] animate-pulse' : 'bg-[#EF4444]'
                                }`}
                              />
                              {isOnline
                                ? 'ONLINE · WORKING'
                                : p.suspended
                                ? 'DOWN · SUSPENDED'
                                : 'DOWN · OFFLINE'}
                            </span>

                            <span className="font-display text-base font-bold text-[#0F172A]">
                              {p.name}
                            </span>

                            <span className="rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#2563EB]">
                              {p.role}
                            </span>

                            {p.portalPosition && p.portalPosition !== 'standard' && (
                              <span className="rounded-full border border-[#2563EB]/40 bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#2563EB]">
                                {p.portalPosition === 'hr'
                                  ? 'HR PORTAL ONLY'
                                  : p.portalPosition === 'finance'
                                  ? 'FINANCE PORTAL ONLY'
                                  : 'SUPPORT PORTAL ONLY'}
                              </span>
                            )}

                            {p.isBot && (
                              <span className="rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0284C7] flex items-center gap-1">
                                <Bot className="h-3 w-3" />
                                Bot
                              </span>
                            )}
                          </div>

                          <p className="font-mono-num text-xs text-[#475569] truncate">
                            {p.email} · {p.phone} ·{' '}
                            {p.lastActiveAt
                              ? `Active ${new Date(p.lastActiveAt).toLocaleTimeString()}`
                              : 'No active session'}
                          </p>

                          <p className="text-[11px] font-semibold text-[#475569]">
                            {bundle.kids.length} kid(s) · {bundle.zones.length} zone(s) ·{' '}
                            {bundle.alerts.length} alert(s) · {bundle.contacts.length} contact(s)
                            {p.botScenario ? ` · ${p.botScenario}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Middle & Right: Department Position + Position & Feature Allow Controls on One Screen */}
                      <div className="flex flex-col gap-2.5 xl:items-end shrink-0">
                        {/* Department Position + Position Allow + Working/Down Switch */}
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={p.portalPosition || 'standard'}
                            disabled={busy || isPrimarySuperAdmin}
                            onChange={(e) =>
                              handleQuickPortalPosition(bundle, e.target.value as PortalPosition)
                            }
                            aria-label={`Portal position for ${p.name}`}
                            className={`min-h-[34px] rounded-full border px-3 text-[11px] font-bold ${
                              p.portalPosition && p.portalPosition !== 'standard'
                                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                                : 'border-[#DBEAFE] bg-white text-[#0F172A]'
                            } ${isPrimarySuperAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
                          >
                            {PORTAL_POSITION_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={busy || isPrimarySuperAdmin}
                            onClick={() => handleQuickAllowTabToggle(bundle, 'map')}
                            className={`min-h-[34px] rounded-full px-3 text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                              positionAllowed
                                ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D]'
                                : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#B91C1C]'
                            } ${isPrimarySuperAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
                            title="Allow or block live GPS Position screen"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                            Position: {positionAllowed ? 'Allowed' : 'Blocked'}
                          </button>

                          <select
                            value={p.locationVisibility}
                            disabled={busy || isPrimarySuperAdmin}
                            onChange={(e) =>
                              handleQuickPositionVisibility(
                                bundle,
                                e.target.value as 'parent_only' | 'parent_and_guardians'
                              )
                            }
                            aria-label={`Position visibility for ${p.name}`}
                            className="min-h-[34px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-[11px] font-bold text-[#0F172A]"
                          >
                            <option value="parent_and_guardians">
                              Share Position: Parent + Guardians
                            </option>
                            <option value="parent_only">Share Position: Parent Only</option>
                          </select>

                          {!isPrimarySuperAdmin && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleWorkingStatus(bundle)}
                              className={`min-h-[34px] rounded-full px-3 text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                                p.suspended
                                  ? 'bg-[#22C55E] text-white hover:bg-[#16A34A]'
                                  : 'border border-[#EF4444]/40 bg-white text-[#EF4444] hover:bg-[#EF4444]/10'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {p.suspended ? 'Set Working' : 'Mark Down'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccountId(p.id);
                              setSubTab('profile');
                              setWorkspaceMode('accounts');
                            }}
                            className="min-h-[34px] rounded-full border border-[#DBEAFE] bg-white px-3 text-[11px] font-bold text-[#2563EB] hover:bg-[#EFF6FF] flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit All
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleImpersonate(p.id)}
                            className="min-h-[34px] rounded-full bg-[#2563EB] px-3.5 text-[11px] font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open
                          </button>
                        </div>

                        {/* One-Screen Feature Allow Toggles */}
                        {!isPrimarySuperAdmin && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-bold text-[#475569] mr-1">
                              Allow Screens:
                            </span>
                            {USER_USES_OPTIONS.map((opt) => {
                              const enabled = allowedTabs.includes(opt.key);
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleQuickAllowTabToggle(bundle, opt.key)}
                                  className={`min-h-[26px] rounded-full px-2.5 text-[10px] font-bold transition cursor-pointer ${
                                    enabled
                                      ? 'bg-[#2563EB] text-white'
                                      : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#64748B] line-through'
                                  }`}
                                >
                                  {opt.key === 'map' ? 'Position (Map)' : opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}

              {filteredAccounts.length === 0 && (
                <li className="px-5 py-10 text-center text-xs font-bold text-[#475569]">
                  No users match the current filter or search query.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* DEDICATED PORTALS CONSOLE: HR, FINANCE, CUSTOMER SUPPORT */}
      {workspaceMode === 'portals' && (
        <div className="space-y-4">
          <div className="ks-card p-4 bg-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Department Portals Manager (HR · Finance · Customer Support)
              </h3>
              <p className="text-xs text-[#475569]">
                Preview and manage each department portal directly, or assign users to these portals from Users List or Create User.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'hr', label: 'HR Portal' },
                  { id: 'finance', label: 'Finance Portal' },
                  { id: 'customer_support', label: 'Customer Support Portal' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewPortalPos(tab.id)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition cursor-pointer ${
                    previewPortalPos === tab.id
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#0F172A] hover:bg-[#EFF6FF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <DepartmentPortalView
            token={token}
            userName="Super Administrator"
            userEmail="superadmin@KinderShield"
            position={previewPortalPos}
            portalOnlyAccess={false}
            onShowToast={onShowToast}
          />
        </div>
      )}

      {/* DEDICATED MODE 1: CREATE USER ACCOUNT + ONLY USER USES OPTIONS */}
      {workspaceMode === 'create_user' && (
        <form onSubmit={handleCreateAccount} className="ks-card p-6 space-y-5 bg-white">
          <div className="border-b border-[#DBEAFE] pb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-[#2563EB]" />
                Create New User Account &amp; Only User Uses Options
              </h3>
              <p className="text-xs text-[#475569]">
                Provision a user account and choose the exact options that the user can access and use inside Kinder Shield.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setNewAccAllowedTabs([...DEFAULT_USER_TABS])}
                className="min-h-[36px] rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-bold text-[#2563EB] cursor-pointer"
              >
                All User Options
              </button>
              <button
                type="button"
                onClick={() => setNewAccAllowedTabs(['dashboard', 'map', 'alerts'])}
                className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-xs font-bold text-[#0F172A] cursor-pointer"
              >
                Live Map + Alerts Only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">User Full Name</label>
              <input
                type="text"
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                placeholder="e.g. Ayesha Khan"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Login Email / ID</label>
              <input
                type="text"
                value={newAccEmail}
                onChange={(e) => setNewAccEmail(e.target.value)}
                placeholder="ayesha@KinderShield"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Pakistan Phone (+92)</label>
              <input
                type="tel"
                value={newAccPhone}
                onChange={(e) => setNewAccPhone(e.target.value)}
                placeholder="+92 300 7770001"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Relationship</label>
              <input
                type="text"
                value={newAccRel}
                onChange={(e) => setNewAccRel(e.target.value)}
                placeholder="Mother / Father / Guardian"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">
                Department Position / Portal Access
              </label>
              <select
                value={newAccPosition}
                onChange={(e) => {
                  const pos = e.target.value as PortalPosition;
                  setNewAccPosition(pos);
                  if (pos !== 'standard') {
                    setNewAccPortalOnly(true);
                    setNewAccRel(
                      pos === 'hr'
                        ? 'HR Staff'
                        : pos === 'finance'
                        ? 'Finance Officer'
                        : 'Customer Support'
                    );
                  }
                }}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm font-semibold"
              >
                {PORTAL_POSITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">User Role</label>
              <select
                value={newAccRole}
                onChange={(e) => setNewAccRole(e.target.value as UserRole)}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
              >
                <option value="parent">Parent User (Full User Access)</option>
                <option value="guardian">Guardian User (View-Only)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Subscription Plan</label>
              <select
                value={newAccPlan}
                onChange={(e) => setNewAccPlan(e.target.value as 'free' | 'plus')}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
              >
                <option value="plus">Plus (Unlimited Kids &amp; Zones)</option>
                <option value="free">Free (1 Kid / 1 Zone)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">User Password</label>
              <input
                type="text"
                value={newAccPassword}
                onChange={(e) => setNewAccPassword(e.target.value)}
                placeholder="Min 4 characters"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">4-Digit SOS PIN</label>
              <input
                type="text"
                maxLength={4}
                value={newAccPin}
                onChange={(e) => setNewAccPin(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-sm"
                required
              />
            </div>
            {newAccPosition !== 'standard' ? (
              <label className="mt-5 flex items-center justify-between rounded-xl border border-[#2563EB]/40 bg-[#EFF6FF] px-4 py-2.5 text-xs font-bold text-[#2563EB] cursor-pointer">
                <span>Lock to Assigned Portal Only</span>
                <input
                  type="checkbox"
                  checked={newAccPortalOnly}
                  onChange={(e) => setNewAccPortalOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
              </label>
            ) : (
              <label className="mt-5 flex items-center justify-between rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-bold text-[#0F172A] cursor-pointer">
                <span>Only User Uses Mode</span>
                <input
                  type="checkbox"
                  checked={newAccUserUsesOnly}
                  onChange={(e) => setNewAccUserUsesOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
              </label>
            )}
          </div>

          {newAccPosition !== 'standard' && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-bold text-[#1E3A8A]">
              Assigned to{' '}
              <span className="uppercase">{newAccPosition.replace('_', ' ')} PORTAL</span>:{' '}
              {newAccPortalOnly
                ? 'When this user signs in, they will ONLY see their assigned Department Portal (HR / Finance / Customer Support).'
                : 'User can access both their assigned Department Portal and permitted app sections.'}
            </div>
          )}

          {newAccPosition === 'standard' && (
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DBEAFE] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A]">
                Allowed User Uses Options ({newAccAllowedTabs.length} selected)
              </span>
              <span className="text-[11px] text-[#475569]">
                User only sees selected sections
              </span>
            </div>
            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {USER_USES_OPTIONS.map((opt) => {
                const checked = newAccAllowedTabs.includes(opt.key);
                return (
                  <li key={opt.key}>
                    <label className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F4F8FF]/60 cursor-pointer">
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">{opt.label}</p>
                        <p className="text-[11px] text-[#475569]">{opt.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleAllowedTab(newAccAllowedTabs, setNewAccAllowedTabs, opt.key)
                        }
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Create User Account Now
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('accounts')}
              className="min-h-[46px] rounded-full border border-[#DBEAFE] bg-white px-5 text-xs font-bold text-[#475569] cursor-pointer"
            >
              Back to All Accounts
            </button>
          </div>
        </form>
      )}

      {/* DEDICATED MODE 2: BOT FLEET MANAGER INSIDE SUPER ADMIN */}
      {workspaceMode === 'bots' && overview && (
        <div className="space-y-5">
          <div className="ks-card overflow-hidden bg-white">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                  <Bot className="h-5 w-5 text-[#2563EB]" />
                  Super Admin Bot Fleet Manager ({overview.accounts.filter((a) => a.profile.isBot).length} Bots)
                </h3>
                <p className="text-xs text-[#475569]">
                  All test bots are stored exclusively inside Super Administration. Launch, simulate, edit, suspend, or add new bots here.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSimulateBots}
                  className="min-h-[40px] rounded-full bg-[#0EA5E9] px-4 text-xs font-bold text-white hover:bg-[#0284C7] flex items-center gap-1.5 cursor-pointer"
                >
                  <Activity className="h-4 w-4" />
                  Simulate All Bots Tick
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewAccIsBot(true);
                    setShowCreateAccount((v) => !v);
                  }}
                  className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Bot User
                </button>
              </div>
            </div>

            {showCreateAccount && (
              <form
                onSubmit={handleCreateAccount}
                className="border-b border-[#DBEAFE] bg-[#EFF6FF] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#0F172A]">Create New Bot Test User</p>
                  <button
                    type="button"
                    onClick={() => setShowCreateAccount(false)}
                    className="text-xs font-bold text-[#475569] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <input
                    type="text"
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    placeholder="Bot Display Name"
                    className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                    required
                  />
                  <input
                    type="text"
                    value={newAccEmail}
                    onChange={(e) => setNewAccEmail(e.target.value)}
                    placeholder="bot7@KinderShield"
                    className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                    required
                  />
                  <input
                    type="tel"
                    value={newAccPhone}
                    onChange={(e) => setNewAccPhone(e.target.value)}
                    placeholder="+92 300 7770007"
                    className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
                  />
                  <input
                    type="text"
                    value={newAccBotScenario}
                    onChange={(e) => setNewAccBotScenario(e.target.value)}
                    placeholder="Bot scenario..."
                    className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white cursor-pointer"
                >
                  Save Bot Account
                </button>
              </form>
            )}

            <ul className="divide-y divide-[#DBEAFE]">
              {overview.accounts
                .filter((a) => a.profile.isBot)
                .map((bot) => {
                  const p = bot.profile;
                  const firstKid = bot.kids[0];
                  return (
                    <li
                      key={p.id}
                      className="px-5 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between hover:bg-[#F4F8FF]/60 transition"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                              p.isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                            }`}
                            title={p.isOnline ? 'Online · Working' : 'Down / Offline'}
                          />
                          <Bot className="h-4 w-4 text-[#0EA5E9]" />
                          <span className="font-display text-base font-bold text-[#0F172A]">
                            {p.name}
                          </span>
                          <span className="font-mono-num text-xs text-[#475569]">{p.email}</span>
                          <span className="text-xs font-extrabold uppercase text-[#2563EB]">
                            · {p.role}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold ${
                              p.isOnline ? 'text-[#22C55E]' : 'text-[#EF4444]'
                            }`}
                          >
                            · {p.isOnline ? 'ONLINE' : p.suspended ? 'DOWN (SUSPENDED)' : 'DOWN'}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#0284C7]">
                          Scenario: {p.botScenario || 'Live Telemetry Test'}
                        </p>
                        {firstKid ? (
                          <p className="text-xs text-[#475569] font-mono-num">
                            {bot.kids.length} kid(s) · {firstKid.name} ({firstKid.chipId}) ·{' '}
                            {firstKid.statusLabel} · Battery {firstKid.batteryPct}% · Signal{' '}
                            {firstKid.signalBars}/4
                          </p>
                        ) : (
                          <p className="text-xs text-[#475569]">No kids assigned yet</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleImpersonate(p.id)}
                          className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open &amp; Test Bot
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSimulateOneBot(p.id, p.name)}
                          className="min-h-[38px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] flex items-center gap-1 cursor-pointer"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Simulate Tick
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(p.id);
                            setSubTab('kids');
                            setWorkspaceMode('accounts');
                          }}
                          className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#0F172A] hover:bg-[#F4F8FF] flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Everything
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(`/api/admin/accounts/${p.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ suspended: !p.suspended }),
                              });
                              onShowToast(
                                `${p.name} ${!p.suspended ? 'suspended' : 'reactivated'}.`
                              );
                            })
                          }
                          className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#475569] cursor-pointer"
                        >
                          {p.suspended ? 'Activate' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteAccount(p.id, p.name)}
                          className="min-h-[38px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>
        </div>
      )}

      {/* DEDICATED MODE 3: ZONE AREA MANAGER (SELECT USER / SUPER ADMIN -> CREATE & DELETE ZONE) */}
      {workspaceMode === 'zones' && overview && (
        <div className="space-y-5">
          <div className="ks-card p-5 bg-white space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#DBEAFE] pb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#2563EB]" />
                  Zone Area Manager (User &amp; Super Admin)
                </h3>
                <p className="text-xs text-[#475569]">
                  Select any User or Super Admin account below to inspect Zone Areas on the map, create new Safe Zones, or delete zones.
                </p>
              </div>
              <button
                type="button"
                onClick={openAddZone}
                className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                Create New Zone
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5">
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Select User or Super Admin Account
                </label>
                <select
                  value={selectedBundle?.profile.id || ''}
                  onChange={(e) => {
                    setSelectedAccountId(e.target.value);
                    setEditingZone(null);
                    setAddingZone(false);
                    setFocusedZoneId(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-xs font-bold text-[#0F172A]"
                >
                  {overview.accounts.map((bundle) => {
                    const p = bundle.profile;
                    return (
                      <option key={p.id} value={p.id}>
                        {p.role === 'superadmin'
                          ? '★ Super Admin: '
                          : p.isBot
                          ? '🤖 Bot: '
                          : '👤 User: '}
                        {p.name} ({p.email}) · {bundle.zones.length} zone(s)
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="lg:col-span-7 flex flex-wrap gap-1.5 pt-1 lg:pt-5">
                {overview.accounts.slice(0, 6).map((bundle) => {
                  const p = bundle.profile;
                  const active = selectedBundle?.profile.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedAccountId(p.id);
                        setEditingZone(null);
                        setAddingZone(false);
                      }}
                      className={`min-h-[34px] rounded-full px-3 text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#0F172A] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {p.role === 'superadmin' ? 'Super Admin' : p.name} ({bundle.zones.length})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {selectedBundle && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
              <div className="xl:col-span-7 ks-card p-5 space-y-4 bg-white">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-base font-bold text-[#0F172A]">
                      Zone Area Map — {selectedBundle.profile.name}
                    </h4>
                    <p className="text-xs text-[#475569]">
                      {(addingZone || editingZone)
                        ? 'Click anywhere on the map to set the Zone Area center.'
                        : 'Click Create New Zone or Edit to adjust a Zone Area on the map.'}
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[#2563EB]">
                    {selectedBundle.zones.length} Zone(s)
                  </span>
                </div>

                <ZoneAreaMap
                  zones={selectedBundle.zones.filter((z) => z.id !== editingZone?.id)}
                  focusedZoneId={focusedZoneId}
                  onSelectZone={(id) => setFocusedZoneId(id)}
                  draftZone={
                    addingZone || editingZone
                      ? {
                          lat: zoneForm.lat,
                          lng: zoneForm.lng,
                          radiusM: zoneForm.radiusM,
                          name: zoneForm.name || 'New Zone Area',
                        }
                      : null
                  }
                  onPickLocation={
                    addingZone || editingZone
                      ? (pickedLat, pickedLng) =>
                          setZoneForm((prev) => ({
                            ...prev,
                            lat: pickedLat,
                            lng: pickedLng,
                            address:
                              !prev.address.trim() || prev.address.startsWith('Pinned Place')
                                ? `${prev.areaName.trim() || 'Pinned Place'} (${pickedLat.toFixed(4)}, ${pickedLng.toFixed(4)})`
                                : prev.address,
                          }))
                      : undefined
                  }
                  heightClass="h-[320px]"
                />

                {(addingZone || editingZone) && (
                  <form onSubmit={handleSaveZone} noValidate className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">
                        {editingZone
                          ? `Editing Zone "${editingZone.name}" for ${selectedBundle.profile.name}`
                          : `Create New Zone Area for ${selectedBundle.profile.name}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingZone(null);
                          setAddingZone(false);
                        }}
                        className="text-xs font-bold text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={zoneForm.name}
                        onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
                        placeholder="Zone Name (e.g. Home)"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={zoneForm.areaName}
                        onChange={(e) => setZoneForm({ ...zoneForm, areaName: e.target.value })}
                        placeholder="Zone Area / Sector"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <select
                        value={zoneForm.presetType}
                        onChange={(e) =>
                          setZoneForm({
                            ...zoneForm,
                            presetType: e.target.value as SafeZone['presetType'],
                          })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="home">Home</option>
                        <option value="school">School</option>
                        <option value="park">Park</option>
                        <option value="masjid">Masjid</option>
                        <option value="grandma">Grandma</option>
                        <option value="custom">Custom</option>
                      </select>
                      <input
                        type="text"
                        value={zoneForm.address}
                        onChange={(e) => setZoneForm({ ...zoneForm, address: e.target.value })}
                        placeholder="Place / Address (auto-filled from map or area)"
                        className="sm:col-span-3 min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">Latitude</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={zoneForm.lat}
                          onChange={(e) => setZoneForm({ ...zoneForm, lat: Number(e.target.value) })}
                          className="mt-0.5 w-full min-h-[38px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">Longitude</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={zoneForm.lng}
                          onChange={(e) => setZoneForm({ ...zoneForm, lng: Number(e.target.value) })}
                          className="mt-0.5 w-full min-h-[38px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          Area Radius: {zoneForm.radiusM}m (~{formatZoneAreaStats(zoneForm.radiusM).hectares} ha)
                        </label>
                        <input
                          type="range"
                          min={50}
                          max={500}
                          step={10}
                          value={zoneForm.radiusM}
                          onChange={(e) =>
                            setZoneForm({ ...zoneForm, radiusM: Number(e.target.value) })
                          }
                          className="mt-2 w-full accent-[#2563EB]"
                        />
                      </div>
                    </div>

                    {selectedBundle.kids.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-[11px] font-bold text-[#0F172A] mr-1">Kids:</span>
                        {selectedBundle.kids.map((k) => {
                          const checked = zoneForm.kidIds.includes(k.id);
                          return (
                            <button
                              key={k.id}
                              type="button"
                              onClick={() =>
                                setZoneForm((prev) => ({
                                  ...prev,
                                  kidIds: checked
                                    ? prev.kidIds.filter((id) => id !== k.id)
                                    : [...prev.kidIds, k.id],
                                }))
                              }
                              className={`min-h-[30px] rounded-full px-3 text-[11px] font-bold cursor-pointer ${
                                checked
                                  ? 'bg-[#2563EB] text-white'
                                  : 'border border-[#DBEAFE] bg-white text-[#475569]'
                              }`}
                            >
                              {checked ? '✓ ' : ''}
                              {k.name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      {editingZone ? 'Save Zone Changes' : 'Create Zone for Selected Account'}
                    </button>
                  </form>
                )}
              </div>

              <div className="xl:col-span-5 ks-card overflow-hidden bg-white">
                <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Zones for {selectedBundle.profile.name} ({selectedBundle.zones.length})
                  </span>
                  <button
                    type="button"
                    onClick={openAddZone}
                    className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    + Add Zone
                  </button>
                </div>

                <ul className="divide-y divide-[#DBEAFE]">
                  {selectedBundle.zones.map((z) => {
                    const stats = formatZoneAreaStats(z.radiusM);
                    return (
                      <li
                        key={z.id}
                        onClick={() => setFocusedZoneId(z.id)}
                        className={`px-5 py-4 flex flex-col gap-2.5 cursor-pointer transition ${
                          focusedZoneId === z.id ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F4F8FF]/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-sm text-[#0F172A]">{z.name}</p>
                              {z.areaName && (
                                <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                  {z.areaName}
                                </span>
                              )}
                            </div>
                            <p className="font-mono-num text-[11px] font-bold text-[#2563EB]">
                              {z.radiusM}m radius · ~{stats.hectares} ha ({stats.sqMeters.toLocaleString()} m²)
                            </p>
                            <p className="text-xs text-[#475569]">{z.address}</p>
                          </div>
                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => openEditZone(z)}
                              className="min-h-[34px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#2563EB] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runBusy(async () => {
                                  await adminFetch(
                                    `/api/admin/accounts/${selectedBundle.profile.id}/zones/${z.id}`,
                                    { method: 'DELETE' }
                                  );
                                  onShowToast(`Deleted zone "${z.name}".`);
                                })
                              }
                              className="min-h-[34px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                  {selectedBundle.zones.length === 0 && (
                    <li className="px-5 py-8 text-center text-xs text-[#475569]">
                      No Safe Zones yet for {selectedBundle.profile.name}. Click &quot;Create New Zone&quot; above.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Left Accounts List + Right Full Editor Workbench */}
      {workspaceMode === 'accounts' && (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT COLUMN: List-Based Accounts & 6 Bot Directory */}
        <aside className="xl:col-span-4 ks-card overflow-hidden">
          <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#2563EB]" />
                All Accounts ({filteredAccounts.length})
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-white border border-[#DBEAFE] p-1 text-[11px] font-bold">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'bots', label: 'Bot Users' },
                  { id: 'families', label: 'Families' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`min-h-[32px] rounded-full cursor-pointer transition ${
                    filter === f.id ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, chip KS-..."
              className="w-full min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs text-[#0F172A]"
            />
          </div>

          <ul className="divide-y divide-[#DBEAFE] bg-white max-h-[680px] overflow-y-auto">
            {filteredAccounts.map((bundle) => {
              const p = bundle.profile;
              const active = selectedBundle?.profile.id === p.id;
              const hasActiveSos = bundle.sosEvents.some((s) => s.status === 'active');
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedAccountId(p.id)}
                    className={`w-full px-4 py-3.5 text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                      active ? 'bg-[#EFF6FF]' : 'hover:bg-[#F4F8FF]/70'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            p.isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                          }`}
                        />
                        {p.isBot && <Bot className="h-3.5 w-3.5 text-[#0EA5E9] shrink-0" />}
                        <span className="text-sm font-bold text-[#0F172A] truncate">{p.name}</span>
                        <span
                          className={`text-[10px] font-extrabold ${
                            p.isOnline ? 'text-[#22C55E]' : 'text-[#EF4444]'
                          }`}
                        >
                          {p.isOnline ? 'ONLINE' : p.suspended ? 'SUSPENDED' : 'DOWN'}
                        </span>
                      </div>
                      <p className="font-mono-num text-[11px] text-[#475569] truncate">{p.email}</p>
                      <p className="text-[11px] text-[#475569]">
                        Role:{' '}
                        <strong className="text-[#2563EB] uppercase">{p.role}</strong> · Plan{' '}
                        <strong className="uppercase">{p.plan}</strong> · {bundle.kids.length}{' '}
                        kid(s)
                      </p>
                      {p.botScenario && (
                        <p className="text-[11px] font-semibold text-[#0284C7] truncate">
                          {p.botScenario}
                        </p>
                      )}
                    </div>
                    {hasActiveSos && (
                      <span className="text-[10px] font-extrabold text-[#EF4444] shrink-0">
                        SOS
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* RIGHT COLUMN: Full Account Editor Workbench */}
        {selectedBundle && (
          <section className="xl:col-span-8 ks-card overflow-hidden">
            {/* Selected Account Header */}
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-[#0F172A]">
                    {selectedBundle.profile.name}
                  </h3>
                  <span className="text-xs font-extrabold uppercase text-[#2563EB]">
                    · {selectedBundle.profile.role}
                  </span>
                  {selectedBundle.profile.isBot && (
                    <span className="text-xs font-bold text-[#0EA5E9]">· Bot Test User</span>
                  )}
                </div>
                <p className="font-mono-num text-xs text-[#475569]">
                  ID: {selectedBundle.profile.id} · {selectedBundle.profile.email} ·{' '}
                  {selectedBundle.profile.phone}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleImpersonate(selectedBundle.profile.id)}
                  className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Workspace
                </button>
                {selectedBundle.profile.id !== 'acc_superadmin' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleDeleteAccount(selectedBundle.profile.id, selectedBundle.profile.name)
                    }
                    className="min-h-[40px] rounded-full border border-[#EF4444]/40 bg-white px-3.5 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>

            {/* List-Style Sub-Section Switcher */}
            <div className="border-b border-[#DBEAFE] bg-white px-4 py-2.5 flex flex-wrap gap-2">
              {(
                [
                  { id: 'profile', label: 'Profile & Access', icon: <KeyRound className="h-3.5 w-3.5" /> },
                  {
                    id: 'kids',
                    label: `Kids & Chips (${selectedBundle.kids.length})`,
                    icon: <Cpu className="h-3.5 w-3.5" />,
                  },
                  {
                    id: 'zones',
                    label: `Safe Zones (${selectedBundle.zones.length})`,
                    icon: <MapPin className="h-3.5 w-3.5" />,
                  },
                  {
                    id: 'contacts',
                    label: `Contacts (${selectedBundle.contacts.length})`,
                    icon: <Phone className="h-3.5 w-3.5" />,
                  },
                  {
                    id: 'alerts',
                    label: `SOS & Alerts (${selectedBundle.sosEvents.length + selectedBundle.alerts.length})`,
                    icon: <Bell className="h-3.5 w-3.5" />,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    subTab === t.id
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {/* SUB-TAB 1: PROFILE & SECURITY */}
            {subTab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="p-5 space-y-4 bg-white">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Full Name</label>
                    <input
                      type="text"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Email / Login ID</label>
                    <input
                      type="text"
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Phone (+92)</label>
                    <input
                      type="tel"
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Relationship</label>
                    <input
                      type="text"
                      value={profRel}
                      onChange={(e) => setProfRel(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Role</label>
                    <select
                      value={profRole}
                      onChange={(e) => setProfRole(e.target.value as UserRole)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    >
                      <option value="parent">parent</option>
                      <option value="guardian">guardian (View-Only)</option>
                      <option value="superadmin">superadmin</option>
                    </select>
                  </div>
                  {selectedBundle.profile.id !== 'acc_superadmin' && (
                    <div>
                      <label className="block text-xs font-bold text-[#0F172A]">
                        Department Position (HR / Finance / Support)
                      </label>
                      <select
                        value={profPosition}
                        onChange={(e) => {
                          const next = e.target.value as PortalPosition;
                          setProfPosition(next);
                          setProfPortalOnly(next !== 'standard');
                        }}
                        className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm font-semibold"
                      >
                        {PORTAL_POSITION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">Subscription Plan</label>
                    <select
                      value={profPlan}
                      onChange={(e) => setProfPlan(e.target.value as 'free' | 'plus')}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    >
                      <option value="plus">Plus (Unlimited)</option>
                      <option value="free">Free (1 Kid / 1 Zone)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      History Retention
                    </label>
                    <select
                      value={profRetention}
                      onChange={(e) => setProfRetention(Number(e.target.value) as 7 | 30 | 90)}
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    >
                      <option value={7}>7 Days</option>
                      <option value={30}>30 Days</option>
                      <option value={90}>90 Days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Location Visibility
                    </label>
                    <select
                      value={profVisibility}
                      onChange={(e) =>
                        setProfVisibility(
                          e.target.value as 'parent_only' | 'parent_and_guardians'
                        )
                      }
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    >
                      <option value="parent_and_guardians">Parent + Guardians</option>
                      <option value="parent_only">Parent Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Reset Password (optional)
                    </label>
                    <input
                      type="text"
                      value={profNewPassword}
                      onChange={(e) => setProfNewPassword(e.target.value)}
                      placeholder="Leave blank to keep existing"
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Reset 4-Digit SOS PIN (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={profNewPin}
                      onChange={(e) => setProfNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 1234"
                      className="mt-1 w-full min-h-[44px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-sm"
                    />
                  </div>
                </div>

                <ul className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] divide-y divide-[#DBEAFE] text-xs font-bold text-[#0F172A]">
                  {profPosition !== 'standard' && selectedBundle.profile.id !== 'acc_superadmin' && (
                    <li className="px-4 py-3 flex items-center justify-between text-[#2563EB]">
                      <span>Only Access Assigned Department Portal ({profPosition.replace('_', ' ').toUpperCase()})</span>
                      <input
                        type="checkbox"
                        checked={profPortalOnly}
                        onChange={(e) => setProfPortalOnly(e.target.checked)}
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                    </li>
                  )}
                  <li className="px-4 py-3 flex items-center justify-between">
                    <span>Only User Uses Mode (Hide Admin / Bot Tools)</span>
                    <input
                      type="checkbox"
                      checked={profUserUsesOnly}
                      onChange={(e) => setProfUserUsesOnly(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </li>
                  <li className="px-4 py-3 flex items-center justify-between">
                    <span>2FA Verification Enabled on Login</span>
                    <input
                      type="checkbox"
                      checked={prof2FA}
                      onChange={(e) => setProf2FA(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </li>
                  <li className="px-4 py-3 flex items-center justify-between">
                    <span>Bot Test User Flag</span>
                    <input
                      type="checkbox"
                      checked={profIsBot}
                      onChange={(e) => setProfIsBot(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </li>
                  {selectedBundle.profile.id !== 'acc_superadmin' && (
                    <li className="px-4 py-3 flex items-center justify-between text-[#EF4444]">
                      <span>Suspend Account Access</span>
                      <input
                        type="checkbox"
                        checked={profSuspended}
                        onChange={(e) => setProfSuspended(e.target.checked)}
                        className="h-4 w-4 accent-[#EF4444]"
                      />
                    </li>
                  )}
                </ul>

                {selectedBundle.profile.role !== 'superadmin' && (
                  <div className="rounded-xl border border-[#DBEAFE] bg-white overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F4F8FF] border-b border-[#DBEAFE] flex items-center justify-between text-xs font-bold text-[#0F172A]">
                      <span>User Uses Options ({profAllowedTabs.length} Enabled)</span>
                      <button
                        type="button"
                        onClick={() => setProfAllowedTabs([...DEFAULT_USER_TABS])}
                        className="text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Enable All
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DBEAFE]">
                      {USER_USES_OPTIONS.map((opt) => (
                        <label
                          key={opt.key}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer"
                        >
                          <span>{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={profAllowedTabs.includes(opt.key)}
                            onChange={() =>
                              toggleAllowedTab(profAllowedTabs, setProfAllowedTabs, opt.key)
                            }
                            className="h-4 w-4 accent-[#2563EB]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {profIsBot && (
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      Bot Test Scenario Label
                    </label>
                    <input
                      type="text"
                      value={profBotScenario}
                      onChange={(e) => setProfBotScenario(e.target.value)}
                      className="mt-1 w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-2 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  Save Account Changes
                </button>
              </form>
            )}

            {/* SUB-TAB 2: KIDS & CHIPS */}
            {subTab === 'kids' && (
              <div className="divide-y divide-[#DBEAFE] bg-white">
                <div className="px-5 py-3.5 bg-[#F4F8FF]/60 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Kids &amp; Paired GPS Hardware Chips
                  </span>
                  <button
                    type="button"
                    onClick={openAddKid}
                    className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Kid / Chip
                  </button>
                </div>

                {(editingKid || addingKid) && (
                  <form onSubmit={handleSaveKid} className="p-5 bg-[#EFF6FF] space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">
                        {editingKid ? `Editing ${editingKid.name} (${editingKid.chipId})` : 'Add New Kid & Chip'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKid(null);
                          setAddingKid(false);
                        }}
                        className="text-xs font-bold text-[#475569] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <input
                        type="text"
                        value={kidForm.name}
                        onChange={(e) => setKidForm({ ...kidForm, name: e.target.value })}
                        placeholder="Child Name"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                        required
                      />
                      <input
                        type="number"
                        value={kidForm.age}
                        onChange={(e) => setKidForm({ ...kidForm, age: Number(e.target.value) })}
                        placeholder="Age"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <select
                        value={kidForm.gender}
                        onChange={(e) =>
                          setKidForm({ ...kidForm, gender: e.target.value as 'Girl' | 'Boy' })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="Girl">Girl</option>
                        <option value="Boy">Boy</option>
                      </select>
                      <input
                        type="text"
                        value={kidForm.chipId}
                        onChange={(e) =>
                          setKidForm({ ...kidForm, chipId: e.target.value.toUpperCase() })
                        }
                        placeholder="KS-882341"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs font-bold"
                        required
                      />
                      <select
                        value={kidForm.deviceType}
                        onChange={(e) =>
                          setKidForm({ ...kidForm, deviceType: e.target.value as DeviceType })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="watch">Watch</option>
                        <option value="bracelet">Bracelet</option>
                        <option value="pony_clip">Pony Clip</option>
                      </select>
                      <select
                        value={kidForm.status}
                        onChange={(e) =>
                          setKidForm({ ...kidForm, status: e.target.value as KidStatus })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="safe">Status: Safe</option>
                        <option value="moving">Status: Moving</option>
                        <option value="outside_zone">Status: Outside Zone</option>
                        <option value="low_battery">Status: Low Battery</option>
                        <option value="sos">Status: SOS</option>
                      </select>
                      <input
                        type="text"
                        value={kidForm.statusLabel}
                        onChange={(e) => setKidForm({ ...kidForm, statusLabel: e.target.value })}
                        placeholder="Status Label"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={kidForm.currentPlace}
                        onChange={(e) => setKidForm({ ...kidForm, currentPlace: e.target.value })}
                        placeholder="Current Place"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={kidForm.school}
                        onChange={(e) => setKidForm({ ...kidForm, school: e.target.value })}
                        placeholder="School"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={kidForm.className}
                        onChange={(e) => setKidForm({ ...kidForm, className: e.target.value })}
                        placeholder="Class"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={kidForm.bloodGroup}
                        onChange={(e) => setKidForm({ ...kidForm, bloodGroup: e.target.value })}
                        placeholder="Blood Group"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={kidForm.allergies}
                        onChange={(e) => setKidForm({ ...kidForm, allergies: e.target.value })}
                        placeholder="Allergies"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={kidForm.batteryPct}
                        onChange={(e) =>
                          setKidForm({ ...kidForm, batteryPct: Number(e.target.value) })
                        }
                        placeholder="Battery %"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                      <select
                        value={kidForm.signalBars}
                        onChange={(e) =>
                          setKidForm({
                            ...kidForm,
                            signalBars: Number(e.target.value) as 1 | 2 | 3 | 4,
                          })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value={4}>Signal: 4/4</option>
                        <option value={3}>Signal: 3/4</option>
                        <option value={2}>Signal: 2/4</option>
                        <option value={1}>Signal: 1/4</option>
                      </select>
                      <input
                        type="number"
                        step="0.0001"
                        value={kidForm.lat}
                        onChange={(e) => setKidForm({ ...kidForm, lat: Number(e.target.value) })}
                        placeholder="Latitude"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        value={kidForm.lng}
                        onChange={(e) => setKidForm({ ...kidForm, lng: Number(e.target.value) })}
                        placeholder="Longitude"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white cursor-pointer"
                    >
                      {editingKid ? 'Save Kid & Chip Specs' : 'Add Kid & Chip'}
                    </button>
                  </form>
                )}

                <ul className="divide-y divide-[#DBEAFE]">
                  {selectedBundle.kids.map((k) => (
                    <li
                      key={k.id}
                      className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-sm text-[#0F172A]">
                          {k.name}, {k.age} ·{' '}
                          <span className="font-mono-num text-[#2563EB]">{k.chipId}</span> (
                          {k.deviceType.replace('_', ' ')})
                        </p>
                        <p className="text-[#475569]">
                          Status: <strong>{k.statusLabel}</strong> · {k.currentPlace} · Battery{' '}
                          <span className="font-mono-num">{k.batteryPct}%</span> · Signal{' '}
                          <span className="font-mono-num">{k.signalBars}/4</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditKid(k)}
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/sos/trigger`,
                                { method: 'POST', body: JSON.stringify({ kidId: k.id }) }
                              );
                              onShowToast(`Triggered SOS for ${k.name}.`);
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#EF4444]/40 bg-white px-3 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          SOS
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/kids/${k.id}`,
                                { method: 'DELETE' }
                              );
                              onShowToast(`Removed ${k.name}.`);
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                  {selectedBundle.kids.length === 0 && (
                    <li className="px-5 py-6 text-center text-xs text-[#475569]">
                      No kids paired on this account yet.
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* SUB-TAB 3: SAFE ZONES */}
            {subTab === 'zones' && (
              <div className="divide-y divide-[#DBEAFE] bg-white">
                <div className="px-5 py-3.5 bg-[#F4F8FF]/60 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Safe Zones (Geofences)
                  </span>
                  <button
                    type="button"
                    onClick={openAddZone}
                    className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Safe Zone
                  </button>
                </div>

                {(editingZone || addingZone) && (
                  <form onSubmit={handleSaveZone} noValidate className="p-5 bg-[#EFF6FF] space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={zoneForm.name}
                        onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
                        placeholder="Zone Name"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={zoneForm.areaName}
                        onChange={(e) => setZoneForm({ ...zoneForm, areaName: e.target.value })}
                        placeholder="Zone Area / Sector"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <select
                        value={zoneForm.presetType}
                        onChange={(e) =>
                          setZoneForm({
                            ...zoneForm,
                            presetType: e.target.value as SafeZone['presetType'],
                          })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="home">Home</option>
                        <option value="school">School</option>
                        <option value="park">Park</option>
                        <option value="masjid">Masjid</option>
                        <option value="grandma">Grandma</option>
                        <option value="custom">Custom</option>
                      </select>
                      <input
                        type="text"
                        value={zoneForm.address}
                        onChange={(e) => setZoneForm({ ...zoneForm, address: e.target.value })}
                        placeholder="Place / Address (optional if area set)"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                      <input
                        type="number"
                        min={50}
                        max={500}
                        value={zoneForm.radiusM}
                        onChange={(e) =>
                          setZoneForm({ ...zoneForm, radiusM: Number(e.target.value) })
                        }
                        placeholder="Radius (m)"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        value={zoneForm.lat}
                        onChange={(e) => setZoneForm({ ...zoneForm, lat: Number(e.target.value) })}
                        placeholder="Latitude"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        value={zoneForm.lng}
                        onChange={(e) => setZoneForm({ ...zoneForm, lng: Number(e.target.value) })}
                        placeholder="Longitude"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs font-bold text-[#0F172A]">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={zoneForm.alertOnEnter}
                          onChange={(e) =>
                            setZoneForm({ ...zoneForm, alertOnEnter: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        Alert On Enter
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={zoneForm.alertOnLeave}
                          onChange={(e) =>
                            setZoneForm({ ...zoneForm, alertOnLeave: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        Alert On Leave
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={zoneForm.schoolHoursOnly}
                          onChange={(e) =>
                            setZoneForm({ ...zoneForm, schoolHoursOnly: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        School Hours Only ({zoneForm.schoolHoursRange})
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[40px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white cursor-pointer"
                      >
                        {editingZone ? 'Save Zone' : 'Create Zone'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingZone(null);
                          setAddingZone(false);
                        }}
                        className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <ul className="divide-y divide-[#DBEAFE]">
                  {selectedBundle.zones.map((z) => (
                    <li
                      key={z.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-sm text-[#0F172A]">
                          {z.name}
                          {z.areaName ? ` (${z.areaName})` : ''} ·{' '}
                          <span className="font-mono-num text-[#2563EB]">
                            {z.radiusM}m (~{formatZoneAreaStats(z.radiusM).hectares} ha)
                          </span>
                        </p>
                        <p className="text-[#475569]">
                          {z.address} · Enter: {z.alertOnEnter ? 'On' : 'Off'} · Leave:{' '}
                          {z.alertOnLeave ? 'On' : 'Off'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditZone(z)}
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#2563EB] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/zones/${z.id}`,
                                { method: 'DELETE' }
                              );
                              onShowToast(`Deleted zone ${z.name}.`);
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* SUB-TAB 4: CONTACTS */}
            {subTab === 'contacts' && (
              <div className="divide-y divide-[#DBEAFE] bg-white">
                <div className="px-5 py-3.5 bg-[#F4F8FF]/60 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Emergency Contacts &amp; Guardians
                  </span>
                  <button
                    type="button"
                    onClick={openAddContact}
                    className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Contact
                  </button>
                </div>

                {(editingContact || addingContact) && (
                  <form onSubmit={handleSaveContact} className="p-5 bg-[#EFF6FF] space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        placeholder="Contact Name"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                        required
                      />
                      <input
                        type="tel"
                        value={contactForm.phone}
                        onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                        placeholder="+92 300 5550199"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-xs"
                        required
                      />
                      <input
                        type="text"
                        value={contactForm.relationship}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, relationship: e.target.value })
                        }
                        placeholder="Relationship"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contactForm.isPrimary}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, isPrimary: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        Primary Emergency Contact
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[38px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white cursor-pointer"
                      >
                        Save Contact
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingContact(null);
                          setAddingContact(false);
                        }}
                        className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <ul className="divide-y divide-[#DBEAFE]">
                  {selectedBundle.contacts.map((c) => (
                    <li
                      key={c.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-sm text-[#0F172A]">
                          {c.name} · {c.relationship}{' '}
                          {c.isPrimary && <span className="text-xs text-[#2563EB]">· Primary</span>}
                        </p>
                        <p className="font-mono-num text-[#475569]">{c.phone}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditContact(c)}
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#2563EB] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/contacts/${c.id}`,
                                { method: 'DELETE' }
                              );
                              onShowToast(`Deleted contact ${c.name}.`);
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* SUB-TAB 5: SOS & ALERTS */}
            {subTab === 'alerts' && (
              <div className="divide-y divide-[#DBEAFE] bg-white">
                <div className="px-5 py-3.5 bg-[#F4F8FF]/60 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A]">
                    SOS Override &amp; Alerts Editor
                  </span>
                  {selectedBundle.kids[0] && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runBusy(async () => {
                          await adminFetch(
                            `/api/admin/accounts/${selectedBundle.profile.id}/sos/trigger`,
                            {
                              method: 'POST',
                              body: JSON.stringify({ kidId: selectedBundle.kids[0].id }),
                            }
                          );
                          onShowToast(`Triggered SOS on ${selectedBundle.kids[0].name}.`);
                        })
                      }
                      className="min-h-[36px] rounded-full bg-[#EF4444] px-4 text-xs font-bold text-white cursor-pointer"
                    >
                      Trigger Test SOS
                    </button>
                  )}
                </div>

                {selectedBundle.sosEvents.map((s) => (
                  <div
                    key={s.id}
                    className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                      s.status === 'active' ? 'bg-[#EF4444]/5' : ''
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm text-[#0F172A]">
                        SOS: {s.kidName} ({s.chipId}) ·{' '}
                        <span
                          className={
                            s.status === 'active' ? 'text-[#EF4444]' : 'text-[#22C55E]'
                          }
                        >
                          {s.status.toUpperCase()}
                        </span>
                      </p>
                      <p className="text-[#475569]">
                        {s.placeName} · Started {new Date(s.startedAt).toLocaleString()}
                      </p>
                    </div>
                    {s.status === 'active' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/sos/${s.id}/resolve`,
                                { method: 'POST', body: JSON.stringify({ falseAlarm: false }) }
                              );
                              onShowToast('SOS force-resolved by Super Admin.');
                            })
                          }
                          className="min-h-[36px] rounded-full bg-[#22C55E] px-4 text-xs font-bold text-white cursor-pointer"
                        >
                          Force Resolve (No PIN)
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/sos/${s.id}/resolve`,
                                { method: 'POST', body: JSON.stringify({ falseAlarm: true }) }
                              );
                              onShowToast('Marked False Alarm by Super Admin.');
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#475569] cursor-pointer"
                        >
                          False Alarm
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {editingAlert && (
                  <form onSubmit={handleSaveAlert} className="p-5 bg-[#EFF6FF] space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={alertForm.title}
                        onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })}
                        placeholder="Alert Title"
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                        required
                      />
                      <select
                        value={alertForm.status}
                        onChange={(e) =>
                          setAlertForm({
                            ...alertForm,
                            status: e.target.value as 'active' | 'resolved',
                          })
                        }
                        className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      >
                        <option value="active">Active</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={alertForm.message}
                      onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
                      placeholder="Alert Message"
                      className="w-full min-h-[40px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                      required
                    />
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={alertForm.read}
                          onChange={(e) => setAlertForm({ ...alertForm, read: e.target.checked })}
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        Mark Read
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[38px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white cursor-pointer"
                      >
                        Save Alert
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAlert(null)}
                        className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <ul className="divide-y divide-[#DBEAFE]">
                  {selectedBundle.alerts.map((al) => (
                    <li
                      key={al.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0F172A] truncate">
                          {al.title} ·{' '}
                          <span
                            className={
                              al.status === 'active' ? 'text-[#EF4444]' : 'text-[#22C55E]'
                            }
                          >
                            {al.status.toUpperCase()}
                          </span>
                        </p>
                        <p className="text-[#475569] truncate">{al.message}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAlert(al);
                            setAlertForm({
                              title: al.title,
                              message: al.message,
                              status: al.status,
                              read: al.read,
                            });
                          }}
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#2563EB] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runBusy(async () => {
                              await adminFetch(
                                `/api/admin/accounts/${selectedBundle.profile.id}/alerts/${al.id}`,
                                { method: 'DELETE' }
                              );
                              onShowToast('Alert deleted.');
                            })
                          }
                          className="min-h-[36px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
      )}
    </div>
  );
};
