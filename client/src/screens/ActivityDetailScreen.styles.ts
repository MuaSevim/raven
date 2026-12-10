import { StyleSheet, Modal } from 'react-native';
import { Package } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../theme';

// =============================================================================
// STYLES
// =============================================================================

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
  // Cards
  card: { backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, padding: spacing.lg, marginBottom: spacing.md },
  cardTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary, marginBottom: spacing.md },
  // Progress
  progressContainer: { flexDirection: 'row', justifyContent: 'space-between' },
  progressStep: { alignItems: 'center', flex: 1, position: 'relative' },
  progressDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.border, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  progressDotComplete: { backgroundColor: colors.success },
  progressDotCurrent: { backgroundColor: colors.textPrimary },
  progressLabel: { fontFamily: typography.fontFamily.medium, fontSize: 10, color: colors.textTertiary, textAlign: 'center' },
  progressLabelComplete: { color: colors.textPrimary },
  progressLine: { position: 'absolute', top: 16, left: '60%', right: '-40%', height: 2, backgroundColor: colors.border, zIndex: -1 },
  progressLineComplete: { backgroundColor: colors.success },
  // Route
  routeContainer: { position: 'relative' },
  routePoint: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.lg },
  routeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.border, marginTop: 4 },
  routeDotActive: { backgroundColor: colors.success },
  routeInfo: { marginLeft: spacing.md, flex: 1 },
  routeLabel: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary, textTransform: 'capitalize' },
  routeCity: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  routeCountry: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  routeLine: { position: 'absolute', left: 6, top: 20, width: 2, height: 40, backgroundColor: colors.border },
  routeLineActive: { backgroundColor: colors.success },
  // Package
  packageImage: { width: '100%', height: 150, borderRadius: borderRadius.lg, marginBottom: spacing.md, backgroundColor: colors.border },
  packageInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  packageText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.base, color: colors.textPrimary },
  packageMeta: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, marginLeft: 26 },
  // Date
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dateText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.base, color: colors.textPrimary },
  // Payment
  paymentRow: { flexDirection: 'row', alignItems: 'center' },
  paymentDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.border, justifyContent: 'center', alignItems: 'center' },
  paymentDotActive: { backgroundColor: colors.textPrimary },
  paymentInfo: { marginLeft: spacing.md },
  paymentLabel: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  paymentValue: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textSecondary },
  paymentConnector: { width: 2, height: 20, backgroundColor: colors.border, marginLeft: 11, marginVertical: 4 },
  paymentConnectorActive: { backgroundColor: colors.textPrimary },
  // Raven
  ravenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ravenInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  ravenAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.border },
  ravenAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.textPrimary, justifyContent: 'center', alignItems: 'center' },
  ravenInitial: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textInverse },
  ravenNameContainer: { marginLeft: spacing.md, flex: 1 },
  ravenNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ravenName: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  ravenSubtitle: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, color: colors.textTertiary },
  chatButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, justifyContent: 'center', alignItems: 'center' },
  // Price
  priceText: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary },
  priceSubtext: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.successLight, borderRadius: borderRadius.lg },
  successText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.success },
  deliveredDate: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textTertiary, marginTop: spacing.sm },
  // Buttons
  primaryButton: { backgroundColor: colors.textPrimary, borderRadius: borderRadius.lg, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.md },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textInverse },
  actionButtons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  cancelButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, borderRadius: borderRadius.lg },
  cancelButtonText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  reportButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, borderRadius: borderRadius.lg },
  reportButtonText: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  bottomPadding: { height: spacing.xl * 2 },
  // Confirmation
  confirmationCard: { backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, padding: spacing.lg, marginTop: spacing.md },
  confirmationSubtext: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.md },
  confirmationStatus: { gap: spacing.sm, marginBottom: spacing.md },
  confirmationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  confirmationIndicator: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, justifyContent: 'center', alignItems: 'center' },
  confirmationIndicatorActive: { backgroundColor: colors.success, borderColor: colors.success },
  confirmationLabel: { fontFamily: typography.fontFamily.medium, fontSize: typography.fontSize.sm, color: colors.textPrimary },
  confirmButton: { backgroundColor: colors.success, borderRadius: borderRadius.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  confirmDeliveryButton: { backgroundColor: colors.textPrimary },
  confirmButtonText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.white },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.background, borderTopLeftRadius: borderRadius.xl, borderTopRightRadius: borderRadius.xl, padding: spacing.xl },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  modalTitle: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.xl, color: colors.textPrimary },
  modalInput: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.base, color: colors.textPrimary, backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.lg, padding: spacing.md, minHeight: 100, textAlignVertical: 'top', marginBottom: spacing.lg },
});
