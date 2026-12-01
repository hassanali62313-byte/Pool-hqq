import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  Compass,
  Copy,
  Layers,
  MapPin,
  Palette,
  Phone,
  Route,
  Share2,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import type { Kid, SafeZone, ShareLocationLink, UserRole } from '../types';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const KID_PIN_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Sky Blue', hex: '#0EA5E9' },
  { name: 'Emerald', hex: '#16A34A' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Coral Rose', hex: '#E11D48' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Deep Navy', hex: '#1E40AF' },
  { name: 'Slate', hex: '#334155' },
];

interface LiveMapViewProps {
  kids: Kid[];
  zones: SafeZone[];
  selectedKidId: string | null;
  userRole: UserRole;
  onSelectKid: (kidId: string) => void;
  onUpdateKidColor: (kidId: string, pinColor: string) => Promise<void>;
  onShareLiveLocation: (kidId: string) => Promise<ShareLocationLink | null>;
  onCallKid: (kid: Kid) => void;
  onOpenSOS: (kidId: string) => void;
}

function getPinColor(kid: Kid): { fill: string; ring: string; label: string } {
  if (kid.status === 'sos') return { fill: '#EF4444', ring: 'rgba(239,68,68,0.35)', label: 'SOS' };
  if (kid.pinColor && /^#[0-9A-Fa-f]{6}$/.test(kid.pinColor)) {
    return {
      fill: kid.pinColor,
      ring: `${kid.pinColor}40`,
      label: kid.statusLabel || 'Custom',
    };
  }
  if (kid.status === 'moving' || kid.status === 'outside_zone') {
    return {
      fill: '#0EA5E9',
      ring: 'rgba(14,165,233,0.35)',
      label: kid.status === 'outside_zone' ? 'Outside' : 'Moving',
    };
  }
  return { fill: '#2563EB', ring: 'rgba(37,99,235,0.3)', label: 'Safe' };
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export const LiveMapView: React.FC<LiveMapViewProps> = ({
  kids,
  zones,
  selectedKidId,
  userRole,
  onSelectKid,
  onUpdateKidColor,
  onShareLiveLocation,
  onCallKid,
  onOpenSOS,
}) => {
  const isOnline = useOnlineStatus();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');
  const [showRoute, setShowRoute] = useState(true);
  const [tileError, setTileError] = useState(false);
  const [shareLink, setShareLink] = useState<ShareLocationLink | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [savingColor, setSavingColor] = useState(false);

  const activeKid = useMemo(
    () => kids.find((k) => k.id === selectedKidId) || kids[0] || null,
    [kids, selectedKidId]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const centerLat = activeKid?.lat ?? 34.1725;
    const centerLng = activeKid?.lng ?? 73.2265;

    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: true,
    });

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      mapStyle === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const attribution =
      mapStyle === 'satellite' ? 'Tiles &copy; Esri' : '&copy; OpenStreetMap contributors';

    const tileLayer = L.tileLayer(url, {
      attribution,
      maxZoom: 19,
    });

    tileLayer.on('tileerror', () => setTileError(true));
    tileLayer.on('tileload', () => setTileError(false));

    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;
  }, [mapStyle]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    zones.forEach((zone) => {
      const circleColor = zone.presetType === 'school' ? '#0EA5E9' : '#2563EB';
      const circle = L.circle([zone.lat, zone.lng], {
        radius: zone.radiusM,
        color: circleColor,
        weight: 2,
        fillColor: circleColor,
        fillOpacity: 0.14,
        dashArray: '5, 5',
      });
      circle.bindTooltip(`${zone.name} (${zone.radiusM}m)`, {
        direction: 'top',
        opacity: 0.9,
      });
      circle.addTo(group);
    });

    if (showRoute && activeKid && activeKid.todayRoute.length > 1) {
      const activeRouteColor = getPinColor(activeKid).fill;
      const coords = activeKid.todayRoute.map((pt) => [pt.lat, pt.lng] as [number, number]);
      L.polyline(coords, {
        color: activeRouteColor,
        weight: 4,
        opacity: 0.85,
        dashArray: '8, 6',
      }).addTo(group);

      const start = activeKid.todayRoute[0];
      L.circleMarker([start.lat, start.lng], {
        radius: 6,
        color: '#0F172A',
        fillColor: activeRouteColor,
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip(`Start: ${start.placeName || 'Home'}`)
        .addTo(group);
    }

    kids.forEach((kid) => {
      const { fill, ring } = getPinColor(kid);
      const isSelected = activeKid?.id === kid.id;
      const pulseHtml =
        kid.status === 'sos'
          ? `<div style="position:absolute;inset:-8px;border-radius:9999px;background:${ring};animation:ping 1.2s cubic-bezier(0,0,0.2,1) infinite;"></div>`
          : '';

      const iconHtml = `
        <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer;">
          <div style="position:relative;width:${isSelected ? 46 : 40}px;height:${isSelected ? 46 : 40}px;border-radius:9999px;background:#FFFFFF;border:3.5px solid ${fill};box-shadow:0 8px 18px rgba(15,23,42,0.25);display:flex;align-items:center;justify-content:center;font-family:Nunito,sans-serif;font-weight:800;font-size:15px;color:#0F172A;overflow:hidden;">
            ${pulseHtml}
            ${
              kid.photoUrl
                ? `<img src="${kid.photoUrl}" alt="${kid.name}" style="width:100%;height:100%;object-fit:cover;border-radius:9999px;" />`
                : `<span>${kid.name.slice(0, 1)}</span>`
            }
          </div>
          <div style="margin-top:3px;padding:2px 8px;border-radius:9999px;background:${fill};color:#FFFFFF;font-family:Nunito,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.16);">
            ${kid.name}
          </div>
        </div>
      `;

      const marker = L.marker([kid.lat, kid.lng], {
        icon: L.divIcon({
          className: 'ks-custom-pin',
          html: iconHtml,
          iconSize: [0, 0],
        }),
      });
      marker.on('click', () => onSelectKid(kid.id));
      marker.addTo(group);
    });
  }, [kids, zones, activeKid, showRoute, onSelectKid]);

  const handleCenterOnKid = () => {
    if (!mapInstanceRef.current || !activeKid) return;
    mapInstanceRef.current.flyTo([activeKid.lat, activeKid.lng], 15, { duration: 0.6 });
  };

  useEffect(() => {
    if (mapInstanceRef.current && activeKid) {
      mapInstanceRef.current.panTo([activeKid.lat, activeKid.lng], { animate: true });
    }
  }, [activeKid?.id]);

  const handleShareClick = async () => {
    if (!activeKid) return;
    setSharing(true);
    try {
      const link = await onShareLiveLocation(activeKid.id);
      if (link) setShareLink(link);
    } finally {
      setSharing(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink.url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(true);
    }
  };

  const handleSelectColor = async (hex: string) => {
    if (!activeKid || userRole === 'guardian') return;
    setSavingColor(true);
    try {
      await onUpdateKidColor(activeKid.id, hex);
    } finally {
      setSavingColor(false);
    }
  };

  if (kids.length === 0) {
    return (
      <div className="ks-card p-10 text-center">
        <MapPin className="mx-auto h-10 w-10 text-[#2563EB]" />
        <h3 className="mt-3 font-display text-xl font-bold text-[#0F172A]">
          No Kids Paired Yet
        </h3>
        <p className="mt-1 text-sm text-[#475569]">
          Pair a Kinder Shield chip (KS-XXXXXX) to begin live tracking.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Kid Selector & Map Toolbar */}
      <div className="ks-card p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {kids.map((kid) => {
            const { fill } = getPinColor(kid);
            const selected = activeKid?.id === kid.id;
            return (
              <button
                key={kid.id}
                type="button"
                onClick={() => onSelectKid(kid.id)}
                className={`min-h-[44px] flex items-center gap-2.5 rounded-full px-4 py-1.5 text-sm font-bold transition cursor-pointer ${
                  selected
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'border border-[#DBEAFE] bg-[#F4F8FF] text-[#0F172A] hover:bg-[#EFF6FF]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0 border border-white"
                  style={{ backgroundColor: fill }}
                />
                <span>{kid.name}</span>
                <span className="text-xs opacity-80 font-normal">· {kid.statusLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCenterOnKid}
            className="min-h-[44px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            Center on Kid
          </button>
          <button
            type="button"
            onClick={() => setShowRoute((v) => !v)}
            className={`min-h-[44px] rounded-full px-4 text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showRoute
                ? 'bg-[#0EA5E9] text-white'
                : 'border border-[#DBEAFE] bg-white text-[#475569]'
            }`}
          >
            <Route className="h-4 w-4" />
            {showRoute ? 'Route On' : 'Show Route'}
          </button>
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === 'street' ? 'satellite' : 'street'))}
            className="min-h-[44px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Layers className="h-4 w-4 text-[#2563EB]" />
            {mapStyle === 'street' ? 'Satellite' : 'Street Map'}
          </button>
          <button
            type="button"
            disabled={sharing}
            onClick={handleShareClick}
            className="min-h-[44px] rounded-full bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B] transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            Share Live Location
          </button>
        </div>
      </div>

      {/* Child Live Location Pin & Route Colour Picker Bar */}
      {activeKid && (
        <div className="ks-card px-4 py-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between bg-white">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <Palette className="h-4 w-4 text-[#2563EB] shrink-0" />
            <span>
              {activeKid.name}&apos;s Live Location Colour
              {activeKid.status === 'sos' ? ' (SOS Red active until resolved)' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {KID_PIN_COLORS.map((c) => {
              const isSelected = activeKid.pinColor?.toUpperCase() === c.hex.toUpperCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  aria-label={`Select ${c.name} colour for ${activeKid.name}`}
                  disabled={savingColor || userRole === 'guardian'}
                  onClick={() => handleSelectColor(c.hex)}
                  className={`h-8 w-8 rounded-full border-2 flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'border-[#0F172A] scale-110 ring-2 ring-[#2563EB]/30'
                      : 'border-white shadow-sm hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                >
                  {isSelected && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                </button>
              );
            })}

            {userRole !== 'guardian' && (
              <>
                <label
                  title="Pick any custom colour"
                  className="min-h-[34px] rounded-full border border-[#DBEAFE] bg-[#F4F8FF] px-2.5 flex items-center gap-1.5 text-[11px] font-bold text-[#0F172A] cursor-pointer hover:bg-[#EFF6FF]"
                >
                  <input
                    type="color"
                    aria-label={`Custom colour picker for ${activeKid.name}`}
                    value={activeKid.pinColor || '#2563EB'}
                    onChange={(e) => handleSelectColor(e.target.value.toUpperCase())}
                    disabled={savingColor}
                    className="h-5 w-5 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                  />
                  <span>Custom</span>
                </label>

                {activeKid.pinColor && (
                  <button
                    type="button"
                    disabled={savingColor}
                    onClick={() => handleSelectColor('')}
                    className="min-h-[34px] rounded-full border border-[#DBEAFE] bg-white px-3 text-[11px] font-bold text-[#475569] hover:bg-[#F4F8FF] cursor-pointer"
                  >
                    Auto Status
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Share Live Location 30-min Banner */}
      {shareLink && (
        <div className="ks-card border-[#2563EB] bg-[#EFF6FF] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              30-Minute Live Share Link Created for {shareLink.kidName}
            </p>
            <p className="mt-0.5 font-mono-num text-xs text-[#475569] break-all">
              {shareLink.url}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="min-h-[42px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedLink ? 'Copied!' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => setShareLink(null)}
              className="min-h-[42px] rounded-full border border-[#DBEAFE] bg-white px-3 text-xs font-bold text-[#475569] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Map + List-Based Telemetry Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 ks-card overflow-hidden relative min-h-[430px] sm:min-h-[520px]">
          <div ref={mapContainerRef} className="h-[430px] sm:h-[520px] w-full z-0" />

          {(!isOnline || tileError) && (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] flex items-center justify-between rounded-xl border border-[#2563EB]/40 bg-white/95 px-3.5 py-2 text-xs font-bold text-[#0F172A] shadow-sm">
              <span className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-[#2563EB]" />
                Offline Cached Mode — Showing last known coordinates &amp; safe zones
              </span>
              <span className="font-mono-num text-[#475569]">Abbottabad Grid</span>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-xl border border-[#DBEAFE] bg-white/95 px-3 py-2 text-xs font-bold text-[#0F172A] shadow-sm flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Safe
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]" /> Moving / Outside
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" /> SOS
            </span>
          </div>
        </div>

        {/* Focused Kid List-Based Telemetry + Route Timeline */}
        {activeKid && (
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="ks-card overflow-hidden">
              <div className="p-5 border-b border-[#DBEAFE] flex items-center justify-between gap-3 bg-[#F4F8FF]">
                <div className="flex items-center gap-3 min-w-0">
                  {activeKid.photoUrl ? (
                    <img
                      src={activeKid.photoUrl}
                      alt={activeKid.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-2xl border border-[#DBEAFE] object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] font-display text-lg font-bold text-[#2563EB]">
                      {activeKid.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-[#0F172A] truncate">
                      {activeKid.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#475569] truncate">
                      {activeKid.deviceType.replace('_', ' ').toUpperCase()} ·{' '}
                      <span className="font-mono-num">{activeKid.chipId}</span>
                    </p>
                  </div>
                </div>

                {activeKid.status === 'sos' ? (
                  <button
                    type="button"
                    onClick={() => onOpenSOS(activeKid.id)}
                    className="min-h-[38px] rounded-full bg-[#EF4444] px-3.5 text-xs font-bold text-white animate-sos-ring cursor-pointer"
                  >
                    Open SOS
                  </button>
                ) : (
                  <span className="text-xs font-bold text-[#22C55E] whitespace-nowrap">
                    {activeKid.statusLabel}
                  </span>
                )}
              </div>

              {/* Telemetry List */}
              <ul className="divide-y divide-[#DBEAFE] bg-white text-xs">
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Current Location</span>
                  <span className="font-bold text-[#0F172A] text-right">
                    {activeKid.currentPlace}
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Coordinates</span>
                  <span className="font-mono-num text-[#0F172A]">
                    {activeKid.lat.toFixed(4)}, {activeKid.lng.toFixed(4)}
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Last Sync</span>
                  <span className="font-mono-num font-semibold text-[#2563EB]">
                    {formatTimeAgo(activeKid.lastSyncAt)}
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Speed &amp; ETA</span>
                  <span className="font-mono-num font-bold text-[#0F172A]">
                    {activeKid.speedKmh.toFixed(1)} km/h · {activeKid.etaLabel}
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">GPS Accuracy</span>
                  <span className="font-mono-num font-bold text-[#0F172A]">
                    ±{activeKid.gpsAccuracyM} m
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Battery &amp; Signal</span>
                  <span className="font-mono-num font-bold text-[#0F172A]">
                    {activeKid.batteryPct}% · {activeKid.signalBars}/4
                  </span>
                </li>
                <li className="flex items-center justify-between px-5 py-3">
                  <span className="text-[#475569]">Pin Colour</span>
                  <span className="flex items-center gap-2 font-bold text-[#0F172A]">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-[#DBEAFE]"
                      style={{ backgroundColor: getPinColor(activeKid).fill }}
                    />
                    <span>
                      {activeKid.pinColor
                        ? KID_PIN_COLORS.find(
                            (c) => c.hex.toUpperCase() === activeKid.pinColor?.toUpperCase()
                          )?.name || activeKid.pinColor
                        : 'Auto (Status)'}
                    </span>
                  </span>
                </li>
              </ul>

              <div className="p-4 border-t border-[#DBEAFE] flex gap-2 bg-[#F4F8FF]">
                <button
                  type="button"
                  onClick={() => onCallKid(activeKid)}
                  className="flex-1 min-h-[44px] rounded-full bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8] transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Phone className="h-4 w-4" />
                  Call {activeKid.name}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSOS(activeKid.id)}
                  className="min-h-[44px] rounded-full border border-[#EF4444]/40 bg-white px-4 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/10 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="h-4 w-4" />
                  SOS Test
                </button>
              </div>
            </div>

            {/* Today's Route Timeline List */}
            <div className="ks-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#DBEAFE] bg-[#F4F8FF] px-5 py-3.5">
                <h4 className="font-display text-base font-bold text-[#0F172A]">
                  Today&apos;s Route Timeline
                </h4>
                <span className="font-mono-num text-xs font-semibold text-[#475569]">
                  {activeKid.distanceKmToday} km · {activeKid.stepsToday.toLocaleString()} steps
                </span>
              </div>
              <ul className="divide-y divide-[#DBEAFE] bg-white">
                {activeKid.timeline.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 px-5 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                      <p className="text-xs text-[#475569]">{item.placeName}</p>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#2563EB] whitespace-nowrap">
                      {item.timeLabel}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
