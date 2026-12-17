import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS } from '../constants/aavanam';
import { deleteFileBlob } from './vaultStorage';

function toIsoDate(value) {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sanitizeId(raw) {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export async function ensureUserProfile(user) {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    try {
      snap = await getDocFromServer(userRef);
    } catch (serverErr) {
      if (
        serverErr instanceof Error &&
        (serverErr.message.includes('offline') || serverErr.code === 'unavailable')
      ) {
        snap = await getDoc(userRef);
      } else {
        throw serverErr;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: String(data.uid),
      familyName: String(data.familyName || 'My Family Vault'),
      email: String(data.email || user.email || ''),
      createdAt: toIsoDate(data.createdAt),
    };
  }

  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error('Authentication session changed while loading profile.');
  }

  const firstName = user.displayName?.trim().split(/\s+/)[0] || 'My';
  const defaultFamilyName = `${firstName}'s Family Vault`.slice(0, FIELD_LIMITS.FAMILY_NAME_MAX);
  const email = (user.email || 'user@aavanam.app').slice(0, 160);

  try {
    await setDoc(userRef, {
      uid: user.uid,
      familyName: defaultFamilyName,
      email,
      createdAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      familyName: defaultFamilyName,
      email,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFamilyName(uid, familyName) {
  const trimmed = familyName.trim().slice(0, FIELD_LIMITS.FAMILY_NAME_MAX);
  if (!trimmed) throw new Error('Family name cannot be empty.');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), { familyName: trimmed });
    return trimmed;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadVaultData(uid) {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return { members: [], documents: [] };
  }

  const membersPath = `users/${uid}/members`;
  const docsPath = `users/${uid}/documents`;

  let members = [];
  let documents = [];

  try {
    const membersQuery = query(
      collection(db, 'users', uid, 'members'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const membersSnap = await getDocs(membersQuery);
    members = membersSnap.docs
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
  } catch (error) {
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return { members: [], documents: [] };
    }
    handleFirestoreError(error, OperationType.LIST, membersPath);
  }

  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return { members: [], documents: [] };
  }

  try {
    const docsQuery = query(
      collection(db, 'users', uid, 'documents'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const docsSnap = await getDocs(docsQuery);
    documents = docsSnap.docs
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
  } catch (error) {
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return { members: [], documents: [] };
    }
    handleFirestoreError(error, OperationType.LIST, docsPath);
  }

  return { members, documents };
}

export async function addFamilyMemberToFirestore(uid, input) {
  const memberId = sanitizeId(`member-${crypto.randomUUID().slice(0, 12)}`);
  const path = `users/${uid}/members/${memberId}`;

  const cleanName = input.name.trim().slice(0, FIELD_LIMITS.MEMBER_NAME_MAX);
  const payload = {
    ownerId: uid,
    name: cleanName,
    relation: input.relation,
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

  try {
    await setDoc(doc(db, 'users', uid, 'members', memberId), payload);
    return {
      id: memberId,
      ownerId: uid,
      name: cleanName,
      relation: input.relation,
      dateOfBirth: payload.dateOfBirth,
      phone: payload.phone,
      avatarUrl: payload.avatarUrl,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFamilyMemberFromFirestore(uid, memberId, memberDocuments) {
  for (const docItem of memberDocuments) {
    await deleteVaultDocumentFromFirestore(uid, docItem);
  }

  const path = `users/${uid}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addVaultDocumentToFirestore(uid, input) {
  const documentId = sanitizeId(`doc-${crypto.randomUUID().slice(0, 12)}`);
  const path = `users/${uid}/documents/${documentId}`;

  const cleanName = input.name.trim().slice(0, FIELD_LIMITS.DOC_NAME_MAX);
  const cleanDesc = (input.description || '').trim().slice(0, FIELD_LIMITS.DOC_DESC_MAX);
  const cleanFileName = input.fileName.trim().slice(0, FIELD_LIMITS.DOC_FILENAME_MAX);

  const payload = {
    ownerId: uid,
    memberId: input.memberId,
    name: cleanName,
    category: input.category,
    description: cleanDesc,
    fileName: cleanFileName,
    fileType: input.fileType,
    mimeType: input.mimeType.slice(0, 80),
    fileSizeBytes: Math.min(Math.max(0, Math.round(input.fileSizeBytes)), FIELD_LIMITS.MAX_FILE_BYTES),
    uploadedAt: serverTimestamp(),
  };

  if (input.documentNumber?.trim()) {
    payload.documentNumber = input.documentNumber.trim().slice(0, FIELD_LIMITS.DOC_NUMBER_MAX);
  }
  if (input.blobKey?.trim()) {
    payload.blobKey = input.blobKey.trim().slice(0, 128);
  }
  if (typeof input.isSample === 'boolean') {
    payload.isSample = input.isSample;
  }

  try {
    await setDoc(doc(db, 'users', uid, 'documents', documentId), payload);
    return {
      id: documentId,
      ownerId: uid,
      memberId: input.memberId,
      name: cleanName,
      category: input.category,
      description: cleanDesc,
      fileName: cleanFileName,
      fileType: input.fileType,
      mimeType: payload.mimeType,
      fileSizeBytes: payload.fileSizeBytes,
      documentNumber: payload.documentNumber,
      blobKey: payload.blobKey,
      isSample: input.isSample,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVaultDocumentFromFirestore(uid, vaultDoc) {
  if (vaultDoc.blobKey) {
    await deleteFileBlob(vaultDoc.blobKey).catch(() => undefined);
  }
  const path = `users/${uid}/documents/${vaultDoc.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'documents', vaultDoc.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadStarterSampleRecords(uid) {
  const father = await addFamilyMemberToFirestore(uid, {
    name: 'Rajesh Kumar',
    relation: 'Father',
    avatarUrl: '/src/assets/images/avatar_father_sundaram_1797491842012.jpg',
  });
  const mother = await addFamilyMemberToFirestore(uid, {
    name: 'Lakshmi Kumar',
    relation: 'Mother',
    avatarUrl: '/src/assets/images/avatar_mother_kavitha_1797491842192.jpg',
  });
  const son = await addFamilyMemberToFirestore(uid, {
    name: 'Arjun Kumar',
    relation: 'Son',
    avatarUrl: '/src/assets/images/avatar_son_arjun_1797491844094.jpg',
  });

  const doc1 = await addVaultDocumentToFirestore(uid, {
    memberId: father.id,
    name: 'Rajesh Aadhaar Card',
    category: 'Aadhaar Card',
    description: 'Verified Aadhaar card for Rajesh Kumar.',
    fileName: 'rajesh_aadhaar.pdf',
    fileType: 'PDF',
    mimeType: 'application/pdf',
    fileSizeBytes: 428400,
    documentNumber: 'XXXX-XXXX-4829',
    isSample: true,
  });

  const doc2 = await addVaultDocumentToFirestore(uid, {
    memberId: mother.id,
    name: 'Lakshmi Aadhaar Card',
    category: 'Aadhaar Card',
    description: 'Verified Aadhaar card for Lakshmi Kumar.',
    fileName: 'lakshmi_aadhaar.pdf',
    fileType: 'PDF',
    mimeType: 'application/pdf',
    fileSizeBytes: 410200,
    documentNumber: 'XXXX-XXXX-7193',
    isSample: true,
  });

  const doc3 = await addVaultDocumentToFirestore(uid, {
    memberId: son.id,
    name: 'Arjun Aadhaar Card',
    category: 'Aadhaar Card',
    description: 'Verified Aadhaar card for Arjun Kumar.',
    fileName: 'arjun_aadhaar.pdf',
    fileType: 'PDF',
    mimeType: 'application/pdf',
    fileSizeBytes: 398100,
    documentNumber: 'XXXX-XXXX-3310',
    isSample: true,
  });

  const doc4 = await addVaultDocumentToFirestore(uid, {
    memberId: mother.id,
    name: 'Family Ration Card',
    category: 'Ration Card',
    description: 'Household Smart Ration Card.',
    fileName: 'family_ration_card.pdf',
    fileType: 'PDF',
    mimeType: 'application/pdf',
    fileSizeBytes: 512000,
    documentNumber: 'RC-333009184712',
    isSample: true,
  });

  return {
    members: [father, mother, son],
    documents: [doc4, doc3, doc2, doc1],
  };
}
