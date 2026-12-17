import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Share2, Trash2, X } from 'lucide-react';
import { isMobileDevice } from '../lib/firebase';
import {
  canUseNativeFileShare,
  downloadDocumentFile,
  formatDateShort,
  formatFileSize,
  resolveDocumentBlobAndName,
  shareDocumentFile,
} from '../services/vaultStorage';

export function DocumentViewerModal({ document: vaultDoc, member, onClose, onDelete }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setPreviewUrl(null);

    if (!vaultDoc) return;

    let activeUrl = null;
    let cancelled = false;

    async function loadPreview() {
      if (!vaultDoc) return;
      setLoadingPreview(true);
      try {
        const { blob } = await resolveDocumentBlobAndName(vaultDoc, member);
        if (!cancelled) {
          activeUrl = URL.createObjectURL(blob);
          setPreviewUrl(activeUrl);
        }
      } catch (err) {
        console.error('Failed to load document file:', err);
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }

    void loadPreview();

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [vaultDoc, member]);

  useEffect(() => {
    if (!vaultDoc) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [vaultDoc, deleting, onClose]);

  if (!vaultDoc) return null;

  const isLocalPdf =
    vaultDoc.fileType === 'PDF' && Boolean(vaultDoc.blobKey || vaultDoc.springFileUrl);
  const nativeShareAvailable = canUseNativeFileShare();
  const isMobile = isMobileDevice();

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(vaultDoc);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-doc-title"
    >
      <div className="bg-white w-full sm:max-w-3xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/70 flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 bg-[#EFF6FF] border-b border-slate-100">
          <div className="min-w-0">
            <h2
              id="viewer-doc-title"
              className="text-xl font-display font-bold text-slate-800 truncate"
            >
              {vaultDoc.name}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              For{' '}
              <span className="font-semibold">
                {member ? `${member.name} (${member.relation})` : 'Family Member'}
              </span>{' '}
              · {vaultDoc.category}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document"
            className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#F5F8FD] p-4 sm:p-6 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/70 overflow-hidden flex flex-col items-center justify-center min-h-[240px]">
            {loadingPreview ? (
              <div className="py-16 text-base text-slate-500">Loading preview...</div>
            ) : previewUrl && isLocalPdf ? (
              <div className="w-full flex flex-col">
                <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-600">
                    PDF Document
                  </span>
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Full PDF
                  </a>
                </div>
                {isMobile ? (
                  <div className="py-10 px-6 text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
                      <FileText className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-base font-bold text-slate-800 break-all">
                        {vaultDoc.fileName}
                      </p>
                      <p className="text-sm text-slate-500">
                        Tap Open PDF below to view all pages in your phone&apos;s PDF reader.
                      </p>
                    </div>
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-base font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-5 h-5" />
                      Open PDF
                    </a>
                  </div>
                ) : (
                  <iframe
                    src={previewUrl}
                    title={vaultDoc.name}
                    className="w-full h-[340px] sm:h-[420px] border-0"
                  />
                )}
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={vaultDoc.name}
                className="max-h-[420px] w-auto object-contain mx-auto p-2"
              />
            ) : (
              <div className="py-14 px-6 text-center space-y-2">
                <FileText className="w-12 h-12 text-[#2563EB] mx-auto" />
                <p className="text-base font-semibold text-slate-800">{vaultDoc.fileName}</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/70 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm sm:text-base">
            <div>
              <p className="text-xs font-semibold text-slate-500">Document Number</p>
              <p className="font-mono font-semibold text-slate-800 tabular-nums mt-1">
                {vaultDoc.documentNumber || 'Not added'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Added On</p>
              <p className="font-semibold text-slate-800 tabular-nums mt-1">
                {formatDateShort(vaultDoc.uploadedAt)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">File Type &amp; Size</p>
              <p className="font-semibold text-slate-800 tabular-nums mt-1">
                {vaultDoc.fileType} · {formatFileSize(vaultDoc.fileSizeBytes)}
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 pt-4 pb-safe-lg border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
          {confirmDelete ? (
            <div className="flex flex-wrap items-center gap-3 w-full justify-between">
              <span className="text-base font-semibold text-red-700">
                Delete this document permanently?
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl text-base font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl text-base font-semibold text-white bg-red-600 hover:bg-red-700"
                >
                  {deleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-semibold text-red-600 bg-red-50 hover:bg-red-100 inline-flex items-center gap-2"
              >
                <Trash2 className="w-5 h-5" />
                Delete
              </button>
              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                {nativeShareAvailable && (
                  <button
                    type="button"
                    onClick={() => void shareDocumentFile(vaultDoc, member)}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-semibold text-[#1E40AF] bg-[#EFF6FF] hover:bg-[#DBEAFE] inline-flex items-center gap-2"
                  >
                    <Share2 className="w-5 h-5" />
                    Share
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void downloadDocumentFile(vaultDoc, member)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] inline-flex items-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Download
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
