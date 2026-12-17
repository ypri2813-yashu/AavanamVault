import { useState } from 'react';
import { FilePlus, FolderSearch, Trash2, UserPlus } from 'lucide-react';
import { MemberAvatar } from './MemberAvatar';

export function FamilyView({
  members,
  documents,
  onAddMember,
  onUploadForMember,
  onViewMemberDocuments,
  onRemoveMember,
}) {
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleConfirmDelete = async (memberId) => {
    setDeletingId(memberId);
    try {
      await onRemoveMember(memberId);
      setConfirmRemoveId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-slate-800">Family Members</h1>
          <p className="text-base text-slate-500 mt-0.5">
            Add family members, upload their documents, or remove a member anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddMember}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold shadow-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-5 h-5" />
          Add Family Member
        </button>
      </div>

      {members.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-10 text-center space-y-4">
          <p className="text-lg font-display font-bold text-slate-800">
            No family members added yet
          </p>
          <p className="text-base text-slate-500 max-w-md mx-auto">
            Add your first family member to begin storing their documents.
          </p>
          <button
            type="button"
            onClick={onAddMember}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold"
          >
            Add Family Member
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {members.map((member) => {
            const memberDocs = documents.filter((d) => d.memberId === member.id);
            const isConfirming = confirmRemoveId === member.id;
            const isDeleting = deletingId === member.id;

            return (
              <article
                key={member.id}
                className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <MemberAvatar member={member} sizeClass="w-14 h-14" textSizeClass="text-lg" />
                  <div className="min-w-0">
                    <h2 className="text-lg font-display font-bold text-slate-800 truncate">
                      {member.name}
                    </h2>
                    <p className="text-sm font-semibold text-[#1D4ED8] mt-0.5">
                      {member.relation}
                    </p>
                    <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
                      {memberDocs.length} {memberDocs.length === 1 ? 'document' : 'documents'} saved
                    </p>
                  </div>
                </div>

                {isConfirming ? (
                  <div className="rounded-2xl bg-red-50 border border-red-100 p-4 space-y-3">
                    <p className="text-sm font-bold text-red-800">
                      Delete {member.name}
                      {memberDocs.length > 0
                        ? ` and their ${memberDocs.length} ${
                            memberDocs.length === 1 ? 'document' : 'documents'
                          }`
                        : ''}
                      ?
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmRemoveId(null)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleConfirmDelete(member.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
                      >
                        {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onViewMemberDocuments(member.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <FolderSearch className="w-4 h-4" />
                      Documents
                    </button>
                    <button
                      type="button"
                      onClick={() => onUploadForMember(member.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <FilePlus className="w-4 h-4 text-[#2563EB]" />
                      Add File
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(member.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ml-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
