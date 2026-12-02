import { initializeApp } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Auth, GoogleAuthProvider } from 'firebase/auth';

type LoadedFirebaseAuth = typeof import('firebase/auth') & {
  auth: Auth;
  googleAuthProvider: GoogleAuthProvider;
};

const app = initializeApp(firebaseConfig);

let authModulePromise: Promise<LoadedFirebaseAuth> | null = null;

export function loadFirebaseAuth(): Promise<LoadedFirebaseAuth> {
  if (!authModulePromise) {
    authModulePromise = import('firebase/auth')
      .then((firebaseAuth) => {
        const auth = firebaseAuth.getAuth(app);
        const googleAuthProvider = new firebaseAuth.GoogleAuthProvider();
        googleAuthProvider.setCustomParameters({ prompt: 'select_account' });
        return { ...firebaseAuth, auth, googleAuthProvider };
      })
      .catch((error: unknown) => {
        authModulePromise = null;
        throw error;
      });
  }
  return authModulePromise;
}

export async function getCurrentUser() {
  return (await loadFirebaseAuth()).auth.currentUser;
}
