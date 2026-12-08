import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

const REMEMBER_SESSION_KEY = 'campusos_remember_session';

export function getRememberSessionPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(REMEMBER_SESSION_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setRememberSessionPreference(remember: boolean): void {
  try {
    window.localStorage.setItem(REMEMBER_SESSION_KEY, remember ? 'true' : 'false');
  } catch {
    // Ignore storage restriction
  }
}

export const authService = {
  getRememberPreference(): boolean {
    return getRememberSessionPreference();
  },

  getCurrentFirebaseUser(): FirebaseUser | null {
    return auth.currentUser;
  },

  async signInWithGoogle(rememberSession: boolean): Promise<FirebaseUser> {
    setRememberSessionPreference(rememberSession);
    await setPersistence(
      auth,
      rememberSession ? browserLocalPersistence : browserSessionPersistence
    );

    const credential = await signInWithPopup(auth, googleProvider);
    if (!credential.user) {
      throw new Error('Authentication completed without an active Firebase user.');
    }
    if (!credential.user.emailVerified) {
      await firebaseSignOut(auth);
      throw new Error('Your Google account email must be verified to access CampusOS.');
    }
    return credential.user;
  },

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  },

  onAuthStateChange(callback: (user: FirebaseUser | null) => void): { unsubscribe: () => void } {
    const unsubscribe = onAuthStateChanged(auth, callback);
    return { unsubscribe };
  },
};
