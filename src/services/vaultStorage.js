import { auth } from '../lib/firebase';

const IDB_NAME = 'aavanam_vault_files_v3';
const IDB_STORE = 'document_files';
const IDB_VERSION = 1;

function openBlobDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFileBlob(key, blob) {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getFileBlob(key) {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteFileBlob(key) {
  const db = await openBlobDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDateShort(isoDate) {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildSampleDocumentSvg(doc, member) {
  const safe = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="560" viewBox="0 0 840 560">
  <defs>
    <linearGradient id="headerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#DBEAFE"/>
      <stop offset="100%" stop-color="#93C5FD"/>
    </linearGradient>
  </defs>
  <rect width="840" height="560" rx="20" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <rect x="0" y="0" width="840" height="96" rx="20" fill="url(#headerGrad)"/>
  <rect x="0" y="76" width="840" height="20" fill="url(#headerGrad)"/>
  <text x="40" y="42" fill="#1E40AF" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="1.2">AAVANAM FAMILY DOCUMENT</text>
  <text x="40" y="74" fill="#1E293B" font-family="sans-serif" font-size="24" font-weight="700">${safe((doc.category || '').toUpperCase())}</text>
  <text x="800" y="64" text-anchor="end" fill="#1E40AF" font-family="monospace" font-size="16" font-weight="700">${safe(doc.fileType)}</text>

  <rect x="40" y="132" width="760" height="296" rx="14" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="68" y="174" fill="#64748B" font-family="sans-serif" font-size="13" font-weight="600">DOCUMENT NAME</text>
  <text x="68" y="206" fill="#1E293B" font-family="sans-serif" font-size="22" font-weight="700">${safe(doc.name)}</text>

  <text x="68" y="254" fill="#64748B" font-family="sans-serif" font-size="13" font-weight="600">FAMILY MEMBER</text>
  <text x="68" y="282" fill="#1E293B" font-family="sans-serif" font-size="18" font-weight="600">${safe(member?.name ?? 'Family Member')} (${safe(member?.relation ?? 'Member')})</text>

  <text x="460" y="254" fill="#64748B" font-family="sans-serif" font-size="13" font-weight="600">DOCUMENT NUMBER</text>
  <text x="460" y="282" fill="#1D4ED8" font-family="monospace" font-size="18" font-weight="600">${safe(doc.documentNumber || 'Not added')}</text>

  <text x="68" y="336" fill="#64748B" font-family="sans-serif" font-size="13" font-weight="600">NOTES</text>
  <text x="68" y="364" fill="#334155" font-family="sans-serif" font-size="15">${safe((doc.description || '').slice(0, 86))}</text>
  <text x="68" y="388" fill="#334155" font-family="sans-serif" font-size="15">${safe((doc.description || '').slice(86, 172))}</text>

  <line x1="40" y1="464" x2="800" y2="464" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="40" y="502" fill="#475569" font-family="sans-serif" font-size="13">File: ${safe(doc.fileName)}</text>
  <text x="800" y="502" text-anchor="end" fill="#1D4ED8" font-family="sans-serif" font-size="15" font-weight="700">Aavanam Family Vault</text>
</svg>`;
}

const DANGEROUS_FILENAME_PATTERN = /\.(php[0-9]?|phtml|phar|jsp|jspx|asp|aspx|cgi|sh|exe|bat|cmd|js|mjs|html|htm|svg)(\.|$)/i;

export function detectAllowedFileType(file) {
  const lower = file.name.toLowerCase();
  if (lower.includes('\0') || DANGEROUS_FILENAME_PATTERN.test(lower)) {
    return null;
  }
  if (file.type === 'application/pdf' || lower.endsWith('.pdf')) return 'PDF';
  if (file.type === 'image/jpeg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'JPG';
  if (file.type === 'image/png' || lower.endsWith('.png')) return 'PNG';
  return null;
}

export async function validateSafeDocumentFile(file) {
  const fileType = detectAllowedFileType(file);
  if (!fileType) {
    return { valid: false, reason: 'Only genuine PDF, JPG, or PNG files are allowed.' };
  }

  const slice = await file.slice(0, 4096).arrayBuffer();
  const bytes = new Uint8Array(slice);
  if (bytes.length < 4) {
    return { valid: false, reason: 'The selected file appears empty or corrupted.' };
  }

  const textHead = new TextDecoder('latin1').decode(bytes).toLowerCase();
  if (textHead.includes('<?php') || textHead.includes('<?=') || textHead.includes('<script')) {
    return { valid: false, reason: 'This file contains blocked script content and was rejected.' };
  }

  if (fileType === 'PDF') {
    const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    if (!isPdf) {
      return { valid: false, reason: 'File header does not match a real PDF document.' };
    }
  } else if (fileType === 'JPG') {
    const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!isJpg) {
      return { valid: false, reason: 'File header does not match a real JPG image.' };
    }
  } else if (fileType === 'PNG') {
    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (!isPng) {
      return { valid: false, reason: 'File header does not match a real PNG image.' };
    }
  }

  return { valid: true, fileType };
}

export function inferCategoryFromFilename(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.includes('aadhaar') || lower.includes('aadhar')) return 'Aadhaar Card';
  if (lower.includes('pan')) return 'PAN Card';
  if (lower.includes('voter') || lower.includes('epic')) return 'Voter ID';
  if (lower.includes('passport')) return 'Passport';
  if (lower.includes('licence') || lower.includes('license') || lower.includes('dl'))
    return 'Driving Licence';
  if (lower.includes('birth')) return 'Birth Certificate';
  if (lower.includes('community') || lower.includes('caste')) return 'Community Certificate';
  if (
    lower.includes('degree') ||
    lower.includes('marksheet') ||
    lower.includes('school') ||
    lower.includes('college')
  )
    return 'Educational Certificates';
  if (lower.includes('deed') || lower.includes('property') || lower.includes('house'))
    return 'Property Documents';
  if (lower.includes('ration') || lower.includes('smart')) return 'Ration Card';
  return 'Other';
}

export async function resolveDocumentBlobAndName(doc, member) {
  if (doc.springFileUrl) {
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const response = await fetch(doc.springFileUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.ok) {
        const blob = await response.blob();
        return {
          blob,
          fileName: doc.fileName,
          mimeType: blob.type || doc.mimeType || 'application/octet-stream',
        };
      }
    } catch {
      // Fall back to local IndexedDB or SVG preview
    }
  }

  if (doc.blobKey) {
    const stored = await getFileBlob(doc.blobKey);
    if (stored) {
      return {
        blob: stored,
        fileName: doc.fileName,
        mimeType: stored.type || doc.mimeType || 'application/octet-stream',
      };
    }
  }

  const svg = buildSampleDocumentSvg(doc, member);
  const baseName = doc.fileName.replace(/\.[^.]+$/, '');
  return {
    blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    fileName: `${baseName}_copy.svg`,
    mimeType: 'image/svg+xml',
  };
}

export async function downloadDocumentFile(doc, member) {
  const { blob, fileName } = await resolveDocumentBlobAndName(doc, member);
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  window.document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function canUseNativeFileShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareDocumentFile(doc, member) {
  const { blob, fileName, mimeType } = await resolveDocumentBlobAndName(doc, member);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: doc.name,
          text: `${doc.name}${member ? ` (${member.name})` : ''}`,
          files: [file],
        });
        return true;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return true;
      }
    }
  }
  await downloadDocumentFile(doc, member);
  return false;
}
