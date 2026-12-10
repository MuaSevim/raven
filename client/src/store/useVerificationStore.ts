import { create } from 'zustand';
import { api } from '../utils/api';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';

interface VerificationState {
  status: VerificationStatus | null; // null = not loaded yet
  refresh: () => Promise<VerificationStatus | null>;
  clear: () => void;
}

/** Single source of truth for the signed-in user's verification status. */
export const useVerificationStore = create<VerificationState>((set) => ({
  status: null,
  refresh: async () => {
    try {
      const me = await api.auth.me();
      const status = (me?.verificationStatus ?? 'unverified') as VerificationStatus;
      set({ status });
      return status;
    } catch {
      return null;
    }
  },
  clear: () => set({ status: null }),
}));
