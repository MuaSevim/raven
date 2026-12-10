import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, TextInput, Modal, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, X, BadgeCheck, Package, MessageCircle, Plane, Clock, HandHeart, CheckCircle, Lock, AlertTriangle, Ban, Calendar } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuthStore } from '../store/useAuthStore';
import { api } from '../utils/api';
import type { Shipment } from '../types/api';
import { colors } from '../theme';
import { getCurrencySymbol, formatDate } from '../utils/format';
import { styles } from './ActivityDetailScreen.styles';

// =============================================================================
// TYPES
// =============================================================================

type ShipmentDetails = Shipment;

// =============================================================================
// HELPERS
// =============================================================================

const STATUS_FLOW = ['MATCHED', 'HANDED_OVER', 'ON_WAY', 'DELIVERED'];
interface StatusLabel {
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
}

const STATUS_LABELS: Record<string, StatusLabel> = {
  MATCHED: { label: 'Matched', Icon: CheckCircle },
  HANDED_OVER: { label: 'Handed Over', Icon: HandHeart },
  ON_WAY: { label: 'On Way', Icon: Plane },
  DELIVERED: { label: 'Delivered', Icon: Package },
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function ActivityDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuthStore();

  const shipmentId = route.params?.shipmentId;

  const [shipment, setShipment] = useState<ShipmentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerMessage, setOfferMessage] = useState("Hi! I'm traveling on this route and can deliver your package.");
  const [submitting, setSubmitting] = useState(false);
  const [confirmingHandover, setConfirmingHandover] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);

  useEffect(() => {
    if (shipmentId) fetchShipment();
    fetchVerification();
  }, [shipmentId]);

  const fetchVerification = async () => {
    if (!user) return null;
    try {
      const data = await api.auth.me();
      const status = data?.verificationStatus || null;
      setVerificationStatus(status);
      return status;
    } catch {
      setVerificationStatus(null);
      return null;
    }
  };

  const ensureVerified = async () => {
    if (verificationStatus === 'verified') return true;
    const status = await fetchVerification();
    if (status !== 'verified') {
      Alert.alert('Verification required', 'Please verify your account before making an offer.');
      navigation.navigate('AccountStatus');
      return false;
    }
    return true;
  };

  const fetchShipment = async () => {
    if (!shipmentId || !user) return setLoading(false);

    try {
      const data = await api.shipments.getById(shipmentId);
      setShipment(data);
    } catch (err: Error | unknown) {
      console.error('Error fetching shipment:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMakeOffer = async () => {
    if (!shipment || !user) return;
    const ok = await ensureVerified();
    if (!ok) return;
    setSubmitting(true);

    try {
      await api.shipments.submitOffer(shipment.id, offerMessage.trim());
      setShowOfferModal(false);
      Alert.alert('Success', 'Your offer has been sent!');
    } catch (err: Error | unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send offer';
      Alert.alert('Error', errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmHandover = async () => {
    if (!shipment || !user) return;

    Alert.alert(
      'Confirm Handover',
      'Are you sure you want to confirm the package was handed over?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setConfirmingHandover(true);
            try {
              const result = await api.shipments.confirmHandover(shipment.id);
              setShipment(result.shipment);
              Alert.alert('Success', result.message);
            } catch (err: Error | unknown) {
              const message = err instanceof Error ? err.message : 'Failed to confirm handover';
              Alert.alert('Error', message);
            } finally {
              setConfirmingHandover(false);
            }
          },
        },
      ]
    );
  };

  const handleConfirmDelivery = async () => {
    if (!shipment || !user) return;

    Alert.alert(
      'Confirm Delivery',
      'Are you sure you want to confirm the package was delivered?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setConfirmingDelivery(true);
            try {
              const result = await api.shipments.confirmDelivery(shipment.id);
              setShipment(result.shipment);
              Alert.alert('Success', result.message);
            } catch (err: Error | unknown) {
              const message = err instanceof Error ? err.message : 'Failed to confirm delivery';
              Alert.alert('Error', message);
            } finally {
              setConfirmingDelivery(false);
            }
          },
        },
      ]
    );
  };

  const handleCancel = () => {
    Alert.alert('Cancel Delivery', 'Are you sure you want to cancel this delivery?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes, Cancel', style: 'destructive', onPress: () => Alert.alert('Cancelled', 'Delivery has been cancelled') },
    ]);
  };

  const handleReport = () => {
    Alert.alert('Report Issue', 'What would you like to report?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Suspicious Activity', onPress: () => Alert.alert('Reported', 'Thank you for reporting') },
      { text: 'Lost Package', onPress: () => Alert.alert('Reported', 'We will investigate') },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.textPrimary} />
      </View>
    );
  }

  if (!shipment) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Activity Detail</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <Package size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>Shipment not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isMySender = shipment.sender?.id === user?.uid;
  const currencySymbol = getCurrencySymbol(shipment.currency);
  const currentStatusIndex = STATUS_FLOW.indexOf(shipment.status);
  const ravenUser = shipment.courier;
  const ravenName = ravenUser ? `${ravenUser.firstName || ''} ${ravenUser.lastName || ''}`.trim() : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Activity Detail</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Status Progress */}
        {shipment.status !== 'OPEN' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Progress</Text>
            <View style={styles.progressContainer}>
              {STATUS_FLOW.map((status, i) => {
                const { label, Icon } = STATUS_LABELS[status];
                const isComplete = i <= currentStatusIndex;
                const isCurrent = i === currentStatusIndex;
                const isLast = i === STATUS_FLOW.length - 1;

                return (
                  <View key={status} style={styles.progressStep}>
                    <View style={[
                      styles.progressDot,
                      isComplete && styles.progressDotComplete,
                      // Only show "current" (black) style if NOT complete - for DELIVERED, show green
                      isCurrent && !isComplete && styles.progressDotCurrent
                    ]}>
                      <Icon size={14} color={isComplete ? colors.white : colors.textTertiary} />
                    </View>
                    <Text style={[styles.progressLabel, isComplete && styles.progressLabelComplete]}>{label}</Text>
                    {!isLast && <View style={[styles.progressLine, isComplete && styles.progressLineComplete]} />}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Route Card with Highlighting */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Route</Text>
          <View style={styles.routeContainer}>
            <View style={styles.routePoint}>
              <View style={[styles.routeDot, (currentStatusIndex >= 0 && currentStatusIndex < 2) && styles.routeDotActive]} />
              <View style={styles.routeInfo}>
                <Text style={styles.routeLabel}>From</Text>
                <Text style={styles.routeCity}>{shipment.originCity}</Text>
                <Text style={styles.routeCountry}>{shipment.originCountry}</Text>
              </View>
            </View>
            <View style={[styles.routeLine, currentStatusIndex === 2 && styles.routeLineActive]} />
            <View style={styles.routePoint}>
              <View style={[styles.routeDot, currentStatusIndex >= 3 && styles.routeDotActive]} />
              <View style={styles.routeInfo}>
                <Text style={styles.routeLabel}>To</Text>
                <Text style={styles.routeCity}>{shipment.destCity}</Text>
                <Text style={styles.routeCountry}>{shipment.destCountry}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Package with Image */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Package</Text>
          {shipment.imageUrl && (
            <Image source={{ uri: shipment.imageUrl }} style={styles.packageImage} />
          )}
          <View style={styles.packageInfo}>
            <Package size={18} color={colors.textSecondary} />
            <Text style={styles.packageText}>{shipment.content}</Text>
          </View>
          <View style={styles.packageInfo}>
            <Text style={styles.packageMeta}>{shipment.weight} {shipment.weightUnit}</Text>
          </View>
        </View>

        {/* Delivery Window */}
        <View style={styles.card}>
          <View style={styles.dateRow}>
            <Calendar size={18} color={colors.textSecondary} strokeWidth={1.5} />
            <Text style={styles.dateText}>
              {formatDate(shipment.dateStart || new Date().toISOString())} - {formatDate(shipment.dateEnd || new Date().toISOString())}
            </Text>
          </View>
        </View>

        {/* Payment Progress */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment</Text>
          <View style={styles.paymentRow}>
            <View style={[styles.paymentDot, shipment.status !== 'DELIVERED' && styles.paymentDotActive]}>
              <Lock size={12} color={shipment.status !== 'DELIVERED' ? colors.white : colors.textTertiary} />
            </View>
            <View style={styles.paymentInfo}>
              <Text style={styles.paymentLabel}>Price agreed</Text>
              <Text style={styles.paymentValue}>{currencySymbol}{shipment.price} — pay directly</Text>
            </View>
          </View>
          <View style={[styles.paymentConnector, shipment.status === 'DELIVERED' && styles.paymentConnectorActive]} />
          <View style={styles.paymentRow}>
            <View style={[styles.paymentDot, shipment.status === 'DELIVERED' && styles.paymentDotActive]}>
              <CheckCircle size={12} color={shipment.status === 'DELIVERED' ? colors.white : colors.textTertiary} />
            </View>
            <View style={styles.paymentInfo}>
              <Text style={styles.paymentLabel}>{shipment.status === 'DELIVERED' ? 'Payment due ✓' : 'Payment after delivery'}</Text>
              <Text style={styles.paymentValue}>Settle directly with your traveler</Text>
            </View>
          </View>
        </View>

        {/* Raven (Courier) Section */}
        {ravenUser && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Your Raven</Text>
            <View style={styles.ravenRow}>
              <TouchableOpacity
                style={styles.ravenInfo}
                onPress={() => navigation.navigate('PublicProfile', { userId: ravenUser.id })}
              >
                {ravenUser.avatar ? (
                  <Image source={{ uri: ravenUser.avatar }} style={styles.ravenAvatar} />
                ) : (
                  <View style={styles.ravenAvatarPlaceholder}>
                    <Text style={styles.ravenInitial}>{(ravenUser.firstName || 'R')[0]}</Text>
                  </View>
                )}
                <View style={styles.ravenNameContainer}>
                  <View style={styles.ravenNameRow}>
                    <Text style={styles.ravenName}>{ravenName}</Text>
                    {ravenUser.verificationStatus === 'verified' && (
                      <BadgeCheck size={14} color={colors.textPrimary} fill={colors.background} />
                    )}
                  </View>
                  <Text style={styles.ravenSubtitle}>Tap to view profile</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.chatButton}
                onPress={() => navigation.navigate('Chat', { shipmentId: shipment.id, recipientId: ravenUser.id })}
              >
                <MessageCircle size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Earnings / Price - Show differently based on status and role */}
        <View style={styles.card}>
          {shipment.status === 'DELIVERED' ? (
            <>
              <View style={styles.successBanner}>
                <CheckCircle size={24} color={colors.success} />
                <Text style={styles.successText}>Delivery Complete!</Text>
              </View>
              <Text style={styles.cardTitle}>{isMySender ? 'Amount Paid' : 'Earnings'}</Text>
              <Text style={styles.priceText}>
                {currencySymbol}{shipment.price}
              </Text>
              <Text style={styles.priceSubtext}>
                {isMySender
                  ? 'Paid directly to your courier'
                  : 'Paid directly by the sender'}
              </Text>
              {shipment.deliveryConfirmedAt && (
                <Text style={styles.deliveredDate}>
                  Delivered on {formatDate(shipment.deliveryConfirmedAt)}
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={styles.cardTitle}>{isMySender ? 'Price' : 'Earnings'}</Text>
              <Text style={styles.priceText}>
                {currencySymbol}{shipment.price}
              </Text>
              <Text style={styles.priceSubtext}>
                {isMySender ? 'Agreed price' : 'Paid directly by the sender'}
              </Text>
            </>
          )}
        </View>

        {/* Confirmation Section */}
        {shipment.status === 'MATCHED' && shipment.courierId && (
          <View style={styles.confirmationCard}>
            <Text style={styles.cardTitle}>Confirm Handover</Text>
            <Text style={styles.confirmationSubtext}>
              Both parties must confirm when the package is handed over.
            </Text>

            <View style={styles.confirmationStatus}>
              <View style={styles.confirmationRow}>
                <View style={[styles.confirmationIndicator, shipment.senderConfirmedHandover && styles.confirmationIndicatorActive]}>
                  {shipment.senderConfirmedHandover ? (
                    <CheckCircle size={16} color={colors.white} />
                  ) : (
                    <Clock size={16} color={colors.textTertiary} />
                  )}
                </View>
                <Text style={styles.confirmationLabel}>
                  Sender {shipment.senderConfirmedHandover ? 'confirmed' : 'pending'}
                </Text>
              </View>
              <View style={styles.confirmationRow}>
                <View style={[styles.confirmationIndicator, shipment.courierConfirmedHandover && styles.confirmationIndicatorActive]}>
                  {shipment.courierConfirmedHandover ? (
                    <CheckCircle size={16} color={colors.white} />
                  ) : (
                    <Clock size={16} color={colors.textTertiary} />
                  )}
                </View>
                <Text style={styles.confirmationLabel}>
                  Courier {shipment.courierConfirmedHandover ? 'confirmed' : 'pending'}
                </Text>
              </View>
            </View>

            {/* Show button only if current user hasn't confirmed yet */}
            {((isMySender && !shipment.senderConfirmedHandover) ||
              (!isMySender && !shipment.courierConfirmedHandover)) && (
                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={handleConfirmHandover}
                  disabled={confirmingHandover}
                >
                  {confirmingHandover ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <>
                      <HandHeart size={20} color={colors.white} />
                      <Text style={styles.confirmButtonText}>Confirm Handover</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
          </View>
        )}

        {/* Confirm Delivery - Only when ON_WAY */}
        {shipment.status === 'ON_WAY' && (
          <View style={styles.confirmationCard}>
            <Text style={styles.cardTitle}>Confirm Delivery</Text>
            <Text style={styles.confirmationSubtext}>
              Both parties must confirm when the package is delivered.
            </Text>

            <View style={styles.confirmationStatus}>
              <View style={styles.confirmationRow}>
                <View style={[styles.confirmationIndicator, shipment.senderConfirmedDelivery && styles.confirmationIndicatorActive]}>
                  {shipment.senderConfirmedDelivery ? (
                    <CheckCircle size={16} color={colors.white} />
                  ) : (
                    <Clock size={16} color={colors.textTertiary} />
                  )}
                </View>
                <Text style={styles.confirmationLabel}>
                  Sender {shipment.senderConfirmedDelivery ? 'confirmed' : 'pending'}
                </Text>
              </View>
              <View style={styles.confirmationRow}>
                <View style={[styles.confirmationIndicator, shipment.courierConfirmedDelivery && styles.confirmationIndicatorActive]}>
                  {shipment.courierConfirmedDelivery ? (
                    <CheckCircle size={16} color={colors.white} />
                  ) : (
                    <Clock size={16} color={colors.textTertiary} />
                  )}
                </View>
                <Text style={styles.confirmationLabel}>
                  Courier {shipment.courierConfirmedDelivery ? 'confirmed' : 'pending'}
                </Text>
              </View>
            </View>

            {/* Show button only if current user hasn't confirmed yet */}
            {((isMySender && !shipment.senderConfirmedDelivery) ||
              (!isMySender && !shipment.courierConfirmedDelivery)) && (
                <TouchableOpacity
                  style={[styles.confirmButton, styles.confirmDeliveryButton]}
                  onPress={handleConfirmDelivery}
                  disabled={confirmingDelivery}
                >
                  {confirmingDelivery ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <>
                      <Package size={20} color={colors.white} />
                      <Text style={styles.confirmButtonText}>Confirm Delivery</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
          </View>
        )}

        {/* Action Buttons */}
        {shipment.status === 'OPEN' && !isMySender && (
          <TouchableOpacity style={styles.primaryButton} onPress={() => setShowOfferModal(true)}>
            <Text style={styles.primaryButtonText}>Make Offer</Text>
          </TouchableOpacity>
        )}

        {/* Cancel & Report */}
        {shipment.status !== 'DELIVERED' && shipment.status !== 'CANCELLED' && (
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
              <Ban size={18} color={colors.error} />
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.reportButton} onPress={handleReport}>
              <AlertTriangle size={18} color={colors.warning} />
              <Text style={styles.reportButtonText}>Report</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Offer Modal */}
      <Modal visible={showOfferModal} transparent animationType="slide" onRequestClose={() => setShowOfferModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Make an Offer</Text>
              <TouchableOpacity onPress={() => setShowOfferModal(false)}>
                <X size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={offerMessage}
              onChangeText={setOfferMessage}
              placeholder="Introduce yourself..."
              placeholderTextColor={colors.textTertiary}
              multiline
            />
            <TouchableOpacity style={[styles.primaryButton, submitting && styles.primaryButtonDisabled]} onPress={handleMakeOffer} disabled={submitting}>
              {submitting ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryButtonText}>Send Offer</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
