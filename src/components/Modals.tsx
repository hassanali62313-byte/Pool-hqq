import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryLow,
  CheckCircle2,
  Cpu,
  MessageCircle,
  Navigation,
  PhoneCall,
  QrCode,
  Send,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { DeviceType, Kid, UserRole } from '../types';

interface PairKidModalProps {
  initialKid?: Kid | null;
  onClose: () => void;
  onTestChip: (
    chipId: string,
    deviceType: DeviceType
  ) => Promise<{ signalBars: number; batteryPct: number; locationName: string }>;
  onSave: (payload: {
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
  }) => Promise<void>;
}

export const PairKidModal: React.FC<PairKidModalProps> = ({
  initialKid,
  onClose,
  onTestChip,
  onSave,
}) => {
  const [name, setName] = useState(initialKid?.name || '');
  const [age, setAge] = useState(initialKid?.age || 7);
  const [gender, setGender] = useState<'Girl' | 'Boy'>(initialKid?.gender || 'Girl');
  const [school, setSchool] = useState(initialKid?.school || 'Beacon High School');
  const [className, setClassName] = useState(initialKid?.className || 'Grade 2-A');
  const [bloodGroup, setBloodGroup] = useState(initialKid?.bloodGroup || 'O+');
  const [allergies, setAllergies] = useState(initialKid?.allergies || 'None');
  const [chipId, setChipId] = useState(initialKid?.chipId || 'KS-542190');
  const [deviceType, setDeviceType] = useState<DeviceType>(initialKid?.deviceType || 'watch');
  const [pinColor, setPinColor] = useState<string>(initialKid?.pinColor || '#2563EB');
  const [testInfo, setTestInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleTest = async () => {
    setError(null);
    try {
      const data = await onTestChip(chipId, deviceType);
      setTestInfo(
        `Connected! Signal ${data.signalBars}/4 · Battery ${data.batteryPct}% · GPS Lock at ${data.locationName}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test failed');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: initialKid?.id,
        name,
        age,
        gender,
        school,
        className,
        bloodGroup,
        allergies,
        chipId,
        deviceType,
        pinColor,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save kid');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="ks-card w-full max-w-lg p-6 space-y-4 my-8">
        <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
          <h3 className="font-display text-xl font-bold text-[#0F172A]">
            {initialKid ? `Edit ${initialKid.name}` : 'Add Kid & Pair Chip'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#475569] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs font-bold text-[#B91C1C]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-[#0F172A]">Child Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Age</label>
              <input
                type="number"
                min={1}
                max={18}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Girl' | 'Boy')}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              >
                <option value="Girl">Girl</option>
                <option value="Boy">Boy</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">School</label>
              <input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Class</label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Blood Group</label>
              <input
                type="text"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A]">Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-sm text-[#0F172A]"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A]">
                Kinder Shield Chip Pairing (KS-XXXXXX)
              </span>
              <button
                type="button"
                onClick={() => setChipId(`KS-${Math.floor(100000 + Math.random() * 899999)}`)}
                className="flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5" /> Scan QR Code
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={chipId}
                onChange={(e) => setChipId(e.target.value.toUpperCase())}
                placeholder="KS-882341"
                className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm font-bold text-[#0F172A]"
                required
              />
              <select
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                className="min-h-[46px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm text-[#0F172A]"
              >
                <option value="watch">Watch</option>
                <option value="bracelet">Bracelet</option>
                <option value="pony_clip">Pony Clip / Hair Clip</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTest}
                className="min-h-[40px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] cursor-pointer"
              >
                Test Connection
              </button>
              {testInfo && (
                <span className="text-xs font-bold text-[#22C55E] flex items-center gap-1">
                  <CheckCircle2 className="h-4 w-4" />
                  {testInfo}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F172A]">Live Map Pin Colour</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {['#2563EB', '#0EA5E9', '#16A34A', '#D97706', '#E11D48', '#0D9488', '#1E40AF', '#334155'].map(
                (hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPinColor(hex)}
                    className={`h-7 w-7 rounded-full border-2 cursor-pointer transition ${
                      pinColor.toUpperCase() === hex
                        ? 'border-[#0F172A] scale-110'
                        : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Pin colour ${hex}`}
                  />
                )
              )}
              <input
                type="color"
                value={pinColor}
                onChange={(e) => setPinColor(e.target.value.toUpperCase())}
                className="h-7 w-7 rounded-full border border-[#DBEAFE] bg-white p-0 cursor-pointer"
                aria-label="Custom map pin colour"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-full bg-[#2563EB] text-sm font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            {initialKid ? 'Save Kid Profile' : 'Save Kid & Activate Tracking'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface DeviceModalProps {
  kid: Kid;
  userRole: UserRole;
  onClose: () => void;
  onSimulateSOS: (kidId: string, type: 'button_3s' | 'fall_detection') => Promise<void>;
  onSimulateMove: (
    kidId: string,
    mode: 'outside_zone' | 'return_safe' | 'low_battery'
  ) => Promise<void>;
}

export const DeviceModal: React.FC<DeviceModalProps> = ({
  kid,
  userRole,
  onClose,
  onSimulateSOS,
  onSimulateMove,
}) => {
  const [busy, setBusy] = useState(false);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const specsList = [
    { label: 'Chip ID', value: kid.chipId },
    { label: 'Positioning', value: 'GPS + LBS + WiFi' },
    { label: 'Cellular SIM', value: '4G LTE-M / NB-IoT' },
    { label: 'Battery & Health', value: `${kid.batteryPct}% (Health ${kid.batteryHealthPct}%)` },
    { label: 'Enclosure & Sensors', value: 'IP67 Waterproof · Accelerometer Fall Detection' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="ks-card w-full max-w-lg p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-6 w-6 text-[#2563EB]" />
            <div>
              <h3 className="font-display text-xl font-bold text-[#0F172A]">
                {kid.name}&apos;s Chip ({kid.chipId})
              </h3>
              <p className="text-xs text-[#475569]">
                {kid.deviceType.replace('_', ' ').toUpperCase()} · Firmware {kid.firmwareVersion}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#475569] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* List-based Hardware Specs */}
        <ul className="rounded-2xl border border-[#DBEAFE] bg-white divide-y divide-[#DBEAFE] text-xs">
          {specsList.map((spec) => (
            <li key={spec.label} className="flex items-center justify-between px-4 py-3">
              <span className="font-semibold text-[#475569]">{spec.label}</span>
              <span className="font-mono-num font-bold text-[#0F172A] text-right">{spec.value}</span>
            </li>
          ))}
        </ul>

        {/* List-based Simulator Options */}
        <div className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] overflow-hidden">
          <p className="px-4 py-2.5 text-xs font-bold text-[#0F172A] border-b border-[#DBEAFE]">
            Hardware Event &amp; Safety Simulator
          </p>
          <div className="divide-y divide-[#DBEAFE] bg-white">
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F172A]">3-Second SOS Button Hold</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(() => onSimulateSOS(kid.id, 'button_3s'))}
                className="min-h-[38px] rounded-full bg-[#EF4444] px-4 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Trigger SOS
              </button>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F172A]">Accelerometer Fall + 30s Idle</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(() => onSimulateSOS(kid.id, 'fall_detection'))}
                className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Test Fall SOS
              </button>
            </div>
            {userRole !== 'guardian' && (
              <>
                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">Geofence Boundary Check</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(() =>
                        onSimulateMove(
                          kid.id,
                          kid.status === 'outside_zone' ? 'return_safe' : 'outside_zone'
                        )
                      )
                    }
                    className="min-h-[38px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {kid.status === 'outside_zone' ? 'Return Inside' : 'Walk Outside'}
                  </button>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">Battery Drain Simulation</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction(() => onSimulateMove(kid.id, 'low_battery'))}
                    className="min-h-[38px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#F59E0B] flex items-center gap-1.5 cursor-pointer"
                  >
                    <BatteryLow className="h-3.5 w-3.5" />
                    Test &lt;20%
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CommModalProps {
  kid: Kid;
  userRole: UserRole;
  onClose: () => void;
  onSendVoiceMessage: (kidId: string, text: string) => Promise<void>;
  onAssignPickup: (
    kidId: string,
    payload: {
      personName: string;
      phone: string;
      relationship: string;
      codeWord: string;
      notifySchool: boolean;
    }
  ) => Promise<void>;
  onCallAction: (label: string, phoneNumber: string) => void;
}

export const CommModal: React.FC<CommModalProps> = ({
  kid,
  userRole,
  onClose,
  onSendVoiceMessage,
  onAssignPickup,
  onCallAction,
}) => {
  const [customMsg, setCustomMsg] = useState('');
  const [pickupName, setPickupName] = useState(kid.todayPickup?.personName || 'Mother');
  const [pickupPhone, setPickupPhone] = useState(kid.todayPickup?.phone || '+92 300 1112222');
  const [pickupRel, setPickupRel] = useState(kid.todayPickup?.relationship || 'Mother');
  const [codeWord, setCodeWord] = useState(kid.todayPickup?.codeWord || 'Blue Sky');
  const [notifySchool, setNotifySchool] = useState(true);
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);

  const presets = ['Where are you?', 'Come Home', 'I am coming'];

  const handlePreset = async (text: string) => {
    await onSendVoiceMessage(kid.id, text);
    setSentFeedback(`Voice message "${text}" delivered to ${kid.name}'s ${kid.deviceType.replace('_', ' ')}!`);
  };

  const handleCustomSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMsg.trim()) return;
    await onSendVoiceMessage(kid.id, customMsg.trim());
    setSentFeedback(`Voice message "${customMsg.trim()}" delivered to ${kid.name}!`);
    setCustomMsg('');
  };

  const handleSavePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAssignPickup(kid.id, {
      personName: pickupName,
      phone: pickupPhone,
      relationship: pickupRel,
      codeWord,
      notifySchool,
    });
    setSentFeedback(
      `Today's pickup assigned to ${pickupName} (Code Word: ${codeWord})${
        notifySchool ? ` & ${kid.school} notified.` : '.'
      }`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="ks-card w-full max-w-lg p-6 space-y-5 my-8">
        <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
          <div>
            <h3 className="font-display text-xl font-bold text-[#0F172A]">
              Call, Voice Message &amp; Pickup — {kid.name}
            </h3>
            <p className="text-xs text-[#475569]">
              {kid.deviceType === 'watch'
                ? 'Watch SIM supports direct 2-way voice calling'
                : 'Uses Chip Voice Alert speaker + parent phone bridge'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#475569] hover:bg-[#EFF6FF] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sentFeedback && (
          <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-bold text-[#15803D]">
            {sentFeedback}
          </div>
        )}

        <button
          type="button"
          onClick={() => onCallAction(`Calling ${kid.name} (${kid.chipId})`, '+92 300 8823410')}
          className="w-full min-h-[48px] rounded-full bg-[#2563EB] text-sm font-bold text-white hover:bg-[#1D4ED8] flex items-center justify-center gap-2 cursor-pointer"
        >
          <PhoneCall className="h-4 w-4" />
          Call {kid.name} Now
        </button>

        {/* Pre-set Voice Messages */}
        <div className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-4 space-y-3">
          <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
            <MessageCircle className="h-4 w-4 text-[#2563EB]" /> Pre-set Voice Messages
          </p>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handlePreset(p)}
                className="min-h-[40px] rounded-full border border-[#BFDBFE] bg-white px-4 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
              >
                &ldquo;{p}&rdquo;
              </button>
            ))}
          </div>
          <form onSubmit={handleCustomSend} className="flex gap-2">
            <input
              type="text"
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              placeholder="Or type quick voice prompt..."
              className="flex-1 min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm text-[#0F172A]"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* Today's Pickup Person */}
        {userRole !== 'guardian' && (
          <form
            onSubmit={handleSavePickup}
            className="rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF] p-4 space-y-3"
          >
            <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-[#2563EB]" /> Today&apos;s School Pickup Person &amp; Code Word
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={pickupName}
                onChange={(e) => setPickupName(e.target.value)}
                placeholder="Authorized Person Name"
                className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm text-[#0F172A]"
                required
              />
              <input
                type="tel"
                value={pickupPhone}
                onChange={(e) => setPickupPhone(e.target.value)}
                placeholder="+92 300 1112222"
                className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-mono-num text-sm text-[#0F172A]"
                required
              />
              <input
                type="text"
                value={pickupRel}
                onChange={(e) => setPickupRel(e.target.value)}
                placeholder="Relationship"
                className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 text-sm text-[#0F172A]"
              />
              <input
                type="text"
                value={codeWord}
                onChange={(e) => setCodeWord(e.target.value)}
                placeholder="Secret Code Word"
                className="min-h-[44px] rounded-xl border border-[#DBEAFE] bg-white px-3 font-bold text-sm text-[#0F172A]"
                required
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifySchool}
                  onChange={(e) => setNotifySchool(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                Notify {kid.school} Now
              </label>
              <button
                type="submit"
                className="min-h-[42px] rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Save Pickup &amp; Notify School
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
