import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { SafeZone } from '../types';

export function formatZoneAreaStats(radiusM: number): { sqMeters: number; hectares: string } {
  const sqMeters = Math.round(Math.PI * radiusM * radiusM);
  const hectares = (sqMeters / 10000).toFixed(2);
  return { sqMeters, hectares };
}

interface ZoneAreaMapProps {
  zones: SafeZone[];
  focusedZoneId?: string | null;
  draftZone?: {
    lat: number;
    lng: number;
    radiusM: number;
    name?: string;
  } | null;
  onSelectZone?: (zoneId: string) => void;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}

export const ZoneAreaMap: React.FC<ZoneAreaMapProps> = ({
  zones,
  focusedZoneId,
  draftZone,
  onSelectZone,
  onPickLocation,
  heightClass = 'h-[260px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initialLat = draftZone?.lat ?? zones[0]?.lat ?? 34.1715;
    const initialLng = draftZone?.lng ?? zones[0]?.lng ?? 73.2255;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onPickRef.current) {
        onPickRef.current(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      }
    });

    mapRef.current = map;
    layerRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    zones.forEach((zone) => {
      const isFocused = focusedZoneId === zone.id;
      const stroke = isFocused ? '#1D4ED8' : zone.presetType === 'school' ? '#0EA5E9' : '#2563EB';
      const area = formatZoneAreaStats(zone.radiusM);

      const circle = L.circle([zone.lat, zone.lng], {
        radius: zone.radiusM,
        color: stroke,
        weight: isFocused ? 3 : 2,
        fillColor: stroke,
        fillOpacity: isFocused ? 0.24 : 0.14,
      });

      circle.bindTooltip(
        `${zone.name}${zone.areaName ? ` (${zone.areaName})` : ''} · ${zone.radiusM}m (${area.hectares} ha)`
      );
      if (onSelectZone) {
        circle.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectZone(zone.id);
        });
      }
      circle.addTo(group);

      L.circleMarker([zone.lat, zone.lng], {
        radius: isFocused ? 6 : 4,
        color: '#FFFFFF',
        fillColor: stroke,
        fillOpacity: 1,
        weight: 2,
      }).addTo(group);
    });

    if (draftZone) {
      const area = formatZoneAreaStats(draftZone.radiusM);
      L.circle([draftZone.lat, draftZone.lng], {
        radius: draftZone.radiusM,
        color: '#0F172A',
        weight: 2.5,
        fillColor: '#0EA5E9',
        fillOpacity: 0.25,
        dashArray: '6, 5',
      })
        .bindTooltip(
          `${draftZone.name || 'New Zone Area'} · ${draftZone.radiusM}m (${area.hectares} ha)`
        )
        .addTo(group);

      L.circleMarker([draftZone.lat, draftZone.lng], {
        radius: 7,
        color: '#FFFFFF',
        fillColor: '#0F172A',
        fillOpacity: 1,
        weight: 2,
      }).addTo(group);
    }
  }, [zones, focusedZoneId, draftZone, onSelectZone]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (draftZone) {
      map.panTo([draftZone.lat, draftZone.lng], { animate: true });
      return;
    }
    const target = zones.find((z) => z.id === focusedZoneId) || zones[0];
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true });
    }
  }, [focusedZoneId, draftZone?.lat, draftZone?.lng, zones]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#DBEAFE] bg-[#F4F8FF]">
      <div
        ref={containerRef}
        className={`${heightClass} w-full z-0 ${onPickLocation ? 'cursor-crosshair' : ''}`}
      />
      {onPickLocation && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-[400] rounded-full border border-[#DBEAFE] bg-white/95 px-3 py-1 text-[11px] font-bold text-[#0F172A] shadow-xs">
          Click / tap anywhere on map to place Zone Area center
        </div>
      )}
    </div>
  );
};
