import { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FilePlus,
  FileText,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { downloadDocumentFile, formatDateShort } from '../services/vaultStorage';
import { smartDocumentSearch } from '../services/aiAssistant';
import { MemberAvatar } from './MemberAvatar';

const QUICK_SEARCHES = ['Aadhaar', 'PAN Card', 'Ration Card', 'Passport'];

export function HomeDashboard({
  profile,
  members,
  documents,
  seedingSample,
  onLoadSampleData,
  onOpenUpload,
  onAddMember,
  onOpenDocumentsTab,
  onOpenFamilyTab,
  onOpenDocument,
}) {
  const [searchText, setSearchText] = useState('');

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const searchResults = useMemo(() => {
    if (!searchText.trim()) return [];
    return smartDocumentSearch(searchText, documents, members);
  }, [searchText, documents, members]);

  const recentDocs = useMemo(
    () =>
      [...documents]
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
        .slice(0, 4),
    [documents],
  );

  const handleQuickDownload = async (doc) => {
    const member = memberById.get(doc.memberId);
    await downloadDocumentFile(doc, member);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-[#E8F0FE] via-[#F1F6FF] to-[#FFFFFF] border border-[#BFDBFE] p-6 sm:p-8 shadow-[0_4px_24px_rgba(37,99,235,0.08)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-800 tracking-tight">
              {profile.familyName}
            </h1>
            <p className="text-base text-slate-600">
              Search, view, or add your family&apos;s documents easily.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenUpload}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold shadow-xs inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <FilePlus className="w-5 h-5" />
              Add Document
            </button>
            <button
              type="button"
              onClick={onAddMember}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-white hover:bg-[#EFF6FF] border border-slate-200 text-slate-700 text-base font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-5 h-5 text-[#2563EB]" />
              Add Member
            </button>
          </div>
        </div>
      </section>

      <section
        aria-label="Search Documents"
        className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_16px_rgba(15,23,42,0.04)] p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-slate-800">
            Find a Family Document
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-0.5">
            Type a document name like <span className="font-semibold text-slate-700">aadhar</span>{' '}
            to view it for every family member.
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-5 h-5 text-[#2563EB] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search documents (for example: aadhar, pan, passport)..."
            aria-label="Search documents across all family members"
            className="w-full min-h-[54px] rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-12 pr-12 py-3 text-base text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-500 mr-1">Quick search:</span>
          {QUICK_SEARCHES.map((term) => {
            const isSelected = searchText.trim().toLowerCase() === term.toLowerCase();
            return (
              <button
                key={term}
                type="button"
                onClick={() => setSearchText(isSelected ? '' : term)}
                className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF]'
                }`}
              >
                {term}
              </button>
            );
          })}
        </div>

        {searchText.trim() && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-sm font-bold text-slate-700 tabular-nums">
              {searchResults.length === 0
                ? `No documents found matching "${searchText}".`
                : `Found ${searchResults.length} ${
                    searchResults.length === 1 ? 'document' : 'documents'
                  }:`}
            </p>

            {searchResults.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/70 overflow-hidden bg-[#FAFCFF]">
                {searchResults.map((doc) => {
                  const member = memberById.get(doc.memberId);
                  return (
                    <div
                      key={doc.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#EFF6FF] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <MemberAvatar member={member} sizeClass="w-12 h-12" textSizeClass="text-sm" />
                        <div className="min-w-0">
                          <p className="text-base font-bold text-slate-800 truncate">{doc.name}</p>
                          <p className="text-sm text-slate-600 truncate mt-0.5">
                            {member ? `${member.name} (${member.relation})` : 'Family Member'} ·{' '}
                            {doc.category}
                          </p>
                          {doc.documentNumber && (
                            <p className="text-xs font-mono text-[#1D4ED8] mt-0.5 tabular-nums">
                              No: {doc.documentNumber}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenDocument(doc)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickDownload(doc)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Download className="w-4 h-4 text-[#2563EB]" />
                          Download
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {members.length === 0 && documents.length === 0 && (
        <section className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_16px_rgba(15,23,42,0.04)] p-8 text-center space-y-4">
          <h2 className="text-xl font-display font-bold text-slate-800">
            Your vault is ready to set up
          </h2>
          <p className="text-base text-slate-500 max-w-lg mx-auto">
            Add your family members first, or load a sample family with Aadhaar cards to try
            searching right away.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onAddMember}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold inline-flex items-center gap-2"
            >
              <UserPlus className="w-5 h-5" />
              Add First Member
            </button>
            <button
              type="button"
              disabled={seedingSample}
              onClick={() => void onLoadSampleData()}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-base font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-5 h-5" />
              {seedingSample ? 'Adding Sample Family...' : 'Load Sample Family (3 Members)'}
            </button>
          </div>
        </section>
      )}

      <section aria-label="Vault Overview" className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <button
          type="button"
          onClick={() => onOpenDocumentsTab()}
          className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.10)] p-6 text-left transition-shadow flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold text-slate-500">Saved Documents</p>
            <p className="mt-1 text-3xl font-display font-extrabold text-slate-800 tabular-nums">
              {documents.length}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1D4ED8]">View all documents</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenFamilyTab}
          className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.10)] p-6 text-left transition-shadow flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold text-slate-500">Family Members</p>
            <p className="mt-1 text-3xl font-display font-extrabold text-slate-800 tabular-nums">
              {members.length}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1D4ED8]">Manage family members</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
        </button>
      </section>

      {recentDocs.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-lg font-display font-bold text-slate-800">Recent Documents</h2>
            <button
              type="button"
              onClick={() => onOpenDocumentsTab()}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold whitespace-nowrap"
            >
              See All ({documents.length})
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {recentDocs.map((doc) => {
              const member = memberById.get(doc.memberId);
              return (
                <div
                  key={doc.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <MemberAvatar member={member} sizeClass="w-11 h-11" textSizeClass="text-sm" />
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-800 truncate">{doc.name}</p>
                      <p className="text-sm text-slate-500 truncate mt-0.5 tabular-nums">
                        {member ? `${member.name} (${member.relation})` : 'Family Member'} · Added{' '}
                        {formatDateShort(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <Eye className="w-4 h-4" />
                    View
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
