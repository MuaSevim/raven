import { create } from 'zustand';
import { DEFAULT_CURRENCY } from '../utils/pricing';

export interface ShipmentDraft {
  // Step 1: Route - Origin
  originCountry: string;
  originCountryCode: string;
  originCity: string;

  // Step 1: Route - Destination
  destCountry: string;
  destCountryCode: string;
  destCity: string;
  destAirport: string;
  destAirportCode: string;

  // Step 2: Package Details
  weight: string;
  weightUnit: 'kg' | 'lb' | 'g';
  content: string;
  packageImageUri: string | null;
  packageImageUrl: string | null;

  // Step 3: Delivery Window
  dateStart: Date | null;
  dateEnd: Date | null;

  // Step 4: Pricing
  price: number;
  currency: string;

  // Sender contact, filled from the profile when publishing
  senderFullName: string;
  senderPhone: string;
  senderPhoneCode: string;
}

/** True once the user has typed or picked anything worth keeping. */
export function isDraftDirty(d: ShipmentDraft): boolean {
  return Boolean(d.originCity || d.destCity || d.content.trim() || d.weight || d.packageImageUri);
}

interface ShipmentStore {
  draft: ShipmentDraft;
  currentStep: number;
  totalSteps: number;

  // Actions
  setDraft: (data: Partial<ShipmentDraft>) => void;
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  resetDraft: () => void;
}

/** Sensible defaults so most steps are a single tap: window = today + 14 days. */
function createInitialDraft(): ShipmentDraft {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 14);
  end.setHours(23, 59, 59, 999);

  return {
    originCountry: '',
    originCountryCode: '',
    originCity: '',
    destCountry: '',
    destCountryCode: '',
    destCity: '',
    destAirport: '',
    destAirportCode: '',

    weight: '',
    weightUnit: 'kg',
    content: '',
    packageImageUri: null,
    packageImageUrl: null,

    dateStart: start,
    dateEnd: end,

    price: 0, // 0 = not chosen yet; the price step suggests one from the weight
    currency: DEFAULT_CURRENCY,

    senderFullName: '',
    senderPhone: '',
    senderPhoneCode: '',
  };
}

export const useShipmentStore = create<ShipmentStore>((set) => ({
  draft: createInitialDraft(),
  currentStep: 1,
  totalSteps: 5,

  setDraft: (data) =>
    set((state) => ({
      draft: { ...state.draft, ...data },
    })),

  setStep: (step) => set({ currentStep: step }),

  nextStep: () =>
    set((state) => ({
      currentStep: Math.min(state.currentStep + 1, state.totalSteps),
    })),

  prevStep: () =>
    set((state) => ({
      currentStep: Math.max(state.currentStep - 1, 1),
    })),

  resetDraft: () =>
    set({
      draft: createInitialDraft(),
      currentStep: 1,
    }),
}));

