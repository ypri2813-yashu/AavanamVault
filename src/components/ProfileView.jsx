import { useState } from 'react';
import { Check, LogOut, Pencil, ShieldCheck } from 'lucide-react';
import { formatDateShort } from '../services/vaultStorage';
import { isSpringBootConfigured } from '../services/vaultApi';
import { AavanamLogo } from './AavanamLogo';
import { PWAInstallButton } from './PWAInstallButton';

export function ProfileView({
  profile,
  members,
  documents,
  onUpdateFamilyName,
  onLogout,
}) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.familyName);
  const [saving, setSaving] = useState(false);

  const springActive = isSpringBootConfigured();

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    setSaving(true);
    try {
      await onUpdateFamilyName(draftName.trim());
      setEditingName(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-display font-extrabold text-slate-800">Account &amp; Settings</h1>
        <p className="text-base text-slate-500 mt-0.5">
          Manage your family vault name or sign out safely.
        </p>
      </div>

      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] flex items-center justify-center shrink-0">
              <AavanamLogo size={36} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-display font-bold text-slate-800 truncate">
                {profile.familyName}
              </h2>
              <p className="text-base text-slate-500 truncate">{profile.email}</p>
            </div>
          </div>

          {!editingName && (
            <button
              type="button"
              onClick={() => {
                setDraftName(profile.familyName);
                setEditingName(true);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Pencil className="w-4 h-4" />
              Rename
            </button>
          )}
        </div>

        {editingName && (
          <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              maxLength={80}
              required
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-base text-slate-800 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingName(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div>
            <p className="text-sm font-semibold text-slate-500">Documents</p>
            <p className="text-2xl font-display font-extrabold text-slate-800 tabular-nums mt-0.5">
              {documents.length}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500">Family Members</p>
            <p className="text-2xl font-display font-extrabold text-slate-800 tabular-nums mt-0.5">
              {members.length}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500">Created</p>
            <p className="text-base font-bold text-slate-800 tabular-nums mt-1.5">
              {formatDateShort(profile.createdAt)}
            </p>
          </div>
        </div>
      </section>

      <PWAInstallButton variant="card" />

      <section className="bg-[#EFF6FF] rounded-3xl border border-[#BFDBFE] p-5 flex items-start gap-3.5">
        <ShieldCheck className="w-6 h-6 text-[#2563EB] shrink-0 mt-0.5" />
        <div>
          <p className="text-base font-bold text-slate-800">
            {springActive ? 'Connected to Spring Boot API' : 'Secured by Firebase'}
          </p>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Your family list and document catalog are protected by Firebase Authentication and
            verified access rules so only your account can view or update them.
          </p>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-sm text-slate-600">
          Signed in as <span className="font-bold text-slate-800">{profile.email}</span>
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-5 h-5" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
