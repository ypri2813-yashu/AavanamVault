import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FAMILY_RELATIONS, FIELD_LIMITS } from '../constants/aavanam';
import { createFamilyMember } from '../services/vaultApi';

export function AddMemberModal({ isOpen, ownerId, onClose, onAdded }) {
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Father');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setRelation('Father');
    setDateOfBirth('');
    setPhone('');
    setError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter the family member’s full name.');
      return;
    }

    setSaving(true);
    try {
      const created = await createFamilyMember(ownerId, {
        name: name.trim(),
        relation,
        dateOfBirth: dateOfBirth || undefined,
        phone: phone.trim() || undefined,
      });
      onAdded(created);
      setName('');
      setDateOfBirth('');
      setPhone('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add family member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-member-title"
    >
      <div className="bg-white w-full sm:max-w-md max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/70 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#EFF6FF] border-b border-slate-100">
          <div>
            <h2 id="add-member-title" className="text-xl font-display font-bold text-slate-800">
              Add Family Member
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Enter their name and relationship
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add member window"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="member-name" className="block text-sm font-bold text-slate-800 mb-1.5">
              Full Name
            </label>
            <input
              id="member-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.MEMBER_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ganesh Kumar"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 px-4 py-2.5 text-base text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label
              htmlFor="member-relation"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              Relationship
            </label>
            <select
              id="member-relation"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-800 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            >
              {FAMILY_RELATIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="member-dob" className="block text-sm font-bold text-slate-800 mb-1.5">
              Date of Birth (Optional)
            </label>
            <input
              id="member-dob"
              type="date"
              maxLength={FIELD_LIMITS.MEMBER_DOB_MAX}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-800 appearance-none focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="member-phone" className="block text-sm font-bold text-slate-800 mb-1.5">
              Phone Number (Optional)
            </label>
            <input
              id="member-phone"
              type="tel"
              maxLength={FIELD_LIMITS.MEMBER_PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98400 00000"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 px-4 py-2.5 text-base font-mono tabular-nums text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
          </div>

          <div className="pt-2 pb-safe-lg flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 py-2.5 rounded-xl text-base font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-6 py-2.5 rounded-xl text-base font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving...' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
