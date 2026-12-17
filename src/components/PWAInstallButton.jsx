import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ variant = 'compact' }) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'card') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-base font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <Download className="w-5 h-5" />
          <span>Install Aavanam App on Phone</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || isAndroid || variant === 'card') {
    const label = isIOS
      ? 'Install on iPhone / iPad'
      : isAndroid
      ? 'Install on Android'
      : 'Add to Phone Home Screen';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'card'
              ? 'w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-base font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer'
              : 'min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer'
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{variant === 'card' ? label : 'Install'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/70 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 bg-[#EFF6FF] border-b border-slate-100">
                <h2 id="pwa-guide-title" className="text-lg font-display font-bold text-slate-800">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install Aavanam on Mobile'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 pb-safe-lg space-y-4 text-base text-slate-700">
                {isIOS ? (
                  <ol className="space-y-3 text-left">
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Open this page in <strong>Safari</strong>, then tap the{' '}
                        <Share className="w-4 h-4 inline text-[#2563EB] mx-0.5" />{' '}
                        <strong>Share</strong> button at the bottom of your screen.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Scroll down and tap{' '}
                        <PlusSquare className="w-4 h-4 inline text-[#2563EB] mx-0.5" />{' '}
                        <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        Tap <strong>Add</strong> in the top corner to use Aavanam like a phone app.
                      </span>
                    </li>
                  </ol>
                ) : (
                  <ol className="space-y-3 text-left">
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        Open this page in <strong>Google Chrome</strong> on your Android phone (or{' '}
                        <strong>Safari</strong> on iPhone).
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        Tap the browser menu (<strong>⋮</strong> on Android or{' '}
                        <strong>Share</strong> on iPhone) and choose{' '}
                        <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </span>
                    </li>
                  </ol>
                )}

                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold transition-colors"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
