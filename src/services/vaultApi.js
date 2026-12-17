import { auth } from '../lib/firebase';
import {
  addFamilyMemberToFirestore,
  addVaultDocumentToFirestore,
  deleteFamilyMemberFromFirestore,
  deleteVaultDocumentFromFirestore,
  ensureUserProfile,
  loadStarterSampleRecords,
  loadVaultData,
  updateFamilyName,
} from './firebaseVaultService';
import { saveFileBlob, validateSafeDocumentFile } from './vaultStorage';

const SPRING_API_URL = (import.meta.env.VITE_SPRING_API_URL || '').replace(/\/+$/, '');

export function isSpringBootConfigured() {
  return Boolean(SPRING_API_URL);
}

async function springFetch(path, options = {}) {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : '';

  const headers = {
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${SPRING_API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.message) message = errBody.message;
      else if (errBody?.error) message = errBody.error;
    } catch {
      // Ignore parse error
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

export async function getOrCreateFamilyProfile(user) {
  if (!SPRING_API_URL) {
    return ensureUserProfile(user);
  }
  return springFetch('/api/family/profile', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email || '',
      displayName: user.displayName || 'My Family Vault',
    }),
  });
}

export async function saveFamilyName(uid, familyName) {
  if (!SPRING_API_URL) {
    return updateFamilyName(uid, familyName);
  }
  const updated = await springFetch('/api/family/profile', {
    method: 'PATCH',
    body: JSON.stringify({ familyName }),
  });
  return updated.familyName;
}

export async function fetchFamilyVault(uid) {
  if (!SPRING_API_URL) {
    return loadVaultData(uid);
  }
  const [members, documents] = await Promise.all([
    springFetch('/api/members'),
    springFetch('/api/documents'),
  ]);
  const normalizedDocs = (Array.isArray(documents) ? documents : []).map((doc) => ({
    ...doc,
    springFileUrl:
      !doc.sample && !doc.isSample && doc.id
        ? `${SPRING_API_URL}/api/documents/${encodeURIComponent(doc.id)}/file`
        : undefined,
  }));
  return {
    members: Array.isArray(members) ? members : [],
    documents: normalizedDocs,
  };
}

export async function createFamilyMember(uid, input) {
  if (!SPRING_API_URL) {
    return addFamilyMemberToFirestore(uid, input);
  }
  return springFetch('/api/members', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeFamilyMember(uid, memberId, memberDocuments) {
  if (!SPRING_API_URL) {
    return deleteFamilyMemberFromFirestore(uid, memberId, memberDocuments);
  }
  await springFetch(`/api/members/${encodeURIComponent(memberId)}`, {
    method: 'DELETE',
  });
}

export async function uploadVaultDocument(uid, input, file) {
  const fileCheck = await validateSafeDocumentFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.reason || 'Unsupported or unsafe file.');
  }

  if (!SPRING_API_URL) {
    const blobKey = `blob-${crypto.randomUUID().slice(0, 12)}`;
    await saveFileBlob(blobKey, file);
    return addVaultDocumentToFirestore(uid, {
      ...input,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      fileSizeBytes: file.size,
      blobKey,
      isSample: false,
    });
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('memberId', input.memberId);
  formData.append('name', input.name);
  formData.append('category', input.category);
  formData.append('description', input.description || '');
  if (input.documentNumber) {
    formData.append('documentNumber', input.documentNumber);
  }

  const created = await springFetch('/api/documents', {
    method: 'POST',
    body: formData,
  });

  if (created?.id && !created.springFileUrl) {
    created.springFileUrl = `${SPRING_API_URL}/api/documents/${encodeURIComponent(created.id)}/file`;
  }
  return created;
}

export async function removeVaultDocument(uid, vaultDoc) {
  if (!SPRING_API_URL) {
    return deleteVaultDocumentFromFirestore(uid, vaultDoc);
  }
  await springFetch(`/api/documents/${encodeURIComponent(vaultDoc.id)}`, {
    method: 'DELETE',
  });
}

export async function seedStarterSampleVault(uid) {
  if (!SPRING_API_URL) {
    return loadStarterSampleRecords(uid);
  }
  return springFetch('/api/family/sample-seed', {
    method: 'POST',
  });
}
