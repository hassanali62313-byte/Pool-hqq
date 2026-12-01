import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center gap-2 rounded-full bg-[#2563EB] font-bold text-white shadow-sm hover:bg-[#1D4ED8] transition whitespace-nowrap cursor-pointer ${
          compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[46px] px-5 text-sm'
        }`}
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[42px] rounded-full border border-[#DBEAFE] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] transition whitespace-nowrap cursor-pointer"
        >
          Install on iPhone
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
            <div className="ks-card w-full max-w-sm p-6 space-y-3">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Install Kinder Shield on iOS
              </h3>
              <p className="text-sm text-[#475569]">
                1. Tap the <strong>Share</strong> icon in Safari.
                <br />
                2. Tap <strong>Add to Home Screen</strong> for instant parent access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[44px] w-full rounded-full bg-[#2563EB] text-sm font-bold text-white cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
