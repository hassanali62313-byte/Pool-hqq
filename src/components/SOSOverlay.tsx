import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  MessageSquareShare,
  Phone,
  PhoneCall,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { EmergencyContact, SOSEvent, UserRole } from '../types';
import { BrandFooter } from './BrandFooter';

interface SOSOverlayProps {
  sos: SOSEvent;
  contacts: EmergencyContact[];
  userRole: UserRole;
  onResolve: (sosId: string, pin: string, falseAlarm: boolean) => Promise<void>;
  onMinimize: () => void;
  onCallAction: (label: string, phoneNumber: string) => void;
  onOpenCoppaTerms?: () => void;
}

export const SOSOverlay: React.FC<SOSOverlayProps> = ({
  sos,
  contacts,
  userRole,
  onResolve,
  onMinimize,
  onCallAction,
  onOpenCoppaTerms,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pinInput, setPinInput] = useState('');
  const [resolveMode, setResolveMode] = useState<'resolve' | 'false_alarm' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(sos.startedAt).getTime()) / 1000)));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [sos.startedAt]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');
  const primaryContact = contacts.find((c) => c.isPrimary) || contacts[0];

  const handleConfirmPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveMode) return;
    if (pinInput.trim().length < 4) {
      setError('Please enter your 4-digit Parent PIN.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onResolve(sos.id, pinInput, resolveMode === 'false_alarm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `EMERGENCY SOS - Kinder Shield: ${sos.kidName} (${sos.chipId}) needs help near ${sos.placeName}. Coordinates: ${sos.lat.toFixed(5)}, ${sos.lng.toFixed(5)} https://maps.google.com/?q=${sos.lat},${sos.lng}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#F4F8FF] text-[#0F172A] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Active SOS Emergency Screen"
    >
      {/* Top Emergency Header */}
      <div className="bg-[#EF4444] px-4 py-4 text-white shadow-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#EF4444] animate-sos-ring shrink-0">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                {sos.triggerType === 'fall_detection'
                  ? 'AUTO FALL DETECTION SOS (30s NO MOVEMENT)'
                  : 'SOS HARDWARE BUTTON HELD 3 SECONDS'}
              </p>
              <h2 className="font-display text-2xl font-bold leading-tight">
                {sos.kidName} Needs Immediate Attention
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onMinimize}
            className="min-h-[44px] rounded-full bg-white/20 px-4 text-xs font-bold text-white hover:bg-white/30 transition flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
            Minimize
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Kid Info, Timer, Location */}
          <div className="lg:col-span-6 space-y-4">
            <div className="ks-card border-[#EF4444]/40 p-5 space-y-4">
              <div className="flex items-center gap-4">
                {sos.kidPhotoUrl ? (
                  <img
                    src={sos.kidPhotoUrl}
                    alt={sos.kidName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 rounded-2xl border-2 border-[#EF4444] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#EFF6FF] font-display text-2xl font-bold text-[#2563EB]">
                    {sos.kidName.slice(0, 1)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-2xl font-bold text-[#0F172A]">{sos.kidName}</h3>
                  <p className="text-sm font-semibold text-[#475569]">
                    Chip ID: <span className="font-mono-num text-[#0F172A]">{sos.chipId}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-sm font-bold">
                    <span className="flex items-center gap-1.5 text-[#EF4444] font-mono-num">
                      <Clock className="h-4 w-4" />
                      Active {mins}:{secs}
                    </span>
                    <span className="flex items-center gap-1.5 text-[#0F172A] font-mono-num">
                      <Battery className="h-4 w-4 text-[#22C55E]" />
                      {sos.batteryPct}% Battery
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-4 space-y-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-5 w-5 text-[#EF4444] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">{sos.placeName}</p>
                    <p className="font-mono-num text-xs text-[#475569]">
                      GPS Lock: {sos.lat.toFixed(5)}, {sos.lng.toFixed(5)} · Live 4G LTE-M
                    </p>
                  </div>
                </div>

                <div className="mt-2 rounded-xl border border-[#EF4444]/25 bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#475569]">Abbottabad Live Telemetry</p>
                    <p className="text-sm font-bold text-[#0F172A]">
                      Pinpoint Accuracy ±4 meters
                    </p>
                  </div>
                  <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#EF4444]/15">
                    <span className="h-4 w-4 rounded-full bg-[#EF4444] animate-sos-ring" />
                  </div>
                </div>
              </div>

              {/* Parent Emergency Actions */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onCallAction(`Calling ${sos.kidName}'s Watch/Chip`, '+92 300 8823410')}
                  className="min-h-[48px] rounded-full bg-[#2563EB] px-4 text-sm font-bold text-white hover:bg-[#1D4ED8] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Phone className="h-4 w-4" />
                  Call {sos.kidName}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCallAction(
                      `Calling ${primaryContact?.name || 'Emergency Contact'}`,
                      primaryContact?.phone || '+92 300 1112222'
                    )
                  }
                  className="min-h-[48px] rounded-full bg-[#0EA5E9] px-4 text-sm font-bold text-white hover:bg-[#0284C7] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call {primaryContact?.name || 'Contact 1'}
                </button>
                <button
                  type="button"
                  onClick={() => onCallAction('Calling Rescue 1122 Pakistan', '1122')}
                  className="min-h-[48px] rounded-full bg-[#EF4444] px-4 text-sm font-bold text-white hover:bg-[#DC2626] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <AlertTriangle className="h-4 w-4" />
                  Call 1122 Rescue
                </button>
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="min-h-[48px] rounded-full border border-[#DBEAFE] bg-white px-4 text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageSquareShare className="h-4 w-4 text-[#22C55E]" />
                  Share via WhatsApp
                </button>
              </div>
            </div>
          </div>

          {/* Right: List-Based Escalation Log & PIN Resolve */}
          <div className="lg:col-span-6 space-y-4">
            <div className="ks-card overflow-hidden">
              <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5">
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  Automatic SOS Escalation Log
                </h3>
              </div>

              <ul className="divide-y divide-[#DBEAFE] bg-white">
                {sos.escalationLog.map((step, idx) => (
                  <li
                    key={step.id}
                    className="flex items-start justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                          step.status === 'completed'
                            ? 'bg-[#22C55E] text-white'
                            : 'bg-[#2563EB] text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{step.title}</p>
                        <p className="text-xs text-[#475569]">Channel: {step.channel}</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#475569] whitespace-nowrap">
                      {step.timeLabel}
                    </span>
                  </li>
                ))}
              </ul>

              {/* PIN Protected Resolve Controls */}
              <div className="p-5 border-t border-[#DBEAFE] bg-[#F4F8FF]">
                {userRole !== 'guardian' ? (
                  <div className="space-y-3">
                    {!resolveMode ? (
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setResolveMode('resolve')}
                          className="flex-1 min-h-[48px] rounded-full bg-[#22C55E] px-5 text-sm font-bold text-white hover:bg-[#16A34A] transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark Resolved (PIN)
                        </button>
                        <button
                          type="button"
                          onClick={() => setResolveMode('false_alarm')}
                          className="min-h-[48px] rounded-full border border-[#DBEAFE] bg-white px-5 text-sm font-bold text-[#475569] hover:text-[#0F172A] transition cursor-pointer"
                        >
                          Mark as False Alarm
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleConfirmPin} noValidate className="rounded-xl border border-[#DBEAFE] bg-white p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                            <Lock className="h-4 w-4 text-[#2563EB]" />
                            {resolveMode === 'false_alarm'
                              ? 'Enter Parent PIN to Mark False Alarm'
                              : 'Enter Parent PIN to Resolve SOS'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setResolveMode(null);
                              setError(null);
                            }}
                            className="text-xs font-bold text-[#475569] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        {error && <p className="text-xs font-bold text-[#EF4444]">{error}</p>}
                        <div className="flex gap-2">
                          <input
                            type="password"
                            maxLength={4}
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                            placeholder="4-digit PIN (demo: 1234)"
                            className="flex-1 min-h-[48px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-4 font-mono-num text-base tracking-widest"
                          />
                          <button
                            type="submit"
                            disabled={submitting}
                            className="min-h-[48px] rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl border border-[#DBEAFE] bg-white p-3 text-xs font-semibold text-[#475569]">
                    Guardian View-Only Mode: Only the Main Parent can resolve an active SOS with their Parent PIN.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <BrandFooter showVersion={true} variant="white" onOpenCoppaTerms={onOpenCoppaTerms} />
    </div>
  );
};
