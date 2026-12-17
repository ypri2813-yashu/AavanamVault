import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { AavanamLogo } from './AavanamLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';

export function AuthView({ initialError = '' }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = err?.code || '';
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setError('Sign-in window was closed. Please tap Continue with Google again.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('This domain needs to be authorized in Firebase Authentication settings.');
      } else {
        setError(msg);
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#E8F0FE] via-[#F3F7FF] to-[#FFFFFF] flex items-center justify-center px-4 py-10 pt-safe pb-safe-lg">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/70 shadow-[0_12px_40px_rgba(37,99,235,0.10)] p-8 sm:p-10 text-center space-y-7">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EFF6FF] flex items-center justify-center">
            <AavanamLogo size={42} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-3xl font-display font-extrabold text-slate-800 tracking-tight">
              Aavanam
            </h1>
            <p className="text-base text-slate-500">
              All your family&apos;s important documents in one safe place.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-medium text-red-700 text-left"
          >
            {error}
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={loading}
            className="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-base font-semibold shadow-sm inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0">
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            </span>
            <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <PWAInstallButton variant="card" />

          <p className="text-sm text-slate-500 inline-flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            <span>Works on Android, iPhone &amp; Desktop · Secured by Firebase</span>
          </p>
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
}
