import { StyleSheet, Modal } from 'react-native';
import { Package } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';

export const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.base, color: colors.textSecondary, marginTop: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  backButton: { padding: spacing.xs },
  headerTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.lg },
  card: { backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, padding: spacing.lg, marginBottom: spacing.md },
  cardTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary, marginBottom: spacing.md },

  routeContainer: { position: 'relative', paddingLeft: 24 },
  routePoint: { flexDirection: 'row', alignItems: 'flex-start', position: 'relative' },
  routeDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.border, position: 'absolute', left: -24, top: 4 },
  routeInfo: { flex: 1, paddingBottom: spacing.lg },
  routeLabel: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary, textTransform: 'capitalize' },
  routeCity: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  routeCountry: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  routeLine: { position: 'absolute', left: -19, top: 16, bottom: 16, width: 2, backgroundColor: colors.border },

  // Delivery Window
  deliveryWindowContainer: {
    flexDirection: 'column', borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
  },
  deliveryWindow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  deliveryWindowText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },

  // Package
  packageDetailList: { flexDirection: 'column', gap: spacing.md, marginBottom: spacing.md },
  packageDetailItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  packageIconContainer: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  packageDetailLabel: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary, marginBottom: 2 },
  packageDetailValue: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary, textTransform: 'capitalize' },
  packageImageLarge: { width: '100%', height: 200, borderRadius: borderRadius.lg, backgroundColor: colors.border, marginTop: spacing.sm },

  // Earnings
  earningsCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  earningsTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm, color: colors.textPrimary, marginBottom: spacing.sm },
  earningsMainRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  earningsAmount: { fontFamily: typography.fontFamily.bold, fontSize: 36, color: colors.textPrimary },
  afterFeesBadge: { backgroundColor: colors.successLight, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 6 },
  afterFeesText: { fontFamily: typography.fontFamily.medium, fontSize: 12, color: colors.success },
  earningsDivider: { height: 1, backgroundColor: colors.border, marginBottom: spacing.md },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  breakdownLabel: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  breakdownValue: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  breakdownValueNegative: { color: colors.error },

  // Sender
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.border },
  avatarPlaceholder: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.textPrimary, justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { fontFamily: typography.fontFamily.semiBold, fontSize: 20, color: colors.textInverse },
  senderName: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  senderRole: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary },

  // Offer Section
  offerSection: { marginTop: spacing.lg, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border },
  offerMadeBadge: {
    backgroundColor: colors.accentLight,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center'
  },
  offerMadeText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm, color: colors.accent },
  goToChatLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.md },
  goToChatText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textSecondary },

  // Button
  primaryButton: { backgroundColor: colors.textPrimary, borderRadius: borderRadius.lg, paddingVertical: spacing.md, alignItems: 'center' },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textInverse },
  bottomPadding: { height: spacing.xl * 2 },

  // Modal
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: spacing.md },
  modalContent: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.xl, paddingTop: spacing.md },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  modalTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  modalSubtitle: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, marginBottom: spacing.lg },
  modalInput: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.base,
    color: colors.textPrimary,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    minHeight: 120,
    marginBottom: spacing.lg,
  },
});
