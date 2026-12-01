import React, { useMemo, useState } from 'react';
import {
  BatteryWarning,
  Bell,
  CheckCheck,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { AlertCategory, AlertItem, Kid, NotificationSettings, UserRole } from '../types';

interface AlertsViewProps {
  alerts: AlertItem[];
  kids: Kid[];
  userRole: UserRole;
  notifications: NotificationSettings;
  onMarkAllRead: () => Promise<void>;
  onClearResolved: () => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
  onViewOnMap: (kidId: string) => void;
  onCallKid: (kid: Kid) => void;
  onOpenSOS: (kidId: string) => void;
  onUpdateNotifications: (next: Partial<NotificationSettings>) => Promise<void>;
}

function getAlertIcon(type: AlertCategory) {
  switch (type) {
    case 'sos':
      return <ShieldAlert className="h-5 w-5 text-[#EF4444]" />;
    case 'zone':
      return <Navigation className="h-5 w-5 text-[#2563EB]" />;
    case 'battery':
      return <BatteryWarning className="h-5 w-5 text-[#F59E0B]" />;
    default:
      return <Bell className="h-5 w-5 text-[#0F172A]" />;
  }
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  kids,
  userRole,
  notifications,
  onMarkAllRead,
  onClearResolved,
  onResolveAlert,
  onViewOnMap,
  onCallKid,
  onOpenSOS,
  onUpdateNotifications,
}) => {
  const [filter, setFilter] = useState<'all' | AlertCategory>('all');
  const [showNotifSettings, setShowNotifSettings] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'all') return alerts;
    return alerts.filter((a) => a.type === filter);
  }, [alerts, filter]);

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <div className="space-y-5">
      {/* Header & Bulk Actions */}
      <div className="ks-card p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Alerts Inbox
          </h2>
          <p className="mt-0.5 text-sm text-[#475569]">
            <span className="font-mono-num font-bold text-[#0F172A]">{unreadCount}</span> unread ·{' '}
            <span className="font-mono-num">{alerts.length}</span> total notifications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="min-h-[44px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 text-[#2563EB]" />
            Mark All Read
          </button>
          {userRole !== 'guardian' && (
            <button
              type="button"
              onClick={onClearResolved}
              className="min-h-[44px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#475569] hover:text-[#0F172A] transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-4 w-4 text-[#EF4444]" />
              Clear Resolved
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNotifSettings((s) => !s)}
            className="min-h-[44px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Alert Preferences
          </button>
        </div>
      </div>

      {/* List-Based Notification Preferences Panel */}
      {showNotifSettings && (
        <div className="ks-card overflow-hidden">
          <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3">
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Push &amp; SMS Alert Channels
            </h3>
          </div>
          <ul className="divide-y divide-[#DBEAFE] bg-white text-xs font-bold text-[#0F172A]">
            {(
              [
                { key: 'sos', label: 'SOS Emergency (Instant Push + SMS)' },
                { key: 'zone', label: 'Safe Zone Enter / Leave Outside Hours' },
                { key: 'lowBattery', label: 'Low Battery Warning (<20%)' },
                { key: 'dailySummary', label: '8:00 PM Daily Family Summary' },
                { key: 'fallDetection', label: 'Accelerometer Fall Detection Alert' },
              ] as const
            ).map((item) => (
              <li key={item.key}>
                <label className="flex items-center justify-between px-5 py-3.5 hover:bg-[#F4F8FF]/60 cursor-pointer">
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={userRole === 'guardian'}
                    checked={notifications[item.key]}
                    onChange={(e) => onUpdateNotifications({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Segmented Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'sos', label: 'SOS' },
            { id: 'zone', label: 'Zone' },
            { id: 'battery', label: 'Battery' },
            { id: 'system', label: 'System' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[42px] rounded-full px-5 text-xs font-bold transition cursor-pointer ${
              filter === tab.id
                ? 'bg-[#2563EB] text-white'
                : 'border border-[#DBEAFE] bg-white text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* List-Based Alerts Feed */}
      {filtered.length === 0 ? (
        <div className="ks-card p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#22C55E]" />
          <p className="mt-3 font-display text-lg font-bold text-[#0F172A]">
            All Clear in This Category
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            No alerts matching this filter right now.
          </p>
        </div>
      ) : (
        <div className="ks-card overflow-hidden">
          <ul className="divide-y divide-[#DBEAFE] bg-white">
            {filtered.map((alert) => {
              const matchedKid = kids.find((k) => k.id === alert.kidId);
              return (
                <li
                  key={alert.id}
                  className={`px-5 py-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F4F8FF]/60 transition ${
                    alert.status === 'active' && alert.type === 'sos' ? 'bg-[#EF4444]/5' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] shrink-0">
                      {getAlertIcon(alert.type)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                        <span className="font-bold text-[#0F172A]">{alert.kidName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.locationName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {new Date(alert.createdAt).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            alert.status === 'active' ? 'text-[#EF4444]' : 'text-[#22C55E]'
                          }`}
                        >
                          {alert.status === 'active' ? 'Active' : 'Resolved'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-[#0F172A]">
                        {alert.title}
                      </h3>
                      <p className="mt-0.5 text-sm text-[#475569]">{alert.message}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {matchedKid && (
                      <button
                        type="button"
                        onClick={() => onViewOnMap(matchedKid.id)}
                        className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                        View on Map
                      </button>
                    )}
                    {matchedKid && (
                      <button
                        type="button"
                        onClick={() => onCallKid(matchedKid)}
                        className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Call
                      </button>
                    )}
                    {alert.status === 'active' && userRole !== 'guardian' && (
                      <button
                        type="button"
                        onClick={() =>
                          alert.type === 'sos' && matchedKid
                            ? onOpenSOS(matchedKid.id)
                            : onResolveAlert(alert.id)
                        }
                        className="min-h-[40px] rounded-full bg-[#0EA5E9] px-4 text-xs font-bold text-white hover:bg-[#0284C7] transition cursor-pointer"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
