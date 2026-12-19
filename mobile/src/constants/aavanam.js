export const COLORS = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primaryLight: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  background: '#F5F8FD',
  card: '#FFFFFF',
  text: '#1E293B',
  textMuted: '#64748B',
  border: '#E2E8F0',
  danger: '#DC2626',
  dangerLight: '#FEF2F2',
  success: '#16A34A',
  successLight: '#F0FDF4',
};

export const DOCUMENT_CATEGORIES = [
  'Aadhaar Card',
  'PAN Card',
  'Voter ID',
  'Passport',
  'Driving Licence',
  'Birth Certificate',
  'Community Certificate',
  'Educational Certificates',
  'Property Documents',
  'Ration Card',
  'Other',
];

export const FAMILY_RELATIONS = [
  'Father',
  'Mother',
  'Son',
  'Daughter',
  'Spouse',
  'Grandparent',
  'Self',
  'Other',
];

export const FIELD_LIMITS = {
  FAMILY_NAME_MAX: 80,
  MEMBER_NAME_MAX: 80,
  MEMBER_DOB_MAX: 20,
  MEMBER_PHONE_MAX: 32,
  DOC_NAME_MAX: 120,
  DOC_DESC_MAX: 500,
  DOC_FILENAME_MAX: 180,
  DOC_NUMBER_MAX: 64,
  MAX_FILE_BYTES: 15 * 1024 * 1024,
};

export function generateSafeId(prefix) {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36).slice(-6);
  return `${prefix}-${time}${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

const DANGEROUS_EXT_REGEX =
  /\.(php[0-9]?|phtml|phar|jsp|jspx|asp|aspx|cgi|sh|exe|bat|cmd|js|mjs|html|htm|svg)(\.|$)/i;

export function validateMobileDocumentAsset(asset) {
  if (!asset || !asset.uri) {
    return { valid: false, reason: 'Please select a PDF, JPG, or PNG file.' };
  }
  const name = (asset.name || asset.fileName || 'document.jpg').trim();
  const lower = name.toLowerCase();
  if (lower.includes('\0') || DANGEROUS_EXT_REGEX.test(lower)) {
    return {
      valid: false,
      reason: 'Executable or script filenames are blocked for your safety.',
    };
  }

  const mime = (asset.mimeType || '').toLowerCase();
  const isPdf = mime === 'application/pdf' || lower.endsWith('.pdf');
  const isJpg =
    mime === 'image/jpeg' || mime === 'image/jpg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg');
  const isPng = mime === 'image/png' || lower.endsWith('.png');

  if (!isPdf && !isJpg && !isPng) {
    return { valid: false, reason: 'Only PDF, JPG, or PNG files are supported.' };
  }

  if (typeof asset.size === 'number' && asset.size > FIELD_LIMITS.MAX_FILE_BYTES) {
    return { valid: false, reason: 'File must be 15 MB or smaller.' };
  }

  return {
    valid: true,
    fileName: name.slice(0, FIELD_LIMITS.DOC_FILENAME_MAX),
    fileType: isPdf ? 'PDF' : isPng ? 'PNG' : 'JPG',
    mimeType: isPdf ? 'application/pdf' : isPng ? 'image/png' : 'image/jpeg',
  };
}

export function inferCategoryFromFilename(fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (lower.includes('aadhaar') || lower.includes('aadhar')) return 'Aadhaar Card';
  if (lower.includes('pan')) return 'PAN Card';
  if (lower.includes('voter') || lower.includes('epic')) return 'Voter ID';
  if (lower.includes('passport')) return 'Passport';
  if (lower.includes('licence') || lower.includes('license') || lower.includes('dl')) {
    return 'Driving Licence';
  }
  if (lower.includes('birth')) return 'Birth Certificate';
  if (lower.includes('community') || lower.includes('caste')) return 'Community Certificate';
  if (
    lower.includes('degree') ||
    lower.includes('marksheet') ||
    lower.includes('school') ||
    lower.includes('college')
  ) {
    return 'Educational Certificates';
  }
  if (lower.includes('deed') || lower.includes('property') || lower.includes('house')) {
    return 'Property Documents';
  }
  if (lower.includes('ration') || lower.includes('smart')) return 'Ration Card';
  return 'Other';
}

export function normalizeSearchQuery(raw) {
  let q = String(raw || '').trim().toLowerCase();
  if (q.includes('aadhar') || q.includes('adhar') || q.includes('adhaar')) {
    q = q.replace(/aadhar|adhar|adhaar/g, 'aadhaar');
  }
  if (q.includes('license')) {
    q = q.replace(/license/g, 'licence');
  }
  return q;
}

export function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  const kb = num / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDateShort(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate);
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
