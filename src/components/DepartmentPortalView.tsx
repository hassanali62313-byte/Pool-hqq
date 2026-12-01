import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Briefcase,
  CheckCircle2,
  Cpu,
  CreditCard,
  Headphones,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  FinanceLedgerEntry,
  HrPortalStaffItem,
  PortalDataPayload,
  PortalPosition,
  SupportTicketItem,
} from '../types';

interface DepartmentPortalViewProps {
  token: string;
  userName: string;
  userEmail: string;
  position: PortalPosition;
  portalOnlyAccess?: boolean;
  onShowToast: (msg: string) => void;
  onLogout?: () => void;
}

const POSITION_META: Record<
  Exclude<PortalPosition, 'standard'>,
  { title: string; subtitle: string; badge: string }
> = {
  hr: {
    title: 'HR Department Portal',
    subtitle: 'Human Resources Only — Staff Roster, Live Online/Down Status, Shifts & Onboarding.',
    badge: 'HR PORTAL ONLY',
  },
  finance: {
    title: 'Finance Department Portal',
    subtitle: 'Finance Only — Subscription Billing (Plus Rs. 499/mo), Payment Methods & Ledger.',
    badge: 'FINANCE PORTAL ONLY',
  },
  customer_support: {
    title: 'Customer Support Portal',
    subtitle: 'Customer Support Only — Support Tickets, Hardware Chip Diagnostics & Active Alerts.',
    badge: 'CUSTOMER SUPPORT PORTAL ONLY',
  },
};

export const DepartmentPortalView: React.FC<DepartmentPortalViewProps> = ({
  token,
  userName,
  userEmail,
  position,
  portalOnlyAccess = true,
  onShowToast,
  onLogout,
}) => {
  const effectivePos: Exclude<PortalPosition, 'standard'> =
    position === 'hr' || position === 'finance' || position === 'customer_support'
      ? position
      : 'hr';

  const [data, setData] = useState<PortalDataPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // HR inline editor state
  const [editingHrId, setEditingHrId] = useState<string | null>(null);
  const [hrShift, setHrShift] = useState('Morning (09:00 - 17:00)');
  const [hrStatus, setHrStatus] = useState<'active' | 'onboarding' | 'on_leave'>('active');
  const [hrNote, setHrNote] = useState('');

  // Finance form state
  const [finAccountId, setFinAccountId] = useState('');
  const [finAmount, setFinAmount] = useState(499);
  const [finMethod, setFinMethod] = useState<FinanceLedgerEntry['method']>('jazzcash');
  const [finStatus, setFinStatus] = useState<FinanceLedgerEntry['status']>('paid');
  const [finNextPlan, setFinNextPlan] = useState<'keep' | 'plus' | 'free'>('keep');
  const [finNote, setFinNote] = useState('Monthly Kinder Shield Plus payment');

  // Support ticket form state
  const [supAccountId, setSupAccountId] = useState('');
  const [supChipId, setSupChipId] = useState('');
  const [supSubject, setSupSubject] = useState('');
  const [supPriority, setSupPriority] = useState<SupportTicketItem['priority']>('normal');
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [ticketResolution, setTicketResolution] = useState('');

  const loadPortal = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/portal/data?position=${encodeURIComponent(effectivePos)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load portal data');
      const payload = json as PortalDataPayload;
      setData(payload);
      if (payload.financeSummary?.accounts[0] && !finAccountId) {
        setFinAccountId(payload.financeSummary.accounts[0].accountId);
      }
      if (payload.supportSummary?.devices[0] && !supAccountId) {
        setSupAccountId(payload.supportSummary.devices[0].accountId);
        setSupChipId(payload.supportSummary.devices[0].chipId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Department Portal');
    } finally {
      setLoading(false);
    }
  }, [token, effectivePos, finAccountId, supAccountId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const portalFetch = async (url: string, options: RequestInit = {}) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Portal action failed');
      setData(json as PortalDataPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const meta = POSITION_META[effectivePos];
  const q = search.trim().toLowerCase();

  if (loading && !data) {
    return (
      <div className="ks-card p-8 text-center text-sm font-bold text-[#475569] bg-white">
        Loading {meta.title}...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Portal Header Card */}
      <div className="ks-card p-5 bg-white space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {effectivePos === 'hr' && <Briefcase className="h-5 w-5 text-[#2563EB]" />}
              {effectivePos === 'finance' && <CreditCard className="h-5 w-5 text-[#2563EB]" />}
              {effectivePos === 'customer_support' && (
                <Headphones className="h-5 w-5 text-[#2563EB]" />
              )}
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">{meta.title}</h2>
              <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-0.5 text-[10px] font-extrabold text-[#2563EB]">
                {portalOnlyAccess ? meta.badge : 'PORTAL ACCESS'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#475569]">
              Signed in as <strong className="text-[#0F172A]">{userName}</strong> ({userEmail}) ·{' '}
              {meta.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={loadPortal}
              className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[38px] rounded-full border border-[#EF4444]/40 bg-white px-4 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter records by name, email, chip ID, or note..."
          className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-xs text-[#0F172A]"
        />

        {error && (
          <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs font-bold text-[#B91C1C]">
            {error}
          </div>
        )}
      </div>

      {/* ======================== HR PORTAL ======================== */}
      {effectivePos === 'hr' && data?.hrSummary && (
        <>
          <ul className="ks-card grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DBEAFE] bg-white overflow-hidden">
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Total Accounts</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {data.hrSummary.totalUsers}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Working / Online</p>
              <p className="font-mono-num text-xl font-extrabold text-[#22C55E]">
                {data.hrSummary.onlineCount}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Down / Offline</p>
              <p className="font-mono-num text-xl font-extrabold text-[#EF4444]">
                {data.hrSummary.downCount}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Department Staff</p>
              <p className="font-mono-num text-xl font-extrabold text-[#2563EB]">
                {data.hrSummary.departmentStaffCount}
              </p>
            </li>
          </ul>

          <div className="ks-card overflow-hidden bg-white">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5 flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#2563EB]" />
                HR Staff &amp; User Directory
              </span>
              <span className="text-[11px] text-[#475569]">Shifts &amp; Onboarding</span>
            </div>
            <ul className="divide-y divide-[#DBEAFE]">
              {data.hrSummary.staff
                .filter(
                  (s) =>
                    !q ||
                    s.name.toLowerCase().includes(q) ||
                    s.email.toLowerCase().includes(q) ||
                    s.portalPosition.toLowerCase().includes(q)
                )
                .map((staff: HrPortalStaffItem) => {
                  const isEditing = editingHrId === staff.accountId;
                  return (
                    <li key={staff.accountId} className="px-5 py-4 space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                                staff.isOnline
                                  ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#15803D]'
                                  : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#B91C1C]'
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  staff.isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                                }`}
                              />
                              {staff.isOnline
                                ? 'ONLINE'
                                : staff.suspended
                                ? 'DOWN · SUSPENDED'
                                : 'OFFLINE'}
                            </span>
                            <span className="font-display text-sm font-bold text-[#0F172A]">
                              {staff.name}
                            </span>
                            <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563EB]">
                              {staff.portalPosition.replace('_', ' ')}
                            </span>
                            <span className="rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-2 py-0.5 text-[10px] font-bold text-[#475569] uppercase">
                              {staff.onboardingStatus.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="font-mono-num text-xs text-[#475569]">
                            {staff.email} · {staff.phone} · Shift: {staff.shiftLabel}
                          </p>
                          {staff.note && (
                            <p className="text-xs text-[#0F172A]">HR Note: {staff.note}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingHrId(null);
                            } else {
                              setEditingHrId(staff.accountId);
                              setHrShift(staff.shiftLabel);
                              setHrStatus(staff.onboardingStatus);
                              setHrNote(staff.note);
                            }
                          }}
                          className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer shrink-0"
                        >
                          {isEditing ? 'Close' : 'Update Shift / HR Note'}
                        </button>
                      </div>

                      {isEditing && (
                        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                          <input
                            type="text"
                            value={hrShift}
                            onChange={(e) => setHrShift(e.target.value)}
                            placeholder="Shift timing"
                            className="min-h-[38px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                          />
                          <select
                            value={hrStatus}
                            onChange={(e) =>
                              setHrStatus(
                                e.target.value as 'active' | 'onboarding' | 'on_leave'
                              )
                            }
                            className="min-h-[38px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                          >
                            <option value="active">Status: Active</option>
                            <option value="onboarding">Status: Onboarding</option>
                            <option value="on_leave">Status: On Leave</option>
                          </select>
                          <input
                            type="text"
                            value={hrNote}
                            onChange={(e) => setHrNote(e.target.value)}
                            placeholder="HR remark..."
                            className="min-h-[38px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              await portalFetch('/api/portal/hr/update', {
                                method: 'POST',
                                body: JSON.stringify({
                                  accountId: staff.accountId,
                                  shiftLabel: hrShift,
                                  onboardingStatus: hrStatus,
                                  note: hrNote,
                                }),
                              });
                              setEditingHrId(null);
                              onShowToast(`Saved HR record for ${staff.name}.`);
                            }}
                            className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
                          >
                            Save HR Record
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        </>
      )}

      {/* ======================== FINANCE PORTAL ======================== */}
      {effectivePos === 'finance' && data?.financeSummary && (
        <>
          <ul className="ks-card grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#DBEAFE] bg-white overflow-hidden">
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Plus Plans</p>
              <p className="font-mono-num text-xl font-extrabold text-[#2563EB]">
                {data.financeSummary.totalPlusAccounts}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Free Plans</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {data.financeSummary.totalFreeAccounts}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Monthly Recurring</p>
              <p className="font-mono-num text-xl font-extrabold text-[#22C55E]">
                Rs. {data.financeSummary.monthlyRecurringPkr.toLocaleString()}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Collected Ledger</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                Rs. {data.financeSummary.paidTotalPkr.toLocaleString()}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Pending Invoices</p>
              <p className="font-mono-num text-xl font-extrabold text-[#EF4444]">
                Rs. {data.financeSummary.pendingTotalPkr.toLocaleString()}
              </p>
            </li>
          </ul>

          {/* Record Payment / Plan Change */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await portalFetch('/api/portal/finance/ledger', {
                method: 'POST',
                body: JSON.stringify({
                  accountId: finAccountId,
                  amountPkr: finAmount,
                  method: finMethod,
                  status: finStatus,
                  ...(finNextPlan !== 'keep' ? { nextPlan: finNextPlan } : {}),
                  note: finNote,
                }),
              });
              onShowToast('Finance payment ledger updated.');
            }}
            className="ks-card p-5 bg-white space-y-3"
          >
            <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#2563EB]" />
              Record Payment / Update Subscription Plan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <select
                value={finAccountId}
                onChange={(e) => setFinAccountId(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs font-semibold"
                required
              >
                {data.financeSummary.accounts.map((a) => (
                  <option key={a.accountId} value={a.accountId}>
                    {a.name} ({a.plan.toUpperCase()})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={finAmount}
                onChange={(e) => setFinAmount(Number(e.target.value))}
                placeholder="Amount PKR"
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-xs"
              />
              <select
                value={finMethod}
                onChange={(e) =>
                  setFinMethod(e.target.value as FinanceLedgerEntry['method'])
                }
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
              >
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">EasyPaisa</option>
                <option value="card">Card</option>
                <option value="invoice">Invoice</option>
              </select>
              <select
                value={finStatus}
                onChange={(e) =>
                  setFinStatus(e.target.value as FinanceLedgerEntry['status'])
                }
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
              </select>
              <select
                value={finNextPlan}
                onChange={(e) => setFinNextPlan(e.target.value as 'keep' | 'plus' | 'free')}
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
              >
                <option value="keep">Keep Current Plan</option>
                <option value="plus">Set Plan: Plus (Rs. 499)</option>
                <option value="free">Set Plan: Free (Rs. 0)</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
              >
                Save Entry
              </button>
            </div>
            <input
              type="text"
              value={finNote}
              onChange={(e) => setFinNote(e.target.value)}
              placeholder="Invoice / payment description..."
              className="w-full min-h-[38px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
            />
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Account Billing List */}
            <div className="ks-card overflow-hidden bg-white">
              <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold text-[#0F172A]">
                Customer Subscriptions ({data.financeSummary.accounts.length})
              </div>
              <ul className="divide-y divide-[#DBEAFE]">
                {data.financeSummary.accounts
                  .filter(
                    (a) =>
                      !q ||
                      a.name.toLowerCase().includes(q) ||
                      a.email.toLowerCase().includes(q)
                  )
                  .map((acc) => (
                    <li
                      key={acc.accountId}
                      className="px-5 py-3.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0F172A] truncate">{acc.name}</p>
                        <p className="font-mono-num text-[#475569] truncate">
                          {acc.email} · {acc.kidsCount} kid(s) ·{' '}
                          {acc.paymentMethod ? acc.paymentMethod.toUpperCase() : 'No method'}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 font-mono-num font-extrabold shrink-0 ${
                          acc.plan === 'plus'
                            ? 'bg-[#22C55E]/15 text-[#15803D]'
                            : 'bg-[#F4F8FF] text-[#475569] border border-[#DBEAFE]'
                        }`}
                      >
                        {acc.plan.toUpperCase()} · Rs. {acc.monthlyPkr}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>

            {/* Payment Ledger */}
            <div className="ks-card overflow-hidden bg-white">
              <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold text-[#0F172A]">
                Payment &amp; Invoice Ledger ({data.financeSummary.ledger.length})
              </div>
              <ul className="divide-y divide-[#DBEAFE]">
                {data.financeSummary.ledger.map((item) => (
                  <li
                    key={item.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#0F172A]">
                        {item.accountName} ·{' '}
                        <span className="font-mono-num text-[#2563EB]">
                          Rs. {item.amountPkr.toLocaleString()}
                        </span>
                      </p>
                      <p className="text-[#475569]">
                        {item.method.toUpperCase()} · {item.note} ·{' '}
                        {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <select
                      value={item.status}
                      disabled={busy}
                      onChange={async (e) => {
                        await portalFetch(`/api/portal/finance/ledger/${item.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        onShowToast('Updated ledger entry status.');
                      }}
                      className={`min-h-[32px] rounded-full px-3 font-bold text-[11px] border ${
                        item.status === 'paid'
                          ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#15803D]'
                          : item.status === 'pending'
                          ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#B91C1C]'
                          : 'border-[#DBEAFE] bg-[#F4F8FF] text-[#475569]'
                      }`}
                    >
                      <option value="paid">PAID</option>
                      <option value="pending">PENDING</option>
                      <option value="refunded">REFUNDED</option>
                    </select>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      {/* ======================== CUSTOMER SUPPORT PORTAL ======================== */}
      {effectivePos === 'customer_support' && data?.supportSummary && (
        <>
          <ul className="ks-card grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DBEAFE] bg-white overflow-hidden">
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Open Tickets</p>
              <p className="font-mono-num text-xl font-extrabold text-[#2563EB]">
                {data.supportSummary.openTickets}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Active SOS</p>
              <p
                className={`font-mono-num text-xl font-extrabold ${
                  data.supportSummary.activeSosCount > 0 ? 'text-[#EF4444]' : 'text-[#22C55E]'
                }`}
              >
                {data.supportSummary.activeSosCount}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Low Battery Chips</p>
              <p className="font-mono-num text-xl font-extrabold text-[#EF4444]">
                {data.supportSummary.lowBatteryCount}
              </p>
            </li>
            <li className="px-5 py-3.5">
              <p className="text-[11px] font-bold text-[#475569]">Monitored Devices</p>
              <p className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {data.supportSummary.totalDevices}
              </p>
            </li>
          </ul>

          {/* Create Support Ticket */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supSubject.trim()) return;
              await portalFetch('/api/portal/support/tickets', {
                method: 'POST',
                body: JSON.stringify({
                  accountId: supAccountId,
                  chipId: supChipId,
                  subject: supSubject,
                  priority: supPriority,
                }),
              });
              setSupSubject('');
              onShowToast('Customer support ticket created.');
            }}
            className="ks-card p-5 bg-white space-y-3"
          >
            <h3 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#2563EB]" />
              Log New Customer Support Ticket
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={`${supAccountId}|${supChipId}`}
                onChange={(e) => {
                  const [accId, cId] = e.target.value.split('|');
                  setSupAccountId(accId || '');
                  setSupChipId(cId || '');
                }}
                className="min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs font-semibold"
              >
                {data.supportSummary.devices.map((d) => (
                  <option key={d.kidId} value={`${d.accountId}|${d.chipId}`}>
                    {d.accountName} · {d.kidName} ({d.chipId})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={supSubject}
                onChange={(e) => setSupSubject(e.target.value)}
                placeholder="Describe issue (GPS sync, chip pairing, zone alert)..."
                className="sm:col-span-2 min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
                required
              />
              <div className="flex gap-2">
                <select
                  value={supPriority}
                  onChange={(e) =>
                    setSupPriority(e.target.value as SupportTicketItem['priority'])
                  }
                  className="flex-1 min-h-[40px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs"
                >
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          </form>

          {/* Tickets List */}
          <div className="ks-card overflow-hidden bg-white">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold text-[#0F172A]">
              Support Ticket Queue ({data.supportSummary.tickets.length})
            </div>
            <ul className="divide-y divide-[#DBEAFE]">
              {data.supportSummary.tickets
                .filter(
                  (t) =>
                    !q ||
                    t.accountName.toLowerCase().includes(q) ||
                    t.chipId.toLowerCase().includes(q) ||
                    t.subject.toLowerCase().includes(q)
                )
                .map((t) => {
                  const isEditing = editingTicketId === t.id;
                  return (
                    <li key={t.id} className="px-5 py-4 space-y-2.5 text-xs">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                t.status === 'resolved'
                                  ? 'bg-[#22C55E]/15 text-[#15803D]'
                                  : t.priority === 'urgent'
                                  ? 'bg-[#EF4444]/15 text-[#B91C1C]'
                                  : 'bg-[#EFF6FF] text-[#2563EB]'
                              }`}
                            >
                              {t.status.replace('_', ' ')} · {t.priority}
                            </span>
                            <span className="font-bold text-sm text-[#0F172A]">{t.subject}</span>
                          </div>
                          <p className="font-mono-num text-[#475569] mt-0.5">
                            {t.accountName} · {t.kidName} ({t.chipId})
                          </p>
                          {t.resolutionNote && (
                            <p className="text-[#15803D] font-semibold mt-1">
                              Resolution: {t.resolutionNote}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 shrink-0">
                          {t.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTicketId(isEditing ? null : t.id);
                                setTicketResolution(t.resolutionNote || '');
                              }}
                              className="min-h-[34px] rounded-full bg-[#22C55E] px-3.5 text-[11px] font-bold text-white cursor-pointer"
                            >
                              {isEditing ? 'Cancel' : 'Resolve Ticket'}
                            </button>
                          )}
                        </div>
                      </div>
                      {isEditing && (
                        <div className="flex flex-wrap gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
                          <input
                            type="text"
                            value={ticketResolution}
                            onChange={(e) => setTicketResolution(e.target.value)}
                            placeholder="Resolution summary sent to family..."
                            className="flex-1 min-w-[200px] min-h-[36px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              await portalFetch(`/api/portal/support/tickets/${t.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  status: 'resolved',
                                  resolutionNote:
                                    ticketResolution || 'Verified chip health and resolved.',
                                }),
                              });
                              setEditingTicketId(null);
                              onShowToast('Support ticket marked resolved.');
                            }}
                            className="min-h-[36px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white cursor-pointer"
                          >
                            Confirm Resolved
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Hardware Diagnostics */}
            <div className="ks-card overflow-hidden bg-white">
              <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-[#2563EB]" />
                Chip Health Diagnostics ({data.supportSummary.devices.length})
              </div>
              <ul className="divide-y divide-[#DBEAFE]">
                {data.supportSummary.devices.map((d) => (
                  <li
                    key={d.kidId}
                    className="px-5 py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#0F172A]">
                        {d.kidName}{' '}
                        <span className="font-mono-num text-xs text-[#2563EB]">({d.chipId})</span>
                      </p>
                      <p className="text-[#475569]">
                        {d.accountName} · {d.phone} · FW {d.firmwareVersion}
                      </p>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          d.batteryPct < 20 ? 'text-[#EF4444]' : 'text-[#22C55E]'
                        }`}
                      >
                        <BatteryCharging className="h-3.5 w-3.5" />
                        {d.batteryPct}%
                      </span>
                      <p className="text-[11px] text-[#475569]">Signal {d.signalBars}/4</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Active Customer Alerts */}
            <div className="ks-card overflow-hidden bg-white">
              <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
                Active Alerts Queue ({data.supportSummary.activeAlerts.length})
              </div>
              <ul className="divide-y divide-[#DBEAFE]">
                {data.supportSummary.activeAlerts.map((al) => (
                  <li
                    key={al.id}
                    className="px-5 py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#0F172A] truncate">{al.title}</p>
                      <p className="text-[#475569] truncate">
                        {al.accountName} · {al.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await portalFetch(
                          `/api/portal/support/alerts/${al.accountId}/${al.id}/resolve`,
                          { method: 'POST' }
                        );
                        onShowToast('Alert resolved for customer.');
                      }}
                      className="min-h-[32px] rounded-full bg-[#22C55E] px-3 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  </li>
                ))}
                {data.supportSummary.activeAlerts.length === 0 && (
                  <li className="px-5 py-8 text-center text-xs text-[#475569] flex flex-col items-center gap-1.5">
                    <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
                    All customer alerts are currently resolved.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
