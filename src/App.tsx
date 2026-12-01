import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  CreditCard,
  FileText,
  Headphones,
  History,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  PhoneCall,
  Plus,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AdminOverviewPayload,
  DeviceType,
  FamilyStatePayload,
  Kid,
  ParentProfile,
  PortalPosition,
  SafeZone,
  ShareLocationLink,
  UserTabKey,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { BrandFooter } from './components/BrandFooter';
import { CoppaTermsContent, CoppaTermsModal } from './components/CoppaTermsView';
import { DashboardView } from './components/DashboardView';
import { DepartmentPortalView } from './components/DepartmentPortalView';
import { LiveMapView } from './components/LiveMapView';
import { SafeZonesView, type ZoneTargetAccountOption } from './components/SafeZonesView';
import { AlertsView } from './components/AlertsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { SuperAdminView } from './components/SuperAdminView';
import { SOSOverlay } from './components/SOSOverlay';
import { CommModal, DeviceModal, PairKidModal } from './components/Modals';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  loadOfflineLocationSnapshot,
  saveOfflineLocationSnapshot,
  useOnlineStatus,
} from './hooks/usePWAInstall';

type AppTab = UserTabKey | 'admin' | 'portal';

function isPortalOnlyUser(u: ParentProfile): boolean {
  return (
    u.role !== 'superadmin' &&
    Boolean(u.portalPosition) &&
    u.portalPosition !== 'standard' &&
    u.portalOnlyAccess !== false
  );
}

function getPortalTabLabel(pos?: PortalPosition): string {
  if (pos === 'hr') return 'HR Portal';
  if (pos === 'finance') return 'Finance Portal';
  if (pos === 'customer_support') return 'Support Portal';
  return 'Department Portal';
}

const ALL_USER_TAB_KEYS: UserTabKey[] = [
  'dashboard',
  'map',
  'zones',
  'alerts',
  'reports',
  'settings',
  'coppa',
];

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function App() {
  const isOnline = useOnlineStatus();

  // Bearer token held strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [familyState, setFamilyState] = useState<FamilyStatePayload | null>(null);
  const [superAdminBackup, setSuperAdminBackup] = useState<{
    token: string;
    state: FamilyStatePayload;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedKidId, setSelectedKidId] = useState<string | null>(null);
  const [zoneAdminOverview, setZoneAdminOverview] = useState<AdminOverviewPayload | null>(null);
  const [zoneTargetAccountId, setZoneTargetAccountId] = useState<string>('acc_superadmin');

  // Modals & Overlays
  const [sosMinimized, setSosMinimized] = useState(false);
  const [pairModalKid, setPairModalKid] = useState<Kid | null | undefined>(undefined);
  const [deviceModalKid, setDeviceModalKid] = useState<Kid | null>(null);
  const [commModalKid, setCommModalKid] = useState<Kid | null>(null);
  const [sosHistoryKid, setSosHistoryKid] = useState<Kid | null>(null);
  const [activeCall, setActiveCall] = useState<{ label: string; phone: string } | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const [showPublicCoppaModal, setShowPublicCoppaModal] = useState(false);

  const [publicShareData, setPublicShareData] = useState<{
    kidName: string;
    statusLabel: string;
    currentPlace: string;
    lat: number;
    lng: number;
    gpsAccuracyM: number;
    batteryPct: number;
    lastSyncAt: string;
    expiresAt: string;
  } | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareToken = params.get('share');
    if (shareToken) {
      fetch(`/api/share/${encodeURIComponent(shareToken)}`)
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Share link expired');
          setPublicShareData(data);
        })
        .catch((err) => {
          setShareError(err instanceof Error ? err.message : 'Unable to load shared location');
        });
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener('state', (evt) => {
      try {
        const next = JSON.parse((evt as MessageEvent).data) as FamilyStatePayload;
        setFamilyState(next);
        saveOfflineLocationSnapshot(next);
      } catch {
        // Ignore parse issues
      }
    });
    return () => {
      es.close();
    };
  }, [token]);

  useEffect(() => {
    if (!isOnline && !familyState) {
      const snap = loadOfflineLocationSnapshot<FamilyStatePayload>();
      if (snap?.data) {
        setFamilyState(snap.data);
      }
    }
  }, [isOnline, familyState]);

  useEffect(() => {
    if (!familyState) return;
    const u = familyState.user;
    if (u.suspended && u.role !== 'superadmin') {
      setToken(null);
      setFamilyState(null);
      setToastBanner('Account has been marked Down / Suspended by Super Administrator.');
      return;
    }
    if (u.role === 'superadmin') return;
    if (isPortalOnlyUser(u)) {
      if (activeTab !== 'portal') {
        setActiveTab('portal');
      }
      return;
    }
    const hasPortalTab = Boolean(u.portalPosition && u.portalPosition !== 'standard');
    const permitted: UserTabKey[] =
      u.allowedTabs && u.allowedTabs.length > 0 ? u.allowedTabs : ALL_USER_TAB_KEYS;
    if (activeTab === 'portal' && hasPortalTab) return;
    if (activeTab === 'admin' || !permitted.includes(activeTab as UserTabKey)) {
      setActiveTab(permitted[0] || 'dashboard');
    }
  }, [familyState, activeTab]);

  useEffect(() => {
    if (!token || familyState?.user.role !== 'superadmin' || activeTab !== 'zones') return;
    fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.overview) {
          setZoneAdminOverview(data.overview as AdminOverviewPayload);
        }
      })
      .catch(() => {
        // Ignore transient fetch issues
      });
  }, [token, familyState?.user.role, activeTab]);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 4000);
  };

  const apiCall = async <T = { state: FamilyStatePayload }>(
    url: string,
    options: RequestInit = {}
  ): Promise<T> => {
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    if (data.state) {
      setFamilyState(data.state);
      saveOfflineLocationSnapshot(data.state);
    }
    return data as T;
  };

  // Public 30-min Live Share Link Screen
  if (publicShareData || shareError) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F4F8FF] text-[#0F172A]">
        <div className="ks-header-gradient border-b border-[#DBEAFE] px-4 py-4">
          <div className="mx-auto flex max-w-2xl items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Shield className="h-6 w-6 text-[#2563EB]" />
              <span className="font-display text-lg font-bold">Kinder Shield Live Share</span>
            </div>
            <button
              type="button"
              onClick={() => {
                window.history.replaceState({}, '', '/');
                setPublicShareData(null);
                setShareError(null);
              }}
              className="min-h-[40px] rounded-full bg-white px-4 text-xs font-bold text-[#0F172A] border border-[#DBEAFE] cursor-pointer"
            >
              Open Parent App
            </button>
          </div>
        </div>
        <main className="mx-auto w-full max-w-2xl flex-1 p-4 flex items-center justify-center">
          <div className="ks-card w-full p-6 space-y-4">
            {shareError ? (
              <p className="text-center font-bold text-[#EF4444]">{shareError}</p>
            ) : (
              publicShareData && (
                <>
                  <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                    {publicShareData.kidName}&apos;s Shared Live Location
                  </h2>
                  <p className="text-sm font-semibold text-[#2563EB]">
                    {publicShareData.statusLabel} · {publicShareData.currentPlace}
                  </p>
                  <ul className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] divide-y divide-[#DBEAFE] font-mono-num text-xs">
                    <li className="px-4 py-2.5 flex justify-between">
                      <span className="text-[#475569]">Coordinates</span>
                      <span>
                        {publicShareData.lat.toFixed(5)}, {publicShareData.lng.toFixed(5)}
                      </span>
                    </li>
                    <li className="px-4 py-2.5 flex justify-between">
                      <span className="text-[#475569]">Accuracy &amp; Battery</span>
                      <span>
                        ±{publicShareData.gpsAccuracyM} m · {publicShareData.batteryPct}%
                      </span>
                    </li>
                    <li className="px-4 py-2.5 flex justify-between">
                      <span className="text-[#475569]">Expires</span>
                      <span>{new Date(publicShareData.expiresAt).toLocaleTimeString()}</span>
                    </li>
                  </ul>
                </>
              )
            )}
          </div>
        </main>
        <BrandFooter
          showVersion={true}
          variant="white"
          onOpenCoppaTerms={() => setShowPublicCoppaModal(true)}
        />
        {showPublicCoppaModal && (
          <CoppaTermsModal onClose={() => setShowPublicCoppaModal(false)} />
        )}
      </div>
    );
  }

  if (!token || !familyState) {
    return (
      <AuthScreen
        onAuthenticated={(newToken, state) => {
          setToken(newToken);
          setFamilyState(state);
          setSuperAdminBackup(null);
          saveOfflineLocationSnapshot(state);
          if (state.kids[0]) setSelectedKidId(state.kids[0].id);
          if (state.user.role === 'superadmin') {
            setActiveTab('admin');
          } else if (isPortalOnlyUser(state.user)) {
            setActiveTab('portal');
          } else {
            const permitted =
              state.user.allowedTabs && state.user.allowedTabs.length > 0
                ? state.user.allowedTabs
                : ALL_USER_TAB_KEYS;
            setActiveTab(permitted[0] || 'dashboard');
          }
        }}
      />
    );
  }

  const { user, kids, zones, contacts, sosEvents, alerts, voiceMessages, weeklyReport } =
    familyState;
  const activeSOS = sosEvents.find((s) => s.status === 'active') || null;
  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const handleSaveKidOrPair = async (payload: {
    id?: string;
    name: string;
    age: number;
    gender: 'Girl' | 'Boy';
    school: string;
    className: string;
    bloodGroup: string;
    allergies: string;
    chipId: string;
    deviceType: DeviceType;
    pinColor?: string;
  }) => {
    if (payload.id) {
      await apiCall(`/api/kids/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      showToast(`${payload.name}'s profile updated.`);
    } else {
      await apiCall('/api/kids', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(`${payload.name} paired with ${payload.chipId}!`);
    }
  };

  const handleSimulateSOS = async (
    kidId: string,
    triggerType: 'button_3s' | 'fall_detection' = 'button_3s'
  ) => {
    await apiCall(`/api/kids/${kidId}/simulate-sos`, {
      method: 'POST',
      body: JSON.stringify({ triggerType }),
    });
    setSosMinimized(false);
  };

  const handleResolveSOS = async (sosId: string, pin: string, falseAlarm: boolean) => {
    await apiCall(`/api/sos/${sosId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ pin, falseAlarm }),
    });
    setSosMinimized(false);
    showToast(falseAlarm ? 'SOS marked as False Alarm.' : 'SOS resolved safely.');
  };

  const handleShareLiveLocation = async (kidId: string): Promise<ShareLocationLink | null> => {
    const data = await apiCall<{ link: ShareLocationLink; state: FamilyStatePayload }>(
      `/api/kids/${kidId}/share-link`,
      { method: 'POST' }
    );
    showToast('30-minute live share link created!');
    return data.link;
  };

  const handleExportData = () => {
    if (!token) return;
    fetch('/api/export', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'kinder-shield-data-export.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Family safety data exported.');
      });
  };

  const handleLogout = () => {
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
    setFamilyState(null);
    setSuperAdminBackup(null);
  };

  const portalOnly = isPortalOnlyUser(user);
  const hasDepartmentPortal = Boolean(user.portalPosition && user.portalPosition !== 'standard');
  const portalIcon =
    user.portalPosition === 'finance' ? (
      <CreditCard className="h-5 w-5" />
    ) : user.portalPosition === 'customer_support' ? (
      <Headphones className="h-5 w-5" />
    ) : (
      <Briefcase className="h-5 w-5" />
    );

  const allowedUserTabs: UserTabKey[] =
    user.role === 'superadmin'
      ? ALL_USER_TAB_KEYS
      : portalOnly
      ? []
      : user.allowedTabs && user.allowedTabs.length > 0
      ? user.allowedTabs
      : ALL_USER_TAB_KEYS;

  const canAccessTab = (tab: AppTab): boolean => {
    if (tab === 'admin') return user.role === 'superadmin';
    if (tab === 'portal') return hasDepartmentPortal;
    if (portalOnly) return false;
    return allowedUserTabs.includes(tab);
  };

  const allNavTabs: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    ...(user.role === 'superadmin'
      ? [{ id: 'admin' as const, label: 'Super Admin', icon: <ShieldCheck className="h-5 w-5" /> }]
      : []),
    ...(hasDepartmentPortal
      ? [
          {
            id: 'portal' as const,
            label: getPortalTabLabel(user.portalPosition),
            icon: portalIcon,
          },
        ]
      : []),
    { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'map', label: 'Live Map', icon: <MapIcon className="h-5 w-5" /> },
    { id: 'zones', label: 'Safe Zones', icon: <MapPin className="h-5 w-5" /> },
    { id: 'alerts', label: 'Alerts', icon: <Bell className="h-5 w-5" />, badge: unreadAlerts },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-5 w-5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
    { id: 'coppa', label: 'COPPA & Terms', icon: <FileText className="h-5 w-5" /> },
  ];

  const navTabs = allNavTabs.filter((item) => canAccessTab(item.id));

  const mobileTabs: Array<{ id: AppTab; label: string; icon: React.ReactNode; badge?: number }> = [
    ...(user.role === 'superadmin'
      ? [{ id: 'admin' as const, label: 'Admin', icon: <ShieldCheck className="h-5 w-5" /> }]
      : []),
    ...(hasDepartmentPortal
      ? [
          {
            id: 'portal' as const,
            label: getPortalTabLabel(user.portalPosition),
            icon: portalIcon,
          },
        ]
      : []),
    { id: 'dashboard' as const, label: 'Home', icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'map' as const, label: 'Map', icon: <MapIcon className="h-5 w-5" /> },
    { id: 'zones' as const, label: 'Zones', icon: <MapPin className="h-5 w-5" /> },
    { id: 'alerts' as const, label: 'Alerts', icon: <Bell className="h-5 w-5" />, badge: unreadAlerts },
    { id: 'reports' as const, label: 'Reports', icon: <BarChart3 className="h-5 w-5" /> },
    { id: 'settings' as const, label: 'Settings', icon: <Settings className="h-5 w-5" /> },
    { id: 'coppa' as const, label: 'COPPA', icon: <FileText className="h-5 w-5" /> },
  ].filter((item) => canAccessTab(item.id));

  const todayShort = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen flex bg-[#F4F8FF] text-[#0F172A]">
      {/* DESKTOP LIST-BASED LEFT SIDEBAR */}
      <aside className="hidden lg:flex lg:w-[250px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#DBEAFE] z-30">
        <div className="ks-header-gradient border-b border-[#DBEAFE] px-5 py-4">
          <button
            type="button"
            onClick={() => setActiveTab(navTabs[0]?.id || 'dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img
              src="/src/assets/images/kinder_shield_logo_1796044341044.jpg"
              alt="Kinder Shield"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl border border-[#DBEAFE] bg-white object-cover shrink-0"
            />
            <div>
              <span className="font-display text-lg font-bold text-[#0F172A] block leading-tight">
                Kinder Shield
              </span>
              <span className="text-[11px] font-semibold text-[#2563EB]">
                Family Safety Hub
              </span>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto" aria-label="Sidebar Navigation">
          <ul className="divide-y divide-[#DBEAFE]">
            {navTabs.map((item) => {
              const active = activeTab === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[48px] px-4 flex items-center justify-between text-sm font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#475569] hover:bg-[#F4F8FF] hover:text-[#0F172A]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span
                        className={`font-mono-num text-xs font-extrabold ${
                          active ? 'text-white' : 'text-[#EF4444]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="p-4 border-t border-[#DBEAFE] space-y-3 bg-[#F4F8FF]">
          {user.role !== 'guardian' && !portalOnly && (
            <button
              type="button"
              onClick={() => setPairModalKid(null)}
              className="w-full min-h-[44px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Pair New Chip
            </button>
          )}
          <div className="text-xs">
            <p className="font-bold text-[#0F172A] truncate">
              {user.name} · {user.relationship}
            </p>
            <p className="font-mono-num text-[#475569] truncate">{user.email || user.phone}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE COLUMN */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px] pb-16 lg:pb-0">
        {/* Compact Blue & White Header */}
        <header className="sticky top-0 z-20 ks-header-gradient border-b border-[#DBEAFE] px-4 sm:px-6 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/src/assets/images/kinder_shield_logo_1796044341044.jpg"
                alt="Kinder Shield"
                referrerPolicy="no-referrer"
                className="lg:hidden h-9 w-9 rounded-xl border border-[#DBEAFE] bg-white object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-base sm:text-lg font-bold text-[#0F172A] truncate">
                  {getGreeting()}, {user.name}
                </p>
                <p className="text-[11px] font-semibold text-[#475569]">
                  {todayShort} ·{' '}
                  {user.role === 'superadmin'
                    ? 'Super Administrator Global Control'
                    : portalOnly
                    ? `${getPortalTabLabel(user.portalPosition)} Only Access`
                    : user.role === 'guardian'
                    ? 'Guardian View-Only'
                    : user.isBot
                    ? 'Bot Test User'
                    : user.userUsesOnly
                    ? 'User-Only Mode'
                    : 'Parent Control'}
                </p>
              </div>
            </div>

            {!portalOnly && (
              <div className="hidden md:flex items-center gap-2">
                {kids.map((k) => {
                  const selected = selectedKidId === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setSelectedKidId(k.id);
                        if (activeTab !== 'dashboard' && activeTab !== 'map' && canAccessTab('map')) {
                          setActiveTab('map');
                        }
                      }}
                      className={`min-h-[38px] rounded-full px-3 py-1 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        selected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white border border-[#DBEAFE] text-[#0F172A] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {k.photoUrl ? (
                        <img
                          src={k.photoUrl}
                          alt={k.name}
                          referrerPolicy="no-referrer"
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : null}
                      <span>{k.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {superAdminBackup && (
                <button
                  type="button"
                  onClick={() => {
                    setToken(superAdminBackup.token);
                    setFamilyState(superAdminBackup.state);
                    setSuperAdminBackup(null);
                    setActiveTab('admin');
                    showToast('Returned to Super Administrator Console.');
                  }}
                  className="min-h-[40px] rounded-full bg-[#0F172A] px-3.5 text-xs font-bold text-white hover:bg-[#1E293B] transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Back to Super Admin
                </button>
              )}
              <PWAInstallButton compact />
              {activeSOS ? (
                <button
                  type="button"
                  onClick={() => setSosMinimized(false)}
                  className="min-h-[40px] rounded-full bg-[#EF4444] px-4 text-xs font-bold text-white animate-sos-ring whitespace-nowrap flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="h-4 w-4" />
                  SOS Active
                </button>
              ) : canAccessTab('map') ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('map')}
                  className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition whitespace-nowrap cursor-pointer"
                >
                  Live Map
                </button>
              ) : null}
            </div>
          </div>
        </header>

        {!isOnline && (
          <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 py-2 text-center text-xs font-bold text-[#0F172A] flex items-center justify-center gap-2">
            <WifiOff className="h-4 w-4 text-[#2563EB]" />
            Offline Mode — Viewing cached last known locations &amp; safe zones.
          </div>
        )}

        {toastBanner && (
          <div className="fixed top-20 right-4 z-40 ks-card border-[#2563EB] bg-white px-4 py-3 text-xs font-bold text-[#0F172A] shadow-lg">
            {toastBanner}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6">
          {activeTab === 'dashboard' && canAccessTab('dashboard') && (
            <DashboardView
              user={user}
              kids={kids}
              zones={zones}
              sosEvents={sosEvents}
              voiceMessages={voiceMessages}
              selectedKidId={selectedKidId}
              onSelectKid={(id) => setSelectedKidId(id)}
              onCallKid={(kid) =>
                setActiveCall({
                  label: `${kid.name} (${kid.deviceType.replace('_', ' ')} ${kid.chipId})`,
                  phone: '+92 300 8823410',
                })
              }
              onOpenComm={(kid) => setCommModalKid(kid)}
              onLocateKid={(kidId) => {
                setSelectedKidId(kidId);
                setActiveTab('map');
              }}
              onInspectChip={(kid) => setDeviceModalKid(kid)}
              onOpenSOS={() => setSosMinimized(false)}
              onViewSOSHistory={(kid) => setSosHistoryKid(kid)}
              onOpenAddKid={() => setPairModalKid(null)}
              onTriggerQuickSOS={(kidId) => handleSimulateSOS(kidId, 'button_3s')}
            />
          )}

          {activeTab === 'map' && canAccessTab('map') && (
            <LiveMapView
              kids={kids}
              zones={zones}
              selectedKidId={selectedKidId}
              userRole={user.role}
              onSelectKid={(id) => setSelectedKidId(id)}
              onUpdateKidColor={async (kidId, pinColor) => {
                await apiCall(`/api/kids/${kidId}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ pinColor }),
                });
                showToast(
                  pinColor
                    ? 'Child live location colour updated.'
                    : 'Reset child pin to automatic status colour.'
                );
              }}
              onShareLiveLocation={handleShareLiveLocation}
              onCallKid={(kid) =>
                setActiveCall({
                  label: `${kid.name} (${kid.chipId})`,
                  phone: '+92 300 8823410',
                })
              }
              onOpenSOS={(kidId) => {
                if (activeSOS && activeSOS.kidId === kidId) {
                  setSosMinimized(false);
                } else {
                  handleSimulateSOS(kidId, 'button_3s');
                }
              }}
            />
          )}

          {activeTab === 'zones' && canAccessTab('zones') && (() => {
            const isSuperAdmin = user.role === 'superadmin' && zoneAdminOverview !== null;
            const selectedAdminBundle = isSuperAdmin
              ? zoneAdminOverview.accounts.find((a) => a.profile.id === zoneTargetAccountId) ||
                zoneAdminOverview.accounts.find((a) => a.profile.id === user.id) ||
                zoneAdminOverview.accounts[0]
              : null;
            const activeZones = selectedAdminBundle ? selectedAdminBundle.zones : zones;
            const activeZoneKids = selectedAdminBundle ? selectedAdminBundle.kids : kids;
            const activeTargetId = selectedAdminBundle ? selectedAdminBundle.profile.id : user.id;
            const adminAccountOptions: ZoneTargetAccountOption[] | undefined = isSuperAdmin
              ? zoneAdminOverview.accounts.map((a) => ({
                  id: a.profile.id,
                  name: a.profile.name,
                  email: a.profile.email,
                  role: a.profile.role,
                  isBot: a.profile.isBot,
                  zonesCount: a.zones.length,
                }))
              : undefined;

            return (
              <SafeZonesView
                zones={activeZones}
                kids={activeZoneKids}
                userRole={user.role}
                plan={selectedAdminBundle ? selectedAdminBundle.profile.plan : user.plan}
                adminAccounts={adminAccountOptions}
                targetAccountId={activeTargetId}
                onChangeTargetAccount={(id) => setZoneTargetAccountId(id)}
                onCreateZone={async (payload: Partial<SafeZone>) => {
                  if (user.role === 'superadmin') {
                    const resData = await apiCall<{ overview: AdminOverviewPayload }>(
                      `/api/admin/accounts/${activeTargetId}/zones`,
                      { method: 'POST', body: JSON.stringify(payload) }
                    );
                    if (resData.overview) setZoneAdminOverview(resData.overview);
                    if (activeTargetId === user.id) {
                      await apiCall<FamilyStatePayload>('/api/state').then(setFamilyState);
                    }
                  } else {
                    await apiCall('/api/zones', { method: 'POST', body: JSON.stringify(payload) });
                  }
                  showToast('Safe zone created.');
                }}
                onUpdateZone={async (zoneId, payload) => {
                  if (user.role === 'superadmin') {
                    const resData = await apiCall<{ overview: AdminOverviewPayload }>(
                      `/api/admin/accounts/${activeTargetId}/zones/${zoneId}`,
                      { method: 'PATCH', body: JSON.stringify(payload) }
                    );
                    if (resData.overview) setZoneAdminOverview(resData.overview);
                    if (activeTargetId === user.id) {
                      await apiCall<FamilyStatePayload>('/api/state').then(setFamilyState);
                    }
                  } else {
                    await apiCall(`/api/zones/${zoneId}`, {
                      method: 'PATCH',
                      body: JSON.stringify(payload),
                    });
                  }
                  showToast('Safe zone updated.');
                }}
                onDeleteZone={async (zoneId) => {
                  if (user.role === 'superadmin') {
                    const resData = await apiCall<{ overview: AdminOverviewPayload }>(
                      `/api/admin/accounts/${activeTargetId}/zones/${zoneId}`,
                      { method: 'DELETE' }
                    );
                    if (resData.overview) setZoneAdminOverview(resData.overview);
                    if (activeTargetId === user.id) {
                      await apiCall<FamilyStatePayload>('/api/state').then(setFamilyState);
                    }
                  } else {
                    await apiCall(`/api/zones/${zoneId}`, { method: 'DELETE' });
                  }
                  showToast('Safe zone removed.');
                }}
                onSimulateBoundaryTest={async (kidId, mode) => {
                  await apiCall(`/api/kids/${kidId}/simulate-move`, {
                    method: 'POST',
                    body: JSON.stringify({ mode }),
                  });
                  showToast(
                    mode === 'outside_zone'
                      ? 'Zone Leave Alert triggered & logged!'
                      : 'Kid returned inside Safe Zone.'
                  );
                }}
              />
            );
          })()}

          {activeTab === 'alerts' && canAccessTab('alerts') && (
            <AlertsView
              alerts={alerts}
              kids={kids}
              userRole={user.role}
              notifications={user.notifications}
              onMarkAllRead={async () => {
                await apiCall('/api/alerts/mark-all-read', { method: 'POST' });
              }}
              onClearResolved={async () => {
                await apiCall('/api/alerts/clear-resolved', { method: 'POST' });
              }}
              onResolveAlert={async (alertId) => {
                await apiCall(`/api/alerts/${alertId}/resolve`, { method: 'POST' });
              }}
              onViewOnMap={(kidId) => {
                setSelectedKidId(kidId);
                setActiveTab('map');
              }}
              onCallKid={(kid) =>
                setActiveCall({
                  label: `${kid.name} (${kid.chipId})`,
                  phone: '+92 300 8823410',
                })
              }
              onOpenSOS={() => setSosMinimized(false)}
              onUpdateNotifications={async (next) => {
                await apiCall('/api/settings', {
                  method: 'PATCH',
                  body: JSON.stringify({ notifications: next }),
                });
              }}
            />
          )}

          {activeTab === 'reports' && canAccessTab('reports') && (
            <ReportsView kids={kids} alerts={alerts} weeklyReport={weeklyReport} />
          )}

          {activeTab === 'settings' && canAccessTab('settings') && (
            <SettingsView
              user={user}
              kids={kids}
              contacts={contacts}
              onOpenAddKid={() => setPairModalKid(null)}
              onEditKid={(kid) => setPairModalKid(kid)}
              onDeleteKid={async (kidId) => {
                await apiCall(`/api/kids/${kidId}`, { method: 'DELETE' });
                showToast('Device unpaired & kid profile removed.');
              }}
              onInspectDevice={(kid) => setDeviceModalKid(kid)}
              onAddContact={async (payload) => {
                await apiCall('/api/contacts', { method: 'POST', body: JSON.stringify(payload) });
              }}
              onDeleteContact={async (contactId) => {
                await apiCall(`/api/contacts/${contactId}`, { method: 'DELETE' });
              }}
              onUpdateSettings={async (payload) => {
                await apiCall('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) });
              }}
              onExportData={handleExportData}
              onDeleteAccount={async () => {
                await apiCall('/api/account', { method: 'DELETE' });
                setToken(null);
                setFamilyState(null);
              }}
              onOpenCoppaTerms={() => setActiveTab('coppa')}
              onLogout={handleLogout}
            />
          )}

          {activeTab === 'portal' && hasDepartmentPortal && (
            <DepartmentPortalView
              token={token}
              userName={user.name}
              userEmail={user.email}
              position={user.portalPosition || 'hr'}
              portalOnlyAccess={user.portalOnlyAccess}
              onShowToast={showToast}
              onLogout={handleLogout}
            />
          )}

          {activeTab === 'admin' && user.role === 'superadmin' && (
            <SuperAdminView
              token={token}
              onRefreshParentState={async () => {
                await apiCall<FamilyStatePayload>('/api/state').then((state) => {
                  setFamilyState(state);
                });
              }}
              onImpersonateAccount={(newToken, newState) => {
                setSuperAdminBackup({ token, state: familyState });
                setToken(newToken);
                setFamilyState(newState);
                saveOfflineLocationSnapshot(newState);
                if (newState.kids[0]) setSelectedKidId(newState.kids[0].id);
                const permitted =
                  newState.user.allowedTabs && newState.user.allowedTabs.length > 0
                    ? newState.user.allowedTabs
                    : ALL_USER_TAB_KEYS;
                setActiveTab(
                  newState.user.role === 'superadmin'
                    ? 'admin'
                    : isPortalOnlyUser(newState.user)
                    ? 'portal'
                    : permitted[0] || 'dashboard'
                );
              }}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'coppa' && canAccessTab('coppa') && (
            <CoppaTermsContent
              onExportData={handleExportData}
              onDeleteAccount={
                user.role !== 'guardian'
                  ? async () => {
                      await apiCall('/api/account', { method: 'DELETE' });
                      setToken(null);
                      setFamilyState(null);
                    }
                  : undefined
              }
            />
          )}
        </main>

        <BrandFooter
          showVersion={true}
          variant="white"
          onOpenCoppaTerms={() => {
            if (canAccessTab('coppa')) {
              setActiveTab('coppa');
            } else {
              setShowPublicCoppaModal(true);
            }
          }}
        />
      </div>

      {showPublicCoppaModal && (
        <CoppaTermsModal onClose={() => setShowPublicCoppaModal(false)} />
      )}

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DBEAFE] grid grid-flow-col auto-cols-fr h-16 px-1"
        aria-label="Mobile Navigation"
      >
        {mobileTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`relative flex flex-col items-center justify-center text-[10px] font-bold cursor-pointer ${
              activeTab === item.id ? 'text-[#2563EB]' : 'text-[#475569]'
            }`}
          >
            {item.icon}
            <span className="mt-0.5 truncate max-w-full px-0.5">{item.label}</span>
            {item.badge && item.badge > 0 ? (
              <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#EF4444]" />
            ) : null}
          </button>
        ))}
      </nav>

      {/* Full-Screen SOS Alert Overlay */}
      {activeSOS && !sosMinimized && (
        <SOSOverlay
          sos={activeSOS}
          contacts={contacts}
          userRole={user.role}
          onResolve={handleResolveSOS}
          onMinimize={() => setSosMinimized(true)}
          onCallAction={(label, phone) => setActiveCall({ label, phone })}
          onOpenCoppaTerms={() => {
            setSosMinimized(true);
            setActiveTab('coppa');
          }}
        />
      )}

      {pairModalKid !== undefined && (
        <PairKidModal
          initialKid={pairModalKid}
          onClose={() => setPairModalKid(undefined)}
          onTestChip={(chipId, deviceType) =>
            apiCall<{ signalBars: number; batteryPct: number; locationName: string }>(
              '/api/devices/test-connection',
              {
                method: 'POST',
                body: JSON.stringify({ chipId, deviceType }),
              }
            )
          }
          onSave={handleSaveKidOrPair}
        />
      )}

      {deviceModalKid && (
        <DeviceModal
          kid={deviceModalKid}
          userRole={user.role}
          onClose={() => setDeviceModalKid(null)}
          onSimulateSOS={handleSimulateSOS}
          onSimulateMove={async (kidId, mode) => {
            await apiCall(`/api/kids/${kidId}/simulate-move`, {
              method: 'POST',
              body: JSON.stringify({ mode }),
            });
            showToast(`Updated telemetry for ${deviceModalKid.name}.`);
          }}
        />
      )}

      {commModalKid && (
        <CommModal
          kid={commModalKid}
          userRole={user.role}
          onClose={() => setCommModalKid(null)}
          onSendVoiceMessage={async (kidId, text) => {
            await apiCall(`/api/kids/${kidId}/voice-message`, {
              method: 'POST',
              body: JSON.stringify({ text }),
            });
          }}
          onAssignPickup={async (kidId, payload) => {
            await apiCall(`/api/kids/${kidId}/pickup`, {
              method: 'POST',
              body: JSON.stringify(payload),
            });
          }}
          onCallAction={(label, phone) => setActiveCall({ label, phone })}
        />
      )}

      {sosHistoryKid && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="ks-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="font-display text-xl font-bold text-[#0F172A] flex items-center gap-2">
                <History className="h-5 w-5 text-[#2563EB]" />
                {sosHistoryKid.name}&apos;s SOS History
              </h3>
              <button
                type="button"
                onClick={() => setSosHistoryKid(null)}
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center hover:bg-[#EFF6FF] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sosEvents.filter((s) => s.kidId === sosHistoryKid.id).length === 0 ? (
              <p className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-4 text-sm text-[#475569]">
                No SOS emergencies recorded for {sosHistoryKid.name}.
              </p>
            ) : (
              <ul className="rounded-2xl border border-[#DBEAFE] bg-white divide-y divide-[#DBEAFE] max-h-72 overflow-y-auto">
                {sosEvents
                  .filter((s) => s.kidId === sosHistoryKid.id)
                  .map((s) => (
                    <li key={s.id} className="px-4 py-3 text-xs space-y-1">
                      <div className="flex justify-between font-bold text-[#0F172A]">
                        <span>
                          {s.triggerType === 'fall_detection'
                            ? 'Fall Detection SOS'
                            : '3s Button SOS'}
                        </span>
                        <span
                          className={
                            s.status === 'active' ? 'text-[#EF4444]' : 'text-[#22C55E]'
                          }
                        >
                          {s.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[#475569]">{s.placeName}</p>
                      <p className="font-mono-num text-[#475569]">
                        {new Date(s.startedAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => {
                const targetId = sosHistoryKid.id;
                setSosHistoryKid(null);
                handleSimulateSOS(targetId, 'button_3s');
              }}
              className="w-full min-h-[46px] rounded-full bg-[#EF4444] text-xs font-bold text-white cursor-pointer"
            >
              Simulate 3s SOS Press for {sosHistoryKid.name}
            </button>
          </div>
        </div>
      )}

      {activeCall && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="ks-card w-full max-w-sm p-6 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
              <PhoneCall className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#2563EB]">Voice Bridge Connecting...</p>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                {activeCall.label}
              </h3>
              <p className="mt-0.5 font-mono-num text-sm text-[#475569]">{activeCall.phone}</p>
            </div>
            <div className="flex gap-2">
              <a
                href={`tel:${activeCall.phone.replace(/\s+/g, '')}`}
                className="flex-1 min-h-[46px] rounded-full bg-[#2563EB] text-xs font-bold text-white flex items-center justify-center"
              >
                Dial via Phone SIM
              </a>
              <button
                type="button"
                onClick={() => setActiveCall(null)}
                className="flex-1 min-h-[46px] rounded-full bg-[#EF4444] text-xs font-bold text-white cursor-pointer"
              >
                End Call
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
