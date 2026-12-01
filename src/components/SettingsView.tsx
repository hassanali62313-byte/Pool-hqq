import React, { useState } from 'react';
import {
  ChevronRight,
  Cpu,
  CreditCard,
  Download,
  FileText,
  Lock,
  Plus,
  Smartphone,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { EmergencyContact, Kid, ParentProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: ParentProfile;
  kids: Kid[];
  contacts: EmergencyContact[];
  onOpenAddKid: () => void;
  onEditKid: (kid: Kid) => void;
  onDeleteKid: (kidId: string) => Promise<void>;
  onInspectDevice: (kid: Kid) => void;
  onAddContact: (payload: {
    name: string;
    phone: string;
    relationship: string;
    isPrimary: boolean;
  }) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onUpdateSettings: (payload: Record<string, unknown>) => Promise<void>;
  onExportData: () => void;
  onDeleteAccount: () => Promise<void>;
  onOpenCoppaTerms: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  kids,
  contacts,
  onOpenAddKid,
  onEditKid,
  onDeleteKid,
  onInspectDevice,
  onAddContact,
  onDeleteContact,
  onUpdateSettings,
  onExportData,
  onDeleteAccount,
  onOpenCoppaTerms,
  onLogout,
}) => {
  const [section, setSection] = useState<
    'kids' | 'devices' | 'contacts' | 'notifications' | 'privacy' | 'subscription' | 'about'
  >('kids');

  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('+92 300 ');
  const [cRel, setCRel] = useState('Uncle');
  const [cPrimary, setCPrimary] = useState(false);

  const [checkoutMethod, setCheckoutMethod] = useState<'jazzcash' | 'easypaisa' | 'card'>('jazzcash');
  const [checkoutAccount, setCheckoutAccount] = useState('0300 1234567');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isParent = user.role === 'parent' || user.role === 'superadmin';

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      await onAddContact({ name: cName, phone: cPhone, relationship: cRel, isPrimary: cPrimary });
      setCName('');
      setCPhone('+92 300 ');
      setStatusMessage('Emergency contact saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not add contact');
    }
  };

  const handleUpgradePlus = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      await onUpdateSettings({ plan: 'plus', paymentMethod: checkoutMethod });
      setStatusMessage(
        `Kinder Shield Plus activated via ${checkoutMethod.toUpperCase()} (Rs. 499/month).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Payment failed');
    }
  };

  const navItems: Array<{ id: typeof section; label: string; subtitle: string }> = [
    { id: 'kids', label: 'My Kids', subtitle: `${kids.length} profiles` },
    { id: 'devices', label: 'My Devices', subtitle: `${kids.length} chips` },
    { id: 'contacts', label: 'Emergency Contacts', subtitle: `${contacts.length} contacts` },
    { id: 'notifications', label: 'Notifications', subtitle: 'Push & SMS' },
    { id: 'privacy', label: 'Privacy & COPPA', subtitle: `${user.retentionDays}-day history` },
    { id: 'subscription', label: 'Subscription', subtitle: user.plan.toUpperCase() },
    { id: 'about', label: 'About Kinder Shield', subtitle: 'v1.0 · TechFinderHQ' },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* List-Based Settings Options Menu */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="ks-card overflow-hidden">
          <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-4 py-3 text-xs font-bold text-[#0F172A]">
            Settings Options List
          </div>
          <ul className="divide-y divide-[#DBEAFE] bg-white">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className={`w-full min-h-[50px] px-4 py-2.5 text-left flex items-center justify-between transition cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#0F172A] hover:bg-[#F4F8FF]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold leading-tight">{item.label}</p>
                      <p className={`text-[11px] ${active ? 'text-white/80' : 'text-[#475569]'}`}>
                        {item.subtitle}
                      </p>
                    </div>
                    <ChevronRight className={`h-4 w-4 ${active ? 'text-white' : 'text-[#475569]'}`} />
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={onOpenCoppaTerms}
                className="w-full min-h-[50px] px-4 py-2.5 text-left flex items-center justify-between text-[#2563EB] hover:bg-[#EFF6FF] transition cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold leading-tight">COPPA &amp; Website Terms</p>
                  <p className="text-[11px] text-[#475569]">Child privacy compliance</p>
                </div>
                <FileText className="h-4 w-4" />
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[48px] px-4 text-left text-sm font-bold text-[#EF4444] hover:bg-[#EF4444]/10 transition cursor-pointer"
              >
                Sign Out
              </button>
            </li>
          </ul>
        </div>
      </aside>

      {/* Active Settings Content */}
      <div className="lg:col-span-8 space-y-4">
        {statusMessage && (
          <div className="rounded-2xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-3 text-sm font-bold text-[#15803D]">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm font-bold text-[#B91C1C]">
            {errorMessage}
          </div>
        )}

        {section === 'kids' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">My Kids</h2>
                <p className="text-xs text-[#475569]">
                  Manage child profiles, school details, blood group, allergies, and pickup persons.
                </p>
              </div>
              {isParent && (
                <button
                  type="button"
                  onClick={onOpenAddKid}
                  className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Kid + Pair Chip
                </button>
              )}
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {kids.map((kid) => (
                <li
                  key={kid.id}
                  className="px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3.5">
                    {kid.photoUrl ? (
                      <img
                        src={kid.photoUrl}
                        alt={kid.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-2xl border border-[#DBEAFE] object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] font-bold text-lg text-[#2563EB]">
                        {kid.name[0]}
                      </div>
                    )}
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F172A]">
                        {kid.name}, {kid.age} yrs
                      </h3>
                      <p className="text-xs text-[#475569]">
                        {kid.school} ({kid.className}) · Blood {kid.bloodGroup} · Allergies: {kid.allergies}
                      </p>
                    </div>
                  </div>
                  {isParent && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditKid(kid)}
                        className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteKid(kid.id)}
                        className="min-h-[40px] rounded-full border border-[#EF4444]/30 bg-white px-3 text-xs font-bold text-[#EF4444] cursor-pointer"
                        aria-label={`Remove ${kid.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {section === 'devices' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  My Kinder Shield Devices
                </h2>
                <p className="text-xs text-[#475569]">
                  GPS + LBS + WiFi · 4G LTE-M / NB-IoT SIM · IP67 Waterproof · 3-5 Day Battery
                </p>
              </div>
              {isParent && (
                <button
                  type="button"
                  onClick={onOpenAddKid}
                  className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  Pair New Chip
                </button>
              )}
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {kids.map((kid) => (
                <li
                  key={kid.deviceId}
                  className="px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-[#2563EB]" />
                      <span className="font-mono-num font-bold text-sm text-[#0F172A]">
                        {kid.chipId}
                      </span>
                      <span className="text-xs text-[#475569]">
                        · {kid.deviceType.replace('_', ' ').toUpperCase()} · Assigned to{' '}
                        <strong className="text-[#0F172A]">{kid.name}</strong>
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] font-mono-num">
                      Firmware {kid.firmwareVersion} · Battery {kid.batteryPct}% (Health{' '}
                      {kid.batteryHealthPct}%) · Signal {kid.signalBars}/4
                    </p>
                    {kid.batteryHealthPct < 80 && (
                      <p className="text-xs font-bold text-[#D97706]">
                        Replace Battery Reminder: Battery health below 80%
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectDevice(kid)}
                      className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
                    >
                      Chip Diagnostics
                    </button>
                    {isParent && (
                      <button
                        type="button"
                        onClick={() => onDeleteKid(kid.id)}
                        className="min-h-[40px] rounded-full border border-[#EF4444]/30 bg-white px-3.5 text-xs font-bold text-[#EF4444] cursor-pointer"
                      >
                        Unpair
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {section === 'contacts' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5">
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Emergency Contacts &amp; Guardians
              </h2>
              <p className="text-xs text-[#475569]">
                Minimum 2 contacts required. Primary contact is notified immediately when SOS is pressed.
              </p>
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {contacts.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between px-5 py-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {c.name}{' '}
                      <span className="font-normal text-[#475569]">· {c.relationship}</span>
                      {c.isPrimary && (
                        <span className="ml-2 text-xs font-bold text-[#2563EB]">Primary</span>
                      )}
                    </p>
                    <p className="font-mono-num text-xs text-[#475569]">{c.phone}</p>
                  </div>
                  {isParent && (
                    <button
                      type="button"
                      onClick={() =>
                        onDeleteContact(c.id).catch((err) =>
                          setErrorMessage(err instanceof Error ? err.message : 'Cannot delete')
                        )
                      }
                      className="min-h-[40px] rounded-full border border-[#EF4444]/30 bg-white px-3.5 text-xs font-bold text-[#EF4444] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {isParent && (
              <form
                onSubmit={handleSaveContact}
                className="border-t border-[#DBEAFE] bg-[#F4F8FF] p-5 space-y-3"
              >
                <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-[#2563EB]" /> Add Emergency Contact / Guardian
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Full Name"
                    className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                    required
                  />
                  <input
                    type="tel"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    placeholder="+92 300 5556677"
                    className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm"
                    required
                  />
                  <input
                    type="text"
                    value={cRel}
                    onChange={(e) => setCRel(e.target.value)}
                    placeholder="Relationship"
                    className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm"
                    required
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cPrimary}
                      onChange={(e) => setCPrimary(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                    Set as Primary SOS Contact
                  </label>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Add Contact
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {section === 'notifications' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5">
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Notification Preferences
              </h2>
            </div>
            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {(
                [
                  { key: 'sos', title: 'SOS Emergency Alerts', desc: 'Instant alarm + Push + SMS when SOS is pressed' },
                  { key: 'zone', title: 'Safe Zone Enter / Leave', desc: 'Alerts when kids arrive at or leave zones outside schedule' },
                  { key: 'lowBattery', title: 'Low Battery (<20%)', desc: 'Remind parent when chip charge drops below 20%' },
                  { key: 'dailySummary', title: 'Daily Summary at 8:00 PM', desc: 'Evening recap of places visited and steps' },
                  { key: 'fallDetection', title: 'Accelerometer Fall Detection', desc: 'Auto SOS if sudden fall + 30s no movement' },
                ] as const
              ).map((item) => (
                <li key={item.key}>
                  <label className="flex items-center justify-between px-5 py-4 hover:bg-[#F4F8FF]/60 cursor-pointer">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                      <p className="text-xs text-[#475569]">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!isParent}
                      checked={user.notifications[item.key]}
                      onChange={(e) =>
                        onUpdateSettings({
                          notifications: {
                            ...user.notifications,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="h-5 w-5 accent-[#2563EB]"
                    />
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {section === 'privacy' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  Privacy &amp; Child Data Protection (COPPA)
                </h2>
                <p className="text-xs text-[#475569]">
                  Encrypted location data · Zero third-party location sharing.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCoppaTerms}
                className="min-h-[38px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] cursor-pointer"
              >
                View Full COPPA &amp; Terms
              </button>
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white">
              <li className="px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Location History Retention</p>
                  <p className="text-xs text-[#475569]">Auto-purge older route history</p>
                </div>
                <div className="flex gap-2">
                  {([7, 30, 90] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      disabled={!isParent}
                      onClick={() => onUpdateSettings({ retentionDays: days })}
                      className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition cursor-pointer ${
                        user.retentionDays === days
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[#DBEAFE] bg-white text-[#475569]'
                      }`}
                    >
                      {days} Days
                    </button>
                  ))}
                </div>
              </li>

              <li className="px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Who Can See Location</p>
                  <p className="text-xs text-[#475569]">Access control for invited guardians</p>
                </div>
                <div className="flex gap-2">
                  {(
                    [
                      { id: 'parent_only', label: 'Parent Only' },
                      { id: 'parent_and_guardians', label: 'Parent + Guardians' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isParent}
                      onClick={() => onUpdateSettings({ locationVisibility: opt.id })}
                      className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition cursor-pointer ${
                        user.locationVisibility === opt.id
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[#DBEAFE] bg-white text-[#475569]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </li>

              <li className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Export or Delete Child Records</p>
                  <p className="text-xs text-[#475569]">COPPA right to access &amp; erasure</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportData}
                    className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    Export JSON
                  </button>
                  {isParent && (
                    <button
                      type="button"
                      onClick={() =>
                        onDeleteAccount().catch((err) =>
                          setErrorMessage(err instanceof Error ? err.message : 'Cannot delete account')
                        )
                      }
                      className="min-h-[42px] rounded-full border border-[#EF4444]/40 bg-white px-4 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 transition cursor-pointer"
                    >
                      Delete Account
                    </button>
                  )}
                </div>
              </li>
            </ul>
          </div>
        )}

        {section === 'subscription' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5">
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Kinder Shield Family Plans
              </h2>
              <p className="text-xs text-[#475569]">
                Current Plan:{' '}
                <strong className="text-[#2563EB] uppercase">{user.plan}</strong>
                {user.paymentMethod ? ` · Paid via ${user.paymentMethod.toUpperCase()}` : ''}
              </p>
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white">
              <li className="px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-base font-bold text-[#0F172A]">
                    Free Plan · <span className="font-mono-num text-[#2563EB]">Rs. 0 / mo</span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    1 Kid Profile · 1 Paired Chip · 1 Safe Zone · 7-day Location History
                  </p>
                </div>
                {isParent && user.plan === 'plus' && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ plan: 'free' })}
                    className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#475569] cursor-pointer"
                  >
                    Switch to Free
                  </button>
                )}
              </li>

              <li className="px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-[#EFF6FF]/60">
                <div>
                  <p className="font-display text-base font-bold text-[#0F172A]">
                    Plus Family Plan · <span className="font-mono-num text-[#2563EB]">Rs. 499 / mo</span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    Unlimited Kids &amp; Chips · Unlimited Safe Zones + School Hours · 90-day History + Fall Detection
                  </p>
                </div>
                <span className="text-xs font-bold text-[#2563EB] whitespace-nowrap">
                  {user.plan === 'plus' ? 'Active Plan' : 'Recommended'}
                </span>
              </li>
            </ul>

            {isParent && (
              <form
                onSubmit={handleUpgradePlus}
                className="border-t border-[#DBEAFE] bg-[#F4F8FF] p-5 space-y-3"
              >
                <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-[#2563EB]" />
                  Activate Plus Plan (Rs. 499/month) via Pakistan Payment Gateways
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'jazzcash', label: 'JazzCash' },
                      { id: 'easypaisa', label: 'Easypaisa' },
                      { id: 'card', label: 'Debit / Credit Card' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCheckoutMethod(m.id)}
                      className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition cursor-pointer ${
                        checkoutMethod === m.id
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[#DBEAFE] bg-white text-[#0F172A]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={checkoutAccount}
                    onChange={(e) => setCheckoutAccount(e.target.value)}
                    placeholder={
                      checkoutMethod === 'card' ? '4242 •••• •••• 4242' : '0300 1234567'
                    }
                    className="flex-1 min-h-[46px] rounded-xl border border-[#DBEAFE] bg-white px-3.5 font-mono-num text-sm"
                    required
                  />
                  <button
                    type="submit"
                    className="min-h-[46px] rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Pay Rs. 499 &amp; Activate Plus
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {section === 'about' && (
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] p-5 flex items-center gap-4">
              <img
                src="/src/assets/images/kinder_shield_logo_1796044341044.jpg"
                alt="Kinder Shield Logo"
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-2xl border border-[#DBEAFE] object-cover"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F172A]">
                  Kinder Shield v1.0 - Powered by TechFinderHQ
                </h2>
                <p className="text-sm text-[#475569]">Keeping little ones safe, always.</p>
              </div>
            </div>

            <ul className="divide-y divide-[#DBEAFE] bg-white text-xs">
              <li className="px-5 py-4 flex items-start gap-3">
                <Smartphone className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#0F172A]">Android &amp; Web PWA Ready</p>
                  <p className="text-[#475569] mt-0.5">
                    Target Android SDK 34+ (`com.techfinderhq.kindershield`), Background Location, Notifications, Phone, and SMS permissions configured.
                  </p>
                </div>
              </li>
              <li className="px-5 py-4 flex items-start gap-3">
                <Lock className="h-5 w-5 text-[#0EA5E9] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#0F172A]">Security &amp; COPPA Compliance</p>
                  <p className="text-[#475569] mt-0.5">
                    Parent PIN for SOS Resolve, scrypt salted credentials, encrypted session tokens, and COPPA child safety compliance.
                  </p>
                </div>
              </li>
              <li className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onOpenCoppaTerms}
                  className="min-h-[42px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] cursor-pointer"
                >
                  Open COPPA Privacy &amp; Terms
                </button>
                <PWAInstallButton />
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
