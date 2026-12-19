import * as FileSystem from 'expo-file-system';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { FIELD_LIMITS, generateSafeId } from '../constants/aavanam';

const LOCAL_VAULT_DIR = `${FileSystem.documentDirectory}aavanam_files/`;

async function ensureLocalVaultDir() {
  const info = await FileSystem.getInfoAsync(LOCAL_VAULT_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(LOCAL_VAULT_DIR, { intermediates: true });
  }
}

function getLocalFilePath(blobKey) {
  const safeKey = String(blobKey || '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!safeKey) return null;
  return `${LOCAL_VAULT_DIR}${safeKey}`;
}

export async function getLocalDocumentUri(blobKey) {
  const target = getLocalFilePath(blobKey);
  if (!target) return null;
  const info = await FileSystem.getInfoAsync(target);
  return info.exists ? target : null;
}

function requireCurrentUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in again to continue.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before opening your family vault.');
  }
  return user;
}

function toIsoDate(value) {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function ensureFamilyProfile(user) {
  const activeUser = user || requireCurrentUser();
  if (!activeUser.emailVerified) {
    throw new Error('Please verify your email address first, then tap Try Again.');
  }
  const userRef = doc(db, 'users', activeUser.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: String(data.uid),
      familyName: String(data.familyName || 'My Family Vault'),
      email: String(data.email || activeUser.email || ''),
      createdAt: toIsoDate(data.createdAt),
    };
  }

  const firstName = activeUser.displayName?.trim().split(/\s+/)[0] || 'My';
  const defaultFamilyName = `${firstName}'s Family Vault`.slice(0, FIELD_LIMITS.FAMILY_NAME_MAX);
  const email = (activeUser.email || 'user@aavanam.app').slice(0, 160);

  await setDoc(userRef, {
    uid: activeUser.uid,
    familyName: defaultFamilyName,
    email,
    createdAt: serverTimestamp(),
  });

  return {
    uid: activeUser.uid,
    familyName: defaultFamilyName,
    email,
    createdAt: new Date().toISOString(),
  };
}

export async function renameFamilyVault(familyName) {
  const user = requireCurrentUser();
  const trimmed = String(familyName || '').trim().slice(0, FIELD_LIMITS.FAMILY_NAME_MAX);
  if (!trimmed) {
    throw new Error('Family vault name cannot be empty.');
  }
  await updateDoc(doc(db, 'users', user.uid), { familyName: trimmed });
  return {
    uid: user.uid,
    familyName: trimmed,
    email: user.email || '',
    createdAt: new Date().toISOString(),
  };
}

export async function fetchFamilyVault() {
  const user = requireCurrentUser();
  const uid = user.uid;

  const membersQuery = query(
    collection(db, 'users', uid, 'members'),
    where('ownerId', '==', uid),
    limit(100),
  );
  const docsQuery = query(
    collection(db, 'users', uid, 'documents'),
    where('ownerId', '==', uid),
    limit(100),
  );

  const [membersSnap, docsSnap] = await Promise.all([
    getDocs(membersQuery),
    getDocs(docsQuery),
  ]);

  const members = membersSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        name: String(data.name),
        relation: data.relation || 'Other',
        dateOfBirth: data.dateOfBirth ? String(data.dateOfBirth) : undefined,
        phone: data.phone ? String(data.phone) : undefined,
        avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
        createdAt: toIsoDate(data.createdAt),
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const documents = docsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        memberId: String(data.memberId),
        name: String(data.name),
        category: data.category || 'Other',
        description: String(data.description || ''),
        fileName: String(data.fileName),
        fileType: data.fileType || 'PDF',
        mimeType: String(data.mimeType || 'application/pdf'),
        fileSizeBytes: Number(data.fileSizeBytes || 0),
        documentNumber: data.documentNumber ? String(data.documentNumber) : undefined,
        blobKey: data.blobKey ? String(data.blobKey) : undefined,
        isSample: typeof data.isSample === 'boolean' ? data.isSample : false,
        uploadedAt: toIsoDate(data.uploadedAt),
      };
    })
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

  return { members, documents };
}

export async function createFamilyMember(input) {
  const user = requireCurrentUser();
  const memberId = generateSafeId('member');
  const cleanName = String(input.name || '').trim().slice(0, FIELD_LIMITS.MEMBER_NAME_MAX);
  if (!cleanName) {
    throw new Error('Member name is required.');
  }

  const payload = {
    ownerId: user.uid,
    name: cleanName,
    relation: input.relation || 'Other',
    createdAt: serverTimestamp(),
  };

  if (input.dateOfBirth?.trim()) {
    payload.dateOfBirth = input.dateOfBirth.trim().slice(0, FIELD_LIMITS.MEMBER_DOB_MAX);
  }
  if (input.phone?.trim()) {
    payload.phone = input.phone.trim().slice(0, FIELD_LIMITS.MEMBER_PHONE_MAX);
  }
  if (input.avatarUrl?.trim()) {
    payload.avatarUrl = input.avatarUrl.trim().slice(0, 256);
  }

  await setDoc(doc(db, 'users', user.uid, 'members', memberId), payload);

  return {
    id: memberId,
    ownerId: user.uid,
    name: cleanName,
    relation: payload.relation,
    dateOfBirth: payload.dateOfBirth,
    phone: payload.phone,
    avatarUrl: payload.avatarUrl,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteFamilyMember(memberId, memberDocuments = []) {
  const user = requireCurrentUser();
  for (const vaultDoc of memberDocuments) {
    await deleteVaultDocument(vaultDoc);
  }
  await deleteDoc(doc(db, 'users', user.uid, 'members', memberId));
}

export async function uploadVaultDocument(input, fileAsset) {
  const user = requireCurrentUser();
  const documentId = generateSafeId('doc');
  const ext = fileAsset.fileType === 'PNG' ? 'png' : fileAsset.fileType === 'JPG' ? 'jpg' : 'pdf';
  const blobKey = `${documentId}.${ext}`;

  await ensureLocalVaultDir();
  const destination = getLocalFilePath(blobKey);
  await FileSystem.copyAsync({
    from: fileAsset.uri,
    to: destination,
  });

  const info = await FileSystem.getInfoAsync(destination);
  const actualSize = info.exists && typeof info.size === 'number'
    ? info.size
    : Number(fileAsset.size || 0);
  const boundedSize = Math.min(Math.max(0, Math.round(actualSize)), FIELD_LIMITS.MAX_FILE_BYTES);

  const cleanName = String(input.name || '').trim().slice(0, FIELD_LIMITS.DOC_NAME_MAX);
  const cleanDesc = String(input.description || '').trim().slice(0, FIELD_LIMITS.DOC_DESC_MAX);
  const cleanFileName = String(fileAsset.fileName || `document.${ext}`)
    .trim()
    .slice(0, FIELD_LIMITS.DOC_FILENAME_MAX);

  const payload = {
    ownerId: user.uid,
    memberId: input.memberId,
    name: cleanName,
    category: input.category,
    description: cleanDesc,
    fileName: cleanFileName,
    fileType: fileAsset.fileType || 'PDF',
    mimeType: String(fileAsset.mimeType || 'application/pdf').slice(0, 80),
    fileSizeBytes: boundedSize,
    blobKey,
    isSample: false,
    uploadedAt: serverTimestamp(),
  };

  if (input.documentNumber?.trim()) {
    payload.documentNumber = input.documentNumber.trim().slice(0, FIELD_LIMITS.DOC_NUMBER_MAX);
  }

  await setDoc(doc(db, 'users', user.uid, 'documents', documentId), payload);

  return {
    id: documentId,
    ownerId: user.uid,
    memberId: input.memberId,
    name: cleanName,
    category: input.category,
    description: cleanDesc,
    fileName: cleanFileName,
    fileType: payload.fileType,
    mimeType: payload.mimeType,
    fileSizeBytes: boundedSize,
    documentNumber: payload.documentNumber,
    blobKey,
    isSample: false,
    uploadedAt: new Date().toISOString(),
  };
}

export async function deleteVaultDocument(vaultDoc) {
  const user = requireCurrentUser();
  if (vaultDoc?.blobKey) {
    const localPath = getLocalFilePath(vaultDoc.blobKey);
    if (localPath) {
      await FileSystem.deleteAsync(localPath, { idempotent: true }).catch(() => undefined);
    }
  }
  await deleteDoc(doc(db, 'users', user.uid, 'documents', vaultDoc.id));
}

export async function seedSampleVault() {
  const father = await createFamilyMember({ name: 'Rajesh Kumar', relation: 'Father' });
  const mother = await createFamilyMember({ name: 'Lakshmi Kumar', relation: 'Mother' });
  const son = await createFamilyMember({ name: 'Arjun Kumar', relation: 'Son' });

  const user = requireCurrentUser();
  const sampleSpecs = [
    {
      memberId: father.id,
      name: 'Rajesh Aadhaar Card',
      category: 'Aadhaar Card',
      description: 'Verified Aadhaar card for Rajesh Kumar.',
      fileName: 'rajesh_aadhaar.pdf',
      fileSizeBytes: 428400,
      documentNumber: 'XXXX-XXXX-4829',
    },
    {
      memberId: mother.id,
      name: 'Lakshmi Aadhaar Card',
      category: 'Aadhaar Card',
      description: 'Verified Aadhaar card for Lakshmi Kumar.',
      fileName: 'lakshmi_aadhaar.pdf',
      fileSizeBytes: 410200,
      documentNumber: 'XXXX-XXXX-7193',
    },
    {
      memberId: son.id,
      name: 'Arjun Aadhaar Card',
      category: 'Aadhaar Card',
      description: 'Verified Aadhaar card for Arjun Kumar.',
      fileName: 'arjun_aadhaar.pdf',
      fileSizeBytes: 398100,
      documentNumber: 'XXXX-XXXX-3310',
    },
    {
      memberId: mother.id,
      name: 'Family Ration Card',
      category: 'Ration Card',
      description: 'Household Smart Ration Card.',
      fileName: 'family_ration_card.pdf',
      fileSizeBytes: 512000,
      documentNumber: 'RC-333009184712',
    },
  ];

  const createdDocs = [];
  for (const spec of sampleSpecs) {
    const id = generateSafeId('doc');
    await setDoc(doc(db, 'users', user.uid, 'documents', id), {
      ownerId: user.uid,
      memberId: spec.memberId,
      name: spec.name,
      category: spec.category,
      description: spec.description,
      fileName: spec.fileName,
      fileType: 'PDF',
      mimeType: 'application/pdf',
      fileSizeBytes: spec.fileSizeBytes,
      documentNumber: spec.documentNumber,
      isSample: true,
      uploadedAt: serverTimestamp(),
    });
    createdDocs.push({
      id,
      ownerId: user.uid,
      ...spec,
      fileType: 'PDF',
      mimeType: 'application/pdf',
      isSample: true,
      uploadedAt: new Date().toISOString(),
    });
  }

  return {
    members: [father, mother, son],
    documents: createdDocs.reverse(),
  };
}
