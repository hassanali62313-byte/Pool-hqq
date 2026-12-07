import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { MonetagAds } from './MonetagAds';

interface BrandFooterProps {
  showVersion?: boolean;
  variant?: 'ice' | 'white';
  onOpenCoppaTerms?: () => void;
}

export const BrandFooter: React.FC<BrandFooterProps> = ({
  showVersion = true,
  variant = 'white',
  onOpenCoppaTerms,
}) => {
  const bgClass = variant === 'ice' ? 'bg-[#F4F8FF]' : 'bg-[#FFFFFF]';

  return (
    <footer
      className={`${bgClass} border-t border-[#DBEAFE] px-4 py-4 text-center`}
      aria-label="Kinder Shield Attribution Footer"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-2">
        <div className="w-full max-w-4xl px-2">
          <MonetagAds zoneId="zone_ks_98214" format="banner" className="w-full" />
        </div>
        <div className="flex items-center justify-center gap-1.5 text-sm">
          <ShieldCheck className="h-4 w-4 text-[#2563EB] shrink-0" aria-hidden="true" />
          {showVersion ? (
            <span>
              <span className="font-semibold text-[#0F172A]">Kinder Shield v1.0</span>
              <span className="mx-1.5 text-[#475569]">-</span>
              <span className="text-[#0F172A]">Powered by </span>
              <span className="font-bold text-[#2563EB]">TechFinderHQ</span>
            </span>
          ) : (
            <span>
              <span className="text-[#0F172A]">Powered by </span>
              <span className="font-bold text-[#2563EB]">TechFinderHQ</span>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#475569]">
          <span>Keeping little ones safe, always.</span>
          <span aria-hidden="true">·</span>
          {onOpenCoppaTerms ? (
            <button
              type="button"
              onClick={onOpenCoppaTerms}
              className="font-bold text-[#2563EB] hover:underline cursor-pointer"
            >
              COPPA Privacy &amp; Terms
            </button>
          ) : (
            <span className="font-semibold text-[#2563EB]">COPPA &amp; Child Privacy Compliant</span>
          )}
        </div>
      </div>
    </footer>
  );
};

