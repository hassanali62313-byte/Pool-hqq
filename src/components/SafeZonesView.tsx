import React, { useState } from 'react';
import {
  Building2,
  Clock,
  Edit3,
  Home,
  Landmark,
  MapPin,
  Plus,
  School,
  ShieldCheck,
  Trash2,
  Trees,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Kid, SafeZone, UserRole } from '../types';
import { ZoneAreaMap, formatZoneAreaStats } from './ZoneAreaMap';

export interface ZoneTargetAccountOption {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isBot?: boolean;
  zonesCount: number;
}

interface SafeZonesViewProps {
  zones: SafeZone[];
  kids: Kid[];
  userRole: UserRole;
  plan: 'free' | 'plus';
  adminAccounts?: ZoneTargetAccountOption[];
  targetAccountId?: string;
  onChangeTargetAccount?: (accountId: string) => void;
  onCreateZone: (payload: Partial<SafeZone>) => Promise<void>;
  onUpdateZone: (zoneId: string, payload: Partial<SafeZone>) => Promise<void>;
  onDeleteZone: (zoneId: string) => Promise<void>;
  onSimulateBoundaryTest: (kidId: string, mode: 'outside_zone' | 'return_safe') => Promise<void>;
}

const PRESET_PLACES: Array<{
  label: string;
  areaName: string;
  presetType: SafeZone['presetType'];
  address: string;
  lat: number;
  lng: number;
}> = [
  {
    label: 'Home (Abbottabad)',
    areaName: 'Supply Bazaar Area',
    presetType: 'home',
    address: 'Supply Bazaar Road, Abbottabad',
    lat: 34.1688,
    lng: 73.2215,
  },
  {
    label: 'School - Beacon High',
    areaName: 'Mandian Campus Area',
    presetType: 'school',
    address: 'Mandian Main Campus, Abbottabad',
    lat: 34.1842,
    lng: 73.2356,
  },
  {
    label: 'Ladies & Kids Park',
    areaName: 'Jinnahabad Sector',
    presetType: 'park',
    address: 'Jinnahabad Park Sector, Abbottabad',
    lat: 34.1739,
    lng: 73.2292,
  },
  {
    label: 'Jamia Masjid Ilyasi',
    areaName: 'Nawan Shehr Area',
    presetType: 'masjid',
    address: 'Nawan Shehr, Abbottabad',
    lat: 34.1572,
    lng: 73.2408,
  },
  {
    label: "Grandma's House",
    areaName: 'Bilal Town Zone',
    presetType: 'grandma',
    address: 'Bilal Town Lane 4, Abbottabad',
    lat: 34.1615,
    lng: 73.214,
  },
];

function zoneIcon(type: SafeZone['presetType']) {
  switch (type) {
    case 'home':
      return <Home className="h-5 w-5 text-[#2563EB]" />;
    case 'school':
      return <School className="h-5 w-5 text-[#0EA5E9]" />;
    case 'park':
      return <Trees className="h-5 w-5 text-[#22C55E]" />;
    case 'masjid':
      return <Landmark className="h-5 w-5 text-[#2563EB]" />;
    case 'grandma':
      return <Users className="h-5 w-5 text-[#0EA5E9]" />;
    default:
      return <Building2 className="h-5 w-5 text-[#2563EB]" />;
  }
}

export const SafeZonesView: React.FC<SafeZonesViewProps> = ({
  zones,
  kids,
  userRole,
  plan,
  adminAccounts,
  targetAccountId,
  onChangeTargetAccount,
  onCreateZone,
  onUpdateZone,
  onDeleteZone,
  onSimulateBoundaryTest,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<SafeZone | null>(null);
  const [focusedZoneId, setFocusedZoneId] = useState<string | null>(zones[0]?.id || null);
  const [name, setName] = useState('');
  const [areaName, setAreaName] = useState('Abbottabad Central');
  const [presetType, setPresetType] = useState<SafeZone['presetType']>('school');
  const [addressQuery, setAddressQuery] = useState('');
  const [lat, setLat] = useState(34.1715);
  const [lng, setLng] = useState(73.2255);
  const [radiusM, setRadiusM] = useState(160);
  const [selectedKidIds, setSelectedKidIds] = useState<string[]>(kids.map((k) => k.id));
  const [alertOnEnter, setAlertOnEnter] = useState(true);
  const [alertOnLeave, setAlertOnLeave] = useState(true);
  const [schoolHoursOnly, setSchoolHoursOnly] = useState(false);
  const [schoolHoursRange, setSchoolHoursRange] = useState('07:30 - 14:30');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingZone(null);
    setName('');
    setAreaName('Abbottabad Central');
    setPresetType('custom');
    setAddressQuery('');
    setLat(zones[0]?.lat ?? 34.1705);
    setLng(zones[0]?.lng ?? 73.2245);
    setRadiusM(160);
    setSelectedKidIds(kids.map((k) => k.id));
    setAlertOnEnter(true);
    setAlertOnLeave(true);
    setSchoolHoursOnly(false);
    setSchoolHoursRange('07:30 - 14:30');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (z: SafeZone) => {
    setEditingZone(z);
    setName(z.name);
    setAreaName(z.areaName || '');
    setPresetType(z.presetType);
    setAddressQuery(z.address);
    setLat(z.lat);
    setLng(z.lng);
    setRadiusM(z.radiusM);
    setSelectedKidIds(z.kidIds);
    setAlertOnEnter(z.alertOnEnter);
    setAlertOnLeave(z.alertOnLeave);
    setSchoolHoursOnly(z.schoolHoursOnly);
    setSchoolHoursRange(z.schoolHoursRange);
    setError(null);
    setModalOpen(true);
  };

  const handleApplyPreset = (preset: (typeof PRESET_PLACES)[number]) => {
    setName(preset.label);
    setAreaName(preset.areaName);
    setPresetType(preset.presetType);
    setAddressQuery(preset.address);
    setLat(preset.lat);
    setLng(preset.lng);
    setSchoolHoursOnly(preset.presetType === 'school');
  };

  const toggleKidSelection = (kidId: string) => {
    setSelectedKidIds((prev) =>
      prev.includes(kidId) ? prev.filter((id) => id !== kidId) : [...prev, kidId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a Zone Name.');
      return;
    }
    const resolvedAddress =
      addressQuery.trim() ||
      (areaName.trim()
        ? `${areaName.trim()} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        : `Pinned Place (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    setSaving(true);
    try {
      const payload: Partial<SafeZone> = {
        name: trimmedName,
        areaName: areaName.trim() || undefined,
        presetType,
        address: resolvedAddress,
        lat,
        lng,
        radiusM,
        kidIds: selectedKidIds,
        alertOnEnter,
        alertOnLeave,
        schoolHoursOnly,
        schoolHoursRange,
      };
      if (editingZone) {
        await onUpdateZone(editingZone.id, payload);
      } else {
        await onCreateZone(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save safe zone');
    } finally {
      setSaving(false);
    }
  };

  const filteredPresets = PRESET_PLACES.filter(
    (p) =>
      !addressQuery.trim() ||
      p.label.toLowerCase().includes(addressQuery.toLowerCase()) ||
      p.address.toLowerCase().includes(addressQuery.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="ks-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Safe Zones (Geofences)
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Get instant Push + SMS alerts when kids enter or leave protected zones outside allowed hours.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {kids[0] && userRole !== 'guardian' && (
            <button
              type="button"
              onClick={() =>
                onSimulateBoundaryTest(
                  kids[0].id,
                  kids[0].status === 'outside_zone' ? 'return_safe' : 'outside_zone'
                )
              }
              className="min-h-[46px] rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-4 text-xs font-bold text-[#2563EB] hover:bg-[#DBEAFE] transition whitespace-nowrap cursor-pointer"
            >
              {kids[0].status === 'outside_zone'
                ? `Return ${kids[0].name} Inside Zone`
                : `Test ${kids[0].name} Leaving Zone`}
            </button>
          )}
          {userRole !== 'guardian' && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[46px] rounded-full bg-[#2563EB] px-5 text-sm font-bold text-white hover:bg-[#1D4ED8] transition flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Safe Zone
            </button>
          )}
        </div>
      </div>

      {userRole === 'superadmin' && adminAccounts && onChangeTargetAccount && (
        <div className="ks-card p-4 bg-[#EFF6FF] border-[#BFDBFE] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <UserCheck className="h-4 w-4 text-[#2563EB] shrink-0" />
            <span>Select User or Super Admin to Create / Delete Zones:</span>
          </div>
          <select
            value={targetAccountId || ''}
            onChange={(e) => onChangeTargetAccount(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#0F172A] min-w-[260px]"
            aria-label="Select User or Super Admin for Zone Management"
          >
            {adminAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.role === 'superadmin' ? '★ Super Admin: ' : acc.isBot ? '🤖 Bot: ' : '👤 User: '}
                {acc.name} ({acc.email}) · {acc.zonesCount} zone(s)
              </option>
            ))}
          </select>
        </div>
      )}

      {plan === 'free' && userRole !== 'superadmin' && (
        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-bold text-[#0F172A]">
          Free Plan includes 1 Safe Zone. Upgrade to Plus (Rs. 499/month) in Settings for unlimited Safe Zones.
        </div>
      )}

      {/* Interactive Zone Area Coverage Map */}
      <div className="ks-card p-4 space-y-3 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Zone Area Coverage Map
            </h3>
            <p className="text-xs text-[#475569]">
              Tap any Safe Zone below or on the map to inspect its circular geofence area.
            </p>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#2563EB]">
            {zones.length} Active Area{zones.length === 1 ? '' : 's'}
          </span>
        </div>
        <ZoneAreaMap
          zones={zones}
          focusedZoneId={focusedZoneId}
          onSelectZone={(id) => setFocusedZoneId(id)}
          heightClass="h-[250px]"
        />
      </div>

      {/* List-Based Safe Zones Directory */}
      <div className="ks-card overflow-hidden">
        <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 flex items-center justify-between text-xs font-bold text-[#0F172A]">
          <span>Configured Safe Zones ({zones.length})</span>
          <span className="text-[#2563EB]">Radius 50m – 500m</span>
        </div>

        <ul className="divide-y divide-[#DBEAFE] bg-white">
          {zones.map((zone) => {
            const assignedKids = kids.filter((k) => zone.kidIds.includes(k.id));
            const areaStats = formatZoneAreaStats(zone.radiusM);
            const isFocused = focusedZoneId === zone.id;
            return (
              <li
                key={zone.id}
                onClick={() => setFocusedZoneId(zone.id)}
                className={`px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between transition cursor-pointer ${
                  isFocused ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F4F8FF]/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] shrink-0">
                    {zoneIcon(zone.presetType)}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">{zone.name}</h3>
                      {zone.areaName && (
                        <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                          {zone.areaName}
                        </span>
                      )}
                      <span className="font-mono-num text-xs font-bold text-[#2563EB]">
                        · {zone.radiusM}m radius (~{areaStats.hectares} ha · {areaStats.sqMeters.toLocaleString()} m²)
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                      {zone.address}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#475569]">
                      <span>
                        On Enter: <strong className="text-[#0F172A]">{zone.alertOnEnter ? 'Yes' : 'Off'}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        On Leave: <strong className="text-[#0F172A]">{zone.alertOnLeave ? 'Yes' : 'Off'}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#0EA5E9]" />
                        {zone.schoolHoursOnly ? `School Hours (${zone.schoolHoursRange})` : '24/7 Active'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Kids:{' '}
                        <strong className="text-[#0F172A]">
                          {assignedKids.length > 0
                            ? assignedKids.map((k) => k.name).join(', ')
                            : 'None'}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {userRole !== 'guardian' && (
                  <div
                    className="flex items-center gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditModal(zone)}
                      className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteZone(zone.id)}
                      className="min-h-[40px] rounded-full border border-[#EF4444]/30 bg-white px-3.5 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 transition flex items-center gap-1.5 cursor-pointer"
                      aria-label={`Delete ${zone.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
          {zones.length === 0 && (
            <li className="px-5 py-8 text-center text-sm text-[#475569]">
              No Safe Zones configured for this account yet. Click &quot;Add Safe Zone&quot; to create one.
            </li>
          )}
        </ul>
      </div>

      {/* Add / Edit Safe Zone Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="ks-card w-full max-w-lg p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-[#DBEAFE] pb-3">
              <h3 className="font-display text-xl font-bold text-[#0F172A]">
                {editingZone ? 'Edit Safe Zone' : 'Add Safe Zone'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] rounded-full px-3 text-xs font-bold text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                Close
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs font-bold text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} noValidate className="space-y-4">
              <div>
                <p className="text-xs font-bold text-[#475569] mb-2">
                  Quick Presets (Abbottabad Places)
                </p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_PLACES.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className="min-h-[36px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-3 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A]">Zone Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Masjid / Tuition"
                    className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F172A]">Zone Area / Sector</label>
                  <input
                    type="text"
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder="e.g. Jinnahabad Area"
                    className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F172A]">Zone Category</label>
                  <select
                    value={presetType}
                    onChange={(e) => setPresetType(e.target.value as SafeZone['presetType'])}
                    className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                  >
                    <option value="home">Home</option>
                    <option value="school">School</option>
                    <option value="park">Park</option>
                    <option value="masjid">Masjid</option>
                    <option value="grandma">Grandma&apos;s House</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A]">
                  Place / Address (auto-filled when you tap the map)
                </label>
                <input
                  type="text"
                  value={addressQuery}
                  onChange={(e) => setAddressQuery(e.target.value)}
                  placeholder="Type street/landmark or tap map below..."
                  className="mt-1 w-full min-h-[46px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 text-sm"
                />
                {addressQuery.length > 0 && filteredPresets.length > 0 && (
                  <div className="mt-1.5 rounded-xl border border-[#DBEAFE] bg-white p-1.5 space-y-1">
                    {filteredPresets.slice(0, 3).map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleApplyPreset(item)}
                        className="w-full text-left rounded-lg px-3 py-1.5 text-xs hover:bg-[#EFF6FF] flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-bold text-[#0F172A]">{item.address}</span>
                        <span className="text-[#2563EB] font-bold">Select</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                  <span>Interactive Zone Area Placement</span>
                  <span className="font-mono-num text-[#2563EB]">
                    {lat.toFixed(4)}, {lng.toFixed(4)}
                  </span>
                </div>
                <ZoneAreaMap
                  zones={zones.filter((z) => z.id !== editingZone?.id)}
                  draftZone={{ lat, lng, radiusM, name: name || 'Zone Area' }}
                  onPickLocation={(pickedLat, pickedLng) => {
                    setLat(pickedLat);
                    setLng(pickedLng);
                    if (!addressQuery.trim() || addressQuery.startsWith('Pinned Place') || addressQuery.includes('(')) {
                      setAddressQuery(
                        areaName.trim()
                          ? `${areaName.trim()} (${pickedLat.toFixed(4)}, ${pickedLng.toFixed(4)})`
                          : `Pinned Place (${pickedLat.toFixed(4)}, ${pickedLng.toFixed(4)})`
                      );
                    }
                  }}
                  heightClass="h-[200px]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569]">Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={lat}
                      onChange={(e) => setLat(Number(e.target.value))}
                      className="mt-0.5 w-full min-h-[38px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569]">Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={lng}
                      onChange={(e) => setLng(Number(e.target.value))}
                      className="mt-0.5 w-full min-h-[38px] rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 font-mono-num text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] p-3.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                  <span>Geofence Radius &amp; Zone Area</span>
                  <span className="font-mono-num text-[#2563EB] text-sm">
                    {radiusM}m · ~{formatZoneAreaStats(radiusM).hectares} ha (
                    {formatZoneAreaStats(radiusM).sqMeters.toLocaleString()} m²)
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={500}
                  step={10}
                  value={radiusM}
                  onChange={(e) => setRadiusM(Number(e.target.value))}
                  className="mt-2 w-full accent-[#2563EB]"
                />
                <div className="flex justify-between text-[11px] font-mono-num text-[#475569]">
                  <span>50m</span>
                  <span>250m</span>
                  <span>500m</span>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-[#0F172A] mb-2">Monitor Kids in This Zone</p>
                <div className="flex flex-wrap gap-2">
                  {kids.map((k) => {
                    const checked = selectedKidIds.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => toggleKidSelection(k.id)}
                        className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition cursor-pointer ${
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
              </div>

              <ul className="rounded-xl border border-[#DBEAFE] bg-white divide-y divide-[#DBEAFE] text-xs font-bold text-[#0F172A]">
                <li className="flex items-center justify-between px-3.5 py-2.5">
                  <span>Alert On Enter</span>
                  <input
                    type="checkbox"
                    checked={alertOnEnter}
                    onChange={(e) => setAlertOnEnter(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                </li>
                <li className="flex items-center justify-between px-3.5 py-2.5">
                  <span>Alert On Leave</span>
                  <input
                    type="checkbox"
                    checked={alertOnLeave}
                    onChange={(e) => setAlertOnLeave(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                </li>
                <li className="flex items-center justify-between px-3.5 py-2.5">
                  <span>School Hours Only ({schoolHoursRange})</span>
                  <input
                    type="checkbox"
                    checked={schoolHoursOnly}
                    onChange={(e) => setSchoolHoursOnly(e.target.checked)}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                </li>
              </ul>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white hover:bg-[#1D4ED8] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                {editingZone ? 'Save Zone Changes' : 'Create Safe Zone'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
