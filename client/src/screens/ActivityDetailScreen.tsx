import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, BadgeCheck, Package, MessageCircle, Plane, Clock, HandHeart, CheckCircle, Ban, Calendar } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuthStore } from '../store/useAuthStore';
import { api } from '../utils/api';
import type { Shipment } from '../types/api';
import { colors, spacing } from '../theme';
import { getCurrencySymbol, formatDate } from '../utils/format';
import { styles } from './ActivityDetailScreen.styles';
import Loader from '../components/ui/Loader';
import { Button } from '../components/ui';
import { Alert } from '../components/ui/Dialog';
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
  const [cancelling, setCancelling] = useState(false);
  const [confirmingHandover, setConfirmingHandover] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  useEffect(() => {
    if (shipmentId) fetchShipment();
  }, [shipmentId]);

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
    if (!shipment) return;
    Alert.alert('Cancel this delivery?', 'It will be removed and any offers will be declined.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel delivery',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const updated = await api.shipments.cancel(shipment.id);
            setShipment({ ...shipment, ...updated });
          } catch (err: Error | unknown) {
            Alert.alert('Could not cancel', err instanceof Error ? err.message : 'Please try again.');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Loader size="large" color={colors.textPrimary} />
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
          <Text style={styles.errorText}>We could not load this delivery</Text>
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
                <Button title="Confirm Handover" variant="success" icon={<HandHeart size={20} color={colors.white} />} loading={confirmingHandover} onPress={handleConfirmHandover} />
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
                <Button title="Confirm Delivery" variant="primary" icon={<Package size={20} color={colors.white} />} loading={confirmingDelivery} onPress={handleConfirmDelivery} />
              )}
          </View>
        )}

        {isMySender && (shipment.status === 'OPEN' || shipment.status === 'MATCHED') && (
          <Button
            title="Cancel delivery"
            variant="danger"
            icon={<Ban size={18} color={colors.error} />}
            loading={cancelling}
            onPress={handleCancel}
            style={{ marginTop: spacing.md }}
          />
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}
