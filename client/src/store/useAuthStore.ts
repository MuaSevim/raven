import { create } from "zustand";
import { User, signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "../services/firebaseConfig";
import { useVerificationStore } from "./useVerificationStore";

interface AuthState {
  user: User | null;
  /** True once the email is confirmed with a code (or the sign-in provider already vouches for it). */
  emailVerified: boolean;
  loading: boolean;
  setUser: (user: User | null) => void;
  setEmailVerified: (value: boolean) => void;
  setLoading: (loading: boolean) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  emailVerified: false,
  loading: true,
  setUser: (user) => set({ user, emailVerified: Boolean(user?.emailVerified) }),
  setEmailVerified: (emailVerified) => set({ emailVerified }),
  setLoading: (loading) => set({ loading }),
  signOut: async () => {
    useVerificationStore.getState().clear();
    try {
      await firebaseSignOut(auth);
      set({ user: null, emailVerified: false });
    } catch (error) {
      console.error('Sign out error:', error);
      // Still clear the user even if Firebase sign out fails
      set({ user: null, emailVerified: false });
    }
  },
}));
