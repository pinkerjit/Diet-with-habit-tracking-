import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../lib/firebase';
import type { FitnessGoal, UserProfile } from '../types/habitfuel';
import type { SubscriptionRecord } from '../utils/subscriptionLogic';
import { clampNumber } from '../utils/weightInput';

const VALID_GOALS: FitnessGoal[] = [
  'muscle_gain',
  'fat_loss',
  'maintenance',
  'general_fitness',
  'healthy_eating',
  'endurance',
];

function formatAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by the browser. Allow popups and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not authorized for Google Sign-In in Firebase Console yet.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Google Sign-In. Check your connection.';
  }
  return err instanceof Error ? err.message : 'Unable to sign in with Google.';
}

export interface RemoteUserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  fitnessGoal: FitnessGoal;
  weightKg: number;
  heightCm: number;
  age: number;
  waterTargetMl: number;
  dailyCalorieTarget: number;
}

interface AuthContextValue {
  googleUser: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutGoogle: () => Promise<void>;
  loadUserAccount: (uid: string) => Promise<RemoteUserAccount | null>;
  syncUserProfile: (profile: UserProfile) => Promise<void>;
  loadSubscription: (uid: string) => Promise<SubscriptionRecord | null>;
  checkIsAdmin: (uid: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setGoogleUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    }
  }, []);

  const loadUserAccount = useCallback(async (uid: string): Promise<RemoteUserAccount | null> => {
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      return snap.data() as RemoteUserAccount;
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return null;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }, []);

  const syncUserProfile = useCallback(async (profile: UserProfile) => {
    const current = auth.currentUser;
    if (!current || !current.email || !current.emailVerified) return;

    const uid = current.uid;
    const path = `users/${uid}`;
    const safeGoal: FitnessGoal = VALID_GOALS.includes(profile.fitnessGoal)
      ? profile.fitnessGoal
      : 'general_fitness';
    const safeDisplayName = (profile.displayName || current.displayName || 'HabitFuel Athlete')
      .trim()
      .slice(0, 80);
    const safeEmail = current.email.trim().slice(0, 160);
    const safePhoto =
      current.photoURL && current.photoURL.startsWith('https://') && current.photoURL.length <= 500
        ? current.photoURL
        : undefined;

    const payload: Record<string, unknown> = {
      uid,
      displayName: safeDisplayName || 'HabitFuel Athlete',
      email: safeEmail,
      fitnessGoal: safeGoal,
      weightKg: clampNumber(profile.weightKg, 30, 300, 70),
      heightCm: clampNumber(profile.heightCm, 110, 240, 175),
      age: Math.round(clampNumber(profile.age, 13, 110, 28)),
      waterTargetMl: Math.round(clampNumber(profile.waterTargetMl, 500, 10000, 2800)),
      dailyCalorieTarget: Math.round(clampNumber(profile.dailyCalorieTarget, 1000, 10000, 2200)),
    };
    if (safePhoto) {
      payload.photoURL = safePhoto;
    }

    try {
      const ref = doc(db, 'users', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          displayName: payload.displayName,
          email: payload.email,
          ...(safePhoto ? { photoURL: safePhoto } : {}),
          fitnessGoal: payload.fitnessGoal,
          weightKg: payload.weightKg,
          heightCm: payload.heightCm,
          age: payload.age,
          waterTargetMl: payload.waterTargetMl,
          dailyCalorieTarget: payload.dailyCalorieTarget,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, []);

  const loadSubscription = useCallback(async (uid: string): Promise<SubscriptionRecord | null> => {
    const path = `subscriptions/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'subscriptions', uid));
      if (!snap.exists()) return null;
      return snap.data() as SubscriptionRecord;
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return null;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }, []);

  const checkIsAdmin = useCallback(async (uid: string): Promise<boolean> => {
    const path = `admins/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      return snap.exists();
    } catch {
      return false;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        googleUser,
        authReady,
        authLoading,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOutGoogle,
        loadUserAccount,
        syncUserProfile,
        loadSubscription,
        checkIsAdmin,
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
