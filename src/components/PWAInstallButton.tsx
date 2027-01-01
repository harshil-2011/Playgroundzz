import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => {
          void install();
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#343B46] bg-[#181B20] text-[#F4F6F2] hover:bg-[#22262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 text-xs font-medium' : 'min-h-[44px] px-4 text-sm font-medium'
        }`}
      >
        <Download className="w-4 h-4 text-[#C3FF2A]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#343B46] bg-[#181B20] text-[#F4F6F2] hover:bg-[#22262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3 text-xs font-medium' : 'min-h-[44px] px-4 text-sm font-medium'
          }`}
        >
          <Download className="w-4 h-4 text-[#C3FF2A]" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#262B33] bg-[#181B20] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-semibold text-[#F4F6F2]">
                  Install PLAYGROUND
                </h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#8A93A2] hover:text-[#F4F6F2] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#C4CAD4]">
                1. Tap the <strong className="text-[#F4F6F2]">Share</strong> icon in Safari.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#F4F6F2]">Add to Home Screen</strong>.
                <br />
                3. Launch PLAYGROUND offline anytime with zero signal.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
