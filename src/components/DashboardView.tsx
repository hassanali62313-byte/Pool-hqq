import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  BatteryCharging,
  BatteryWarning,
  CheckCircle2,
  Cpu,
  History,
  Maximize2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Signal,
  Sparkles,
  UserCheck,
  Watch,
  Waves,
} from 'lucide-react';
import type { Kid, ParentProfile, SafeZone, SOSEvent, VoiceMessageLog } from '../types';

interface DashboardViewProps {
  user: ParentProfile;
  kids: Kid[];
  zones: SafeZone[];
  sosEvents: SOSEvent[];
  voiceMessages: VoiceMessageLog[];
  selectedKidId: string | null;
  onSelectKid: (kidId: string) => void;
  onCallKid: (kid: Kid) => void;
  onOpenComm: (kid: Kid) => void;
  onLocateKid: (kidId: string) => void;
  onInspectChip: (kid: Kid) => void;
  onOpenSOS: (kidId: string) => void;
  onViewSOSHistory: (kid: Kid) => void;
  onOpenAddKid: () => void;
  onTriggerQuickSOS: (kidId: string) => void;
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

function deviceBadgeIcon(type: Kid['deviceType']) {
  if (type === 'watch') return <Watch className="h-3.5 w-3.5 text-[#2563EB]" />;
  if (type === 'bracelet') return <Waves className="h-3.5 w-3.5 text-[#0EA5E9]" />;
  return <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />;
}

function statusVisuals(kid: Kid) {
  if (kid.status === 'sos') {
    return {
      pill: 'text-[#EF4444]',
      label: 'SOS Active',
    };
  }
  if (kid.status === 'outside_zone') {
    return {
      pill: 'text-[#D97706]',
      label: 'Outside Zone',
    };
  }
  if (kid.status === 'moving') {
    return {
      pill: 'text-[#0284C7]',
      label: 'On the Way',
    };
  }
  if (kid.status === 'low_battery' || kid.batteryPct < 20) {
    return {
      pill: 'text-[#D97706]',
      label: `${kid.statusLabel} (Low Battery)`,
    };
  }
  return {
    pill: 'text-[#15803D]',
    label: kid.statusLabel,
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  kids,
  zones,
  sosEvents,
  voiceMessages,
  selectedKidId,
  onSelectKid,
  onCallKid,
  onOpenComm,
  onLocateKid,
  onInspectChip,
  onOpenSOS,
  onViewSOSHistory,
  onOpenAddKid,
  onTriggerQuickSOS,
}) => {
  const miniMapRef = useRef<HTMLDivElement | null>(null);
  const miniLeafletRef = useRef<L.Map | null>(null);
  const miniLayerRef = useRef<L.LayerGroup | null>(null);

  const activeSOS = sosEvents.filter((s) => s.status === 'active');
  const outsideKids = kids.filter((k) => k.status === 'outside_zone');
  const lowBatteryKids = kids.filter((k) => k.batteryPct < 20);

  const totalZonesVisited = kids.reduce((acc, k) => acc + k.zonesVisitedToday, 0);
  const totalDistance = kids.reduce((acc, k) => acc + k.distanceKmToday, 0).toFixed(1);
  const totalSteps = kids.reduce((acc, k) => acc + k.stepsToday, 0);
  const minBattery = kids.length ? Math.min(...kids.map((k) => k.batteryPct)) : 100;

  useEffect(() => {
    if (!miniMapRef.current || miniLeafletRef.current) return;
    const first = kids[0];
    const map = L.map(miniMapRef.current, {
      center: [first?.lat ?? 34.1725, first?.lng ?? 73.2265],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    miniLeafletRef.current = map;
    miniLayerRef.current = layer;

    return () => {
      map.remove();
      miniLeafletRef.current = null;
      miniLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = miniLeafletRef.current;
    const layer = miniLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    zones.forEach((z) => {
      L.circle([z.lat, z.lng], {
        radius: z.radiusM,
        color: '#2563EB',
        weight: 1.5,
        fillColor: '#2563EB',
        fillOpacity: 0.12,
      }).addTo(layer);
    });

    kids.forEach((kid) => {
      const fill =
        kid.status === 'sos'
          ? '#EF4444'
          : kid.pinColor && /^#[0-9A-Fa-f]{6}$/.test(kid.pinColor)
          ? kid.pinColor
          : kid.status === 'outside_zone' || kid.status === 'moving'
          ? '#0EA5E9'
          : '#2563EB';

      const marker = L.marker([kid.lat, kid.lng], {
        icon: L.divIcon({
          className: 'ks-mini-pin',
          html: `<div style="transform:translate(-50%,-50%);padding:3px 9px;border-radius:9999px;background:${fill};color:#FFFFFF;border:2px solid #FFFFFF;font-family:Nunito,sans-serif;font-size:11px;font-weight:800;box-shadow:0 4px 10px rgba(15,23,42,0.25);white-space:nowrap;">${kid.name}</div>`,
          iconSize: [0, 0],
        }),
      });
      marker.on('click', () => onSelectKid(kid.id));
      marker.addTo(layer);
    });

    const focused = kids.find((k) => k.id === selectedKidId);
    if (focused) {
      map.panTo([focused.lat, focused.lng], { animate: true });
    }
  }, [kids, zones, selectedKidId, onSelectKid]);

  const summaryState =
    activeSOS.length > 0
      ? {
          title: `${activeSOS.length} SOS Active — Immediate Action`,
          subtitle: `${activeSOS[0].kidName} triggered SOS near ${activeSOS[0].placeName}.`,
          accentBg: 'bg-[#EF4444]/10 border-[#EF4444]',
          icon: <ShieldAlert className="h-7 w-7 text-[#EF4444] animate-sos-ring" />,
          ctaLabel: 'Open SOS Screen',
          ctaAction: () => onOpenSOS(activeSOS[0].kidId),
          ctaClass: 'bg-[#EF4444] text-white hover:bg-[#DC2626]',
        }
      : outsideKids.length > 0
      ? {
          title: `${outsideKids.length} Kid Outside Safe Zone`,
          subtitle: `${outsideKids[0].name} is currently at ${outsideKids[0].currentPlace}.`,
          accentBg: 'bg-[#EFF6FF] border-[#0EA5E9]',
          icon: <AlertTriangle className="h-7 w-7 text-[#0EA5E9]" />,
          ctaLabel: `Locate ${outsideKids[0].name}`,
          ctaAction: () => onLocateKid(outsideKids[0].id),
          ctaClass: 'bg-[#0EA5E9] text-white hover:bg-[#0284C7]',
        }
      : {
          title: 'All Kids Safe',
          subtitle:
            kids.length > 0
              ? `All ${kids.length} Kinder Shield chips online inside safe zones.`
              : 'Pair your first Kinder Shield chip to begin live tracking.',
          accentBg: 'bg-[#EFF6FF] border-[#BFDBFE]',
          icon: <ShieldCheck className="h-7 w-7 text-[#22C55E]" />,
          ctaLabel: kids[0] ? 'Expand Live Map' : 'Pair First Chip',
          ctaAction: () => (kids[0] ? onLocateKid(kids[0].id) : onOpenAddKid()),
          ctaClass: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
        };

  const todayStatsList = [
    { label: 'Zones Visited Today', value: `${totalZonesVisited} zones`, accent: 'text-[#0F172A]' },
    { label: 'Combined Distance', value: `${totalDistance} km`, accent: 'text-[#2563EB]' },
    { label: 'Total Steps Logged', value: totalSteps.toLocaleString(), accent: 'text-[#0F172A]' },
    {
      label: 'Battery & SOS Status',
      value: `${lowBatteryKids.length > 0 ? `${minBattery}% Low` : 'Healthy'} · ${sosEvents.length} SOS`,
      accent: activeSOS.length > 0 ? 'text-[#EF4444]' : 'text-[#22C55E]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div
        className={`ks-card border p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${summaryState.accentBg}`}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-[#DBEAFE] shrink-0">
            {summaryState.icon}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              {summaryState.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">{summaryState.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={summaryState.ctaAction}
          className={`min-h-[46px] rounded-full px-5 text-xs font-bold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer ${summaryState.ctaClass}`}
        >
          {summaryState.ctaLabel}
        </button>
      </div>

      {/* List-Based Kids & Paired Chips Directory */}
      <div className="ks-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              Kids &amp; Paired Chips List ({kids.length})
            </h3>
            <p className="text-xs text-[#475569]">
              Tap any child row to focus on live radar or launch Call, Message, Map, and SOS actions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {kids[0] && (
              <button
                type="button"
                onClick={() => onTriggerQuickSOS(kids[0].id)}
                className="min-h-[40px] rounded-full border border-[#EF4444]/40 bg-white px-4 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 transition cursor-pointer"
              >
                Test SOS
              </button>
            )}
            {user.role !== 'guardian' && (
              <button
                type="button"
                onClick={onOpenAddKid}
                className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Kid / Chip
              </button>
            )}
          </div>
        </div>

        <ul className="divide-y divide-[#DBEAFE] bg-white">
          {kids.map((kid) => {
            const st = statusVisuals(kid);
            const isSelected = selectedKidId === kid.id;
            return (
              <li
                key={kid.id}
                onClick={() => onSelectKid(kid.id)}
                className={`px-5 py-4 transition cursor-pointer flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between ${
                  kid.status === 'sos'
                    ? 'bg-[#EF4444]/5'
                    : isSelected
                    ? 'bg-[#EFF6FF]/70'
                    : 'hover:bg-[#F4F8FF]/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {kid.photoUrl ? (
                    <img
                      src={kid.photoUrl}
                      alt={kid.name}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-2xl border border-[#DBEAFE] object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] font-display text-xl font-bold text-[#2563EB] shrink-0">
                      {kid.name[0]}
                    </div>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-lg font-bold text-[#0F172A]">
                        {kid.name}, {kid.age}
                      </h4>
                      <span className={`text-xs font-extrabold ${st.pill}`}>· {st.label}</span>
                      <span className="text-xs font-semibold text-[#475569] flex items-center gap-1">
                        {deviceBadgeIcon(kid.deviceType)}
                        <span className="capitalize">{kid.deviceType.replace('_', ' ')}</span>
                        <span className="font-mono-num text-[#0F172A]">({kid.chipId})</span>
                      </span>
                    </div>

                    <p className="text-xs font-bold text-[#0F172A] flex flex-wrap items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                      <span>{kid.currentPlace}</span>
                      <span className="font-mono-num font-normal text-[#475569]">
                        · Seen {formatTimeAgo(kid.lastSyncAt)}
                      </span>
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569] pt-0.5">
                      <span className="flex items-center gap-1 font-mono-num font-bold text-[#0F172A]">
                        {kid.batteryPct < 20 ? (
                          <BatteryWarning className="h-3.5 w-3.5 text-[#F59E0B]" />
                        ) : (
                          <BatteryCharging className="h-3.5 w-3.5 text-[#22C55E]" />
                        )}
                        {kid.batteryPct}%
                      </span>
                      <span className="flex items-center gap-1 font-mono-num font-bold text-[#0F172A]">
                        <Signal className="h-3.5 w-3.5 text-[#2563EB]" />
                        {kid.signalBars}/4
                      </span>
                      {kid.todayPickup && (
                        <span className="flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                          Pickup: <strong className="text-[#0F172A]">{kid.todayPickup.personName}</strong> (
                          <span className="font-mono-num font-bold">{kid.todayPickup.codeWord}</span>)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Button Row */}
                <div
                  className="flex flex-wrap items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onCallKid(kid)}
                    className="min-h-[40px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenComm(kid)}
                    className="min-h-[40px] rounded-full bg-[#0EA5E9] px-4 text-xs font-bold text-white hover:bg-[#0284C7] flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Message
                  </button>
                  <button
                    type="button"
                    onClick={() => onLocateKid(kid.id)}
                    className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Locate
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewSOSHistory(kid)}
                    className="min-h-[40px] rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-bold text-[#475569] hover:text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" />
                    SOS
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectChip(kid)}
                    title="Inspect Hardware Chip"
                    className="min-h-[40px] min-w-[40px] rounded-full border border-[#DBEAFE] bg-white flex items-center justify-center text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <Cpu className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bottom Split: List-Based Today Stats + Voice Log on Left, Live Map Radar on Right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-5 space-y-5">
          {/* Today Stats List */}
          <div className="ks-card overflow-hidden">
            <div className="border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Today&apos;s Family Summary
              </h3>
            </div>
            <ul className="divide-y divide-[#DBEAFE] bg-white">
              {todayStatsList.map((stat) => (
                <li key={stat.label} className="px-5 py-3.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#475569]">{stat.label}</span>
                  <span className={`font-mono-num text-sm font-bold ${stat.accent}`}>{stat.value}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recent Voice Prompts List */}
          {voiceMessages.length > 0 && (
            <div className="ks-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3 text-xs font-bold">
                <span className="text-[#0F172A]">Recent Voice Prompts</span>
                <span className="text-[#2563EB]">4G LTE-M Delivered</span>
              </div>
              <ul className="divide-y divide-[#DBEAFE] bg-white">
                {voiceMessages.slice(0, 3).map((vm) => (
                  <li
                    key={vm.id}
                    className="flex items-center justify-between px-5 py-3 text-xs"
                  >
                    <span>
                      <strong className="text-[#0F172A]">{vm.kidName}:</strong>{' '}
                      <span className="text-[#475569]">&ldquo;{vm.text}&rdquo;</span>
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Live Radar Map */}
        <div className="xl:col-span-7 ks-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DBEAFE] px-5 py-3.5 bg-[#F4F8FF]">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Live Family Radar · Abbottabad
              </h3>
              <p className="text-xs text-[#475569]">
                Blue pins = Safe · Sky Blue = Moving · Red = SOS
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLocateKid(selectedKidId || kids[0]?.id || '')}
              className="min-h-[38px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Full Map
            </button>
          </div>
          <div ref={miniMapRef} className="h-[320px] sm:h-[340px] w-full z-0" />
        </div>
      </div>
    </div>
  );
};
