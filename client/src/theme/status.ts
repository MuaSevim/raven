import { colors } from './index';

/**
 * One status palette for the whole app, so a status looks the same on every
 * screen. Monochrome by default; colour only carries meaning:
 *   neutral = open, amber = waiting on someone, blue = in progress,
 *   green = done, red = cancelled.
 */
export interface StatusTone {
  fg: string;
  bg: string;
}

const NEUTRAL: StatusTone = { fg: colors.textSecondary, bg: colors.backgroundSecondary };
const WAITING: StatusTone = { fg: colors.warningDark, bg: colors.warningLight };
const ACTIVE: StatusTone = { fg: colors.accent, bg: colors.accentLight };
const DONE: StatusTone = { fg: colors.success, bg: colors.successLight };
const FAILED: StatusTone = { fg: colors.error, bg: colors.errorLight };

const TONES: Record<string, StatusTone> = {
  OPEN: NEUTRAL,
  PENDING: WAITING,
  OFFER_MADE: WAITING,
  MATCHED: ACTIVE,
  HANDED_OVER: ACTIVE,
  ON_WAY: ACTIVE,
  DELIVERED: DONE,
  ACCEPTED: DONE,
  CANCELLED: FAILED,
  REJECTED: FAILED,
  // Account verification
  verified: DONE,
  pending: WAITING,
  rejected: FAILED,
  suspended: FAILED,
  unverified: NEUTRAL,
};

export const VERIFICATION_LABEL: Record<string, string> = {
  verified: 'Verified',
  pending: 'In review',
  rejected: 'Rejected',
  suspended: 'Suspended',
  unverified: 'Not verified',
};

export function statusTone(status: string): StatusTone {
  return TONES[status] ?? NEUTRAL;
}
