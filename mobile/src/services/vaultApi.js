import { supabase } from '../lib/supabase';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function isApiConfigured() {
  return Boolean(API_BASE_URL) && !API_BASE_URL.includes('YOUR_RENDER_SERVICE');
}

async function getAccessToken() {
  if (!supabase) {
    throw new Error('Supabase client is not initialized.');
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.access_token) {
    throw new Error('Please sign in again to continue.');
  }
  return data.session.access_token;
}

async function apiRequest(path, options = {}) {
  if (!isApiConfigured()) {
    throw new Error('Backend API URL is not configured in mobile/.env.');
  }

  const token = await getAccessToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {}),
  };
  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error) message = errBody.error;
      else if (errBody?.message) message = errBody.message;
    } catch {
      // Ignore invalid JSON error bodies
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

export async function ensureFamilyProfile(user) {
  return apiRequest('/api/family/profile', {
    method: 'POST',
    body: JSON.stringify({
      email: user?.email || '',
      displayName: user?.user_metadata?.full_name || user?.user_metadata?.name || 'My',
    }),
  });
}

export async function renameFamilyVault(familyName) {
  return apiRequest('/api/family/profile', {
    method: 'PATCH',
    body: JSON.stringify({ familyName }),
  });
}

export async function fetchFamilyVault() {
  const [members, documents] = await Promise.all([
    apiRequest('/api/members'),
    apiRequest('/api/documents'),
  ]);
  return {
    members: Array.isArray(members) ? members : [],
    documents: Array.isArray(documents) ? documents : [],
  };
}

export async function createFamilyMember(input) {
  return apiRequest('/api/members', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteFamilyMember(memberId) {
  await apiRequest(`/api/members/${encodeURIComponent(memberId)}`, {
    method: 'DELETE',
  });
}

export async function uploadVaultDocument(input, fileAsset) {
  const formData = new FormData();
  formData.append('file', {
    uri: fileAsset.uri,
    name: fileAsset.fileName,
    type: fileAsset.mimeType,
  });
  formData.append('memberId', input.memberId);
  formData.append('name', input.name);
  formData.append('category', input.category);
  formData.append('description', input.description || '');
  if (input.documentNumber) {
    formData.append('documentNumber', input.documentNumber);
  }

  return apiRequest('/api/documents', {
    method: 'POST',
    body: formData,
  });
}

export async function getSignedDocumentUrl(docId) {
  return apiRequest(`/api/documents/${encodeURIComponent(docId)}/signed-url`);
}

export async function deleteVaultDocument(docId) {
  await apiRequest(`/api/documents/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
  });
}

export async function seedSampleVault() {
  return apiRequest('/api/family/sample-seed', {
    method: 'POST',
  });
}
