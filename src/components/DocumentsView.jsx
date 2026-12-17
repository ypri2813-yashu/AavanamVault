import { useMemo, useState } from 'react';
import { Download, Eye, FilePlus, Search, Trash2, X } from 'lucide-react';
import { DOCUMENT_CATEGORIES } from '../constants/aavanam';
import { downloadDocumentFile, formatDateShort } from '../services/vaultStorage';
import { smartDocumentSearch } from '../services/aiAssistant';
import { MemberAvatar } from './MemberAvatar';

export function DocumentsView({
  documents,
  members,
  initialMemberFilter,
  onClearInitialMemberFilter,
  onOpenUpload,
  onOpenDocument,
  onDeleteDocument,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedMemberId, setSelectedMemberId] = useState(initialMemberFilter || 'all');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  const effectiveMemberFilter = initialMemberFilter || selectedMemberId;
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const filteredDocuments = useMemo(() => {
    const base = [...documents]
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      .filter((doc) => {
        if (selectedCategory !== 'All' && doc.category !== selectedCategory) return false;
        if (effectiveMemberFilter !== 'all' && doc.memberId !== effectiveMemberFilter) return false;
        return true;
      });

    if (!searchQuery.trim()) return base;
    return smartDocumentSearch(searchQuery, base, members);
  }, [documents, members, searchQuery, selectedCategory, effectiveMemberFilter]);

  const handleMemberSelect = (value) => {
    onClearInitialMemberFilter();
    setSelectedMemberId(value);
  };

  const handleQuickDownload = async (doc) => {
    const member = memberById.get(doc.memberId);
    await downloadDocumentFile(doc, member);
  };

  const activeCategories = useMemo(() => {
    const present = new Set(documents.map((d) => d.category));
    return DOCUMENT_CATEGORIES.filter((cat) => present.has(cat));
  }, [documents]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-slate-800">All Documents</h1>
          <p className="text-base text-slate-500 mt-0.5 tabular-nums">
            Showing {filteredDocuments.length} of {documents.length} documents
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenUpload(effectiveMemberFilter !== 'all' ? effectiveMemberFilter : undefined)
          }
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold shadow-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus className="w-5 h-5" />
          Add Document
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-5 h-5 text-[#2563EB] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by document (like aadhar) or family member..."
              aria-label="Search family documents"
              className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-12 pr-10 py-2.5 text-base text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="w-full md:w-64">
            <select
              aria-label="Filter by family member"
              value={effectiveMemberFilter}
              onChange={(e) => handleMemberSelect(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-800 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            >
              <option value="all">All Family Members</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relation})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#EFF6FF] text-[#1E40AF] hover:bg-[#DBEAFE]'
            }`}
          >
            All Types
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#EFF6FF] text-[#1E40AF] hover:bg-[#DBEAFE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredDocuments.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-10 text-center space-y-4">
          <p className="text-lg font-display font-bold text-slate-800">
            No matching documents found
          </p>
          <p className="text-base text-slate-500 max-w-md mx-auto">
            Try clearing your search filters or add a new PDF, JPG, or PNG document.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {(searchQuery || selectedCategory !== 'All' || effectiveMemberFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  handleMemberSelect('all');
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-base font-semibold"
              >
                Show All Documents
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenUpload()}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold"
            >
              Add Document
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDocuments.map((doc) => {
            const member = memberById.get(doc.memberId);
            const isDeleting = pendingDeleteId === doc.id;

            return (
              <div
                key={doc.id}
                className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <MemberAvatar member={member} sizeClass="w-12 h-12" textSizeClass="text-sm" />
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-lg font-display font-bold text-slate-800 truncate">
                      {doc.name}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600">
                      For{' '}
                      <span className="font-semibold text-slate-800">
                        {member ? `${member.name} (${member.relation})` : 'Family Member'}
                      </span>{' '}
                      · {doc.category}
                    </p>
                    <p className="text-sm text-slate-500 tabular-nums">
                      {doc.fileType} · Added {formatDateShort(doc.uploadedAt)}
                      {doc.documentNumber ? ` · No: ${doc.documentNumber}` : ''}
                    </p>
                  </div>
                </div>

                {isDeleting ? (
                  <div className="flex flex-wrap items-center gap-2.5 bg-red-50 border border-red-100 rounded-2xl p-3 shrink-0">
                    <span className="text-sm font-bold text-red-800 mr-1">Delete this file?</span>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteDocument(doc);
                        setPendingDeleteId(null);
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold"
                    >
                      Yes, Delete
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickDownload(doc)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(doc.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
