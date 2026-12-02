import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { loadFirebaseAuth } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google Sign-In in Firebase Authentication settings.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting authentication service. Please try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is not enabled in Firebase Console yet. Use Continue with Google, or enable Email/Password under Authentication > Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/user-not-found') {
    return 'No account found with that email.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingUpRef = useRef(false);

  useEffect(() => {
    let disposed = false;
    let unsubscribe = () => {};
    void loadFirebaseAuth()
      .then(({ auth, onAuthStateChanged }) => {
        if (disposed) return;
        unsubscribe = onAuthStateChanged(auth, (nextUser) => {
          if (signingUpRef.current) return;
          setUser(nextUser);
          setLoading(false);
        });
      })
      .catch((err: unknown) => {
        if (disposed) return;
        setAuthError(formatAuthError(err));
        setLoading(false);
      });
    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      const { auth, googleAuthProvider, signInWithPopup } = await loadFirebaseAuth();
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(formatAuthError(err));
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      const { auth, signInWithEmailAndPassword } = await loadFirebaseAuth();
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(formatAuthError(err));
      throw err;
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName: string
  ) => {
    setAuthError(null);
    signingUpRef.current = true;
    try {
      const { auth, createUserWithEmailAndPassword, updateProfile } = await loadFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await cred.user.getIdToken(true);
      }
      signingUpRef.current = false;
      setUser(auth.currentUser ?? cred.user);
      setLoading(false);
    } catch (err) {
      signingUpRef.current = false;
      setUser((await loadFirebaseAuth().catch(() => null))?.auth.currentUser ?? null);
      setLoading(false);
      setAuthError(formatAuthError(err));
      throw err;
    }
  };

  const logout = async () => {
    const { auth, signOut } = await loadFirebaseAuth();
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
