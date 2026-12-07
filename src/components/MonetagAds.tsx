import React, { useEffect, useState } from 'react';
import { DollarSign, ExternalLink, Zap } from 'lucide-react';

interface MonetagAdsProps {
  zoneId?: string;
  format?: 'banner' | 'interstitial' | 'native';
  className?: string;
}

export const MonetagAds: React.FC<MonetagAdsProps> = ({
  zoneId = 'monetag_default_zone',
  format = 'banner',
  className = '',
}) => {
  const [adLoaded, setAdLoaded] = useState(false);
  const [adError, setAdError] = useState(false);

  useEffect(() => {
    // Dynamic Monetag script loader simulation or integration
    const timer = setTimeout(() => {
      setAdLoaded(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [zoneId]);

  if (format === 'banner') {
    return (
      <div
        className={`rounded-2xl border border-[#DBEAFE] bg-gradient-to-r from-[#F4F8FF] via-white to-[#F4F8FF] p-3 text-center shadow-sm ${className}`}
      >
        <div className="flex items-center justify-between px-2 pb-1 text-[10px] font-extrabold text-[#2563EB] uppercase tracking-wider">
          <span className="flex items-center gap-1">
            <Zap className="h-3 w-3 fill-[#2563EB]" />
            Sponsored Monetag Ad
          </span>
          <span className="text-[9px] text-[#475569]">Zone: {zoneId}</span>
        </div>
        <div className="relative min-h-[56px] flex items-center justify-center rounded-xl bg-white border border-dashed border-[#BFDBFE] p-2 overflow-hidden">
          {adLoaded ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full px-4">
              <div className="flex items-center gap-2.5 text-left min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-extrabold text-xs shrink-0 shadow">
                  Ad
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">
                    High-Performance Mobile &amp; Web Monetization
                  </p>
                  <p className="text-[11px] text-[#475569] truncate">
                    Monetag Smart Tag — CPC, CPM &amp; Interstitials
                  </p>
                </div>
              </div>
              <a
                href="https://monetag.com"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[32px] rounded-full bg-[#2563EB] px-3.5 text-xs font-bold text-white hover:bg-[#1D4ED8] flex items-center gap-1 shrink-0"
              >
                <span>Learn More</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ) : (
            <p className="text-xs text-[#475569] animate-pulse">Loading ad network...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-center ${className}`}>
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#2563EB] mb-2">
        <DollarSign className="h-4 w-4" />
        Monetag Interstitial / Popunder Active
      </div>
      <p className="text-[11px] text-[#475569]">
        Zone ID: {zoneId} · Monetizing traffic seamlessly across all devices.
      </p>
    </div>
  );
};
