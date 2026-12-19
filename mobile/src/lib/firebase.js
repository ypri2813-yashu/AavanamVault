import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getReactNativePersistence,
  GoogleAuthProvider,
  initializeAuth,
  sendEmailVerification,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import firebaseConfig from '../../firebase-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let authInstance;
try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // Fast Refresh may call initializeAuth more than once; fall back to existing instance.
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export { firebaseConfig };

export async function signInWithGoogleIdToken(idToken) {
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export async function signInWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(email, password, fullName) {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName?.trim()) {
    await updateProfile(result.user, { displayName: fullName.trim() }).catch(() => undefined);
  }
  await sendEmailVerification(result.user).catch(() => undefined);
  return result;
}

export async function resendVerificationEmail() {
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function signOutUser() {
  await signOut(auth);
}
