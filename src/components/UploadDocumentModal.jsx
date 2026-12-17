import { useEffect, useRef, useState } from 'react';
import { Camera, FileUp, X } from 'lucide-react';
import { DOCUMENT_CATEGORIES, FIELD_LIMITS } from '../constants/aavanam';
import {
  formatFileSize,
  inferCategoryFromFilename,
  validateSafeDocumentFile,
} from '../services/vaultStorage';
import { uploadVaultDocument } from '../services/vaultApi';

export function UploadDocumentModal({
  isOpen,
  ownerId,
  members,
  defaultMemberId,
  onClose,
  onUploaded,
}) {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Aadhaar Card');
  const [memberId, setMemberId] = useState(defaultMemberId || members[0]?.id || '');
  const [documentNumber, setDocumentNumber] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMemberId(defaultMemberId || members[0]?.id || '');
    setSelectedFile(null);
    setName('');
    setCategory('Aadhaar Card');
    setDocumentNumber('');
    setDescription('');
    setError('');
  }, [isOpen, defaultMemberId, members]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const activeMemberId = memberId || defaultMemberId || members[0]?.id || '';

  const handleFilePick = async (file) => {
    setError('');
    if (!file) return;

    if (file.size > FIELD_LIMITS.MAX_FILE_BYTES) {
      setError('File is too large. Maximum size is 15 MB.');
      return;
    }

    const check = await validateSafeDocumentFile(file);
    if (!check.valid) {
      setError(check.reason || 'Please choose a genuine PDF, JPG, or PNG file.');
      return;
    }

    setSelectedFile(file);
    if (!name.trim()) {
      const cleaned = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setName((cleaned.charAt(0).toUpperCase() + cleaned.slice(1)).slice(0, FIELD_LIMITS.DOC_NAME_MAX));
    }
    setCategory(inferCategoryFromFilename(file.name));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedFile) {
      setError('Please select a file (PDF, JPG, or PNG) first.');
      return;
    }

    const check = await validateSafeDocumentFile(selectedFile);
    if (!check.valid || !check.fileType) {
      setError(check.reason || 'Only genuine PDF, JPG, and PNG files are supported.');
      return;
    }
    const fileType = check.fileType;

    if (!name.trim()) {
      setError('Please enter a document name.');
      return;
    }

    if (!activeMemberId) {
      setError('Please add a family member first before adding a document.');
      return;
    }

    setSubmitting(true);
    try {
      const savedDoc = await uploadVaultDocument(
        ownerId,
        {
          memberId: activeMemberId,
          name: name.trim(),
          category,
          description: description.trim() || `${category} saved in family vault.`,
          fileType,
          documentNumber: documentNumber.trim() || undefined,
        },
        selectedFile,
      );

      onUploaded(savedDoc);
      setSelectedFile(null);
      setName('');
      setDocumentNumber('');
      setDescription('');
      onClose();
    } catch (err) {
      console.error('Upload error:', err);
      setError(err instanceof Error ? err.message : 'Could not save this document.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/70 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#EFF6FF] border-b border-slate-100">
          <div>
            <h2 id="upload-modal-title" className="text-xl font-display font-bold text-slate-800">
              Add Document
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">Choose a PDF, JPG, or PNG file</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add document window"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
              className="w-full rounded-2xl border-2 border-dashed border-[#93C5FD] bg-[#F5F8FD] hover:bg-[#EFF6FF] hover:border-[#2563EB] transition-colors px-5 py-5 text-center cursor-pointer"
            >
              <FileUp className="w-8 h-8 text-[#2563EB] mx-auto mb-2" />
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-base font-bold text-slate-800 truncate px-2">
                    {selectedFile.name}
                  </p>
                  <p className="text-sm text-slate-500 tabular-nums">
                    {formatFileSize(selectedFile.size)} · Tap to change file
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-base font-bold text-slate-800">
                    Choose PDF, Photo, or File
                  </p>
                  <p className="text-sm text-slate-500">PDF, JPG, or PNG (up to 15 MB)</p>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="w-full min-h-[48px] rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Camera className="w-5 h-5" />
              Take Photo with Phone Camera
            </button>
          </div>

          <div>
            <label htmlFor="doc-member" className="block text-sm font-bold text-slate-800 mb-1.5">
              Which family member is this for?
            </label>
            {members.length === 0 ? (
              <p className="text-sm text-red-600">
                Please add a family member first from the Family tab.
              </p>
            ) : (
              <select
                id="doc-member"
                value={activeMemberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-800 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="doc-category" className="block text-sm font-bold text-slate-800 mb-1.5">
              Document Type
            </label>
            <select
              id="doc-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-800 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            >
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="doc-name" className="block text-sm font-bold text-slate-800 mb-1.5">
              Document Name
            </label>
            <input
              id="doc-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.DOC_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Father Aadhaar Card"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 px-4 py-2.5 text-base text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="doc-ref" className="block text-sm font-bold text-slate-800 mb-1.5">
              Document Number (Optional)
            </label>
            <input
              id="doc-ref"
              type="text"
              maxLength={FIELD_LIMITS.DOC_NUMBER_MAX}
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              placeholder="e.g., XXXX-XXXX-4829"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 px-4 py-2.5 text-base font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="doc-desc" className="block text-sm font-bold text-slate-800 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              id="doc-desc"
              rows={2}
              maxLength={FIELD_LIMITS.DOC_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Any short note to help find this document later"
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-base text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 focus:border-[#2563EB]"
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
              disabled={submitting || members.length === 0}
              className="min-h-[48px] px-6 py-2.5 rounded-xl text-base font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : 'Save Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
