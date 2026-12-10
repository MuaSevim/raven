import { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Package, User, MessageCircle, CheckCircle, Clock, Truck, Flag, Ban, DollarSign } from 'lucide-react-native';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useAuthStore } from '../../store/useAuthStore';
import { api } from '../../utils/api';
import { colors } from '../../theme';
import { getCurrencySymbol, formatDateWithYear as formatDate } from '../../utils/format';
import { styles } from './DeliveryTrackingScreen.styles';

interface DeliveryDetails {
  id: string;
  shipment: {
    id: string;
    content: string;
    originCity: string;
    originCountry: string;
    destCity: string;
    destCountry: string;
    price: number;
    currency: string;
    status: string;
    dateStart: string;
    dateEnd: string;
    senderPhone?: string;
    sender: {
      id: string;
      firstName: string | null;
      lastName: string | null;
    };
    courier: {
      id: string;
      firstName: string | null;
      lastName: string | null;
    } | null;
  };
  status: string;
  amount: number;
  currency: string;
  createdAt: string;
  role: 'sender' | 'courier';
}

const STATUS_STEPS = [
  { key: 'MATCHED', label: 'Matched', icon: CheckCircle },
  { key: 'ON_WAY', label: 'On Way', icon: Truck },
  { key: 'DELIVERED', label: 'Delivered', icon: Flag },
];

export default function DeliveryTrackingScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuthStore();

  const { transactionId } = route.params || {};

  const [delivery, setDelivery] = useState<DeliveryDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDelivery = async () => {
    if (!user || !transactionId) return;

    try {
      const transactionsResponse = await api.payments.getTransactions();
      const transactions = transactionsResponse.data || [];
      const found = transactions.find((t) => t.id === transactionId);
      if (found) {
        setDelivery(found as any); // Type mapping needed from API response
      }
    } catch (err: Error | unknown) {
      console.error('Error fetching delivery:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDelivery();
    }, [user, transactionId])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDelivery();
  };

  const handleConfirmDelivery = async () => {
    if (!user || !delivery) return;

    Alert.alert(
      'Confirm Delivery',
      'Are you sure you want to confirm delivery? This will release the payment to the courier.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setActionLoading(true);
            try {
              const result = await api.payments.releasePayment(delivery.shipment.id);
              Alert.alert('Success', 'Payment released successfully');
              fetchDelivery();
            } catch (err: Error | unknown) {
              const errorMessage = err instanceof Error ? err.message : 'Failed to confirm delivery';
              Alert.alert('Error', errorMessage);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleCancelDelivery = async () => {
    if (!user || !delivery) return;

    Alert.alert(
      'Cancel Delivery',
      'Are you sure you want to cancel? This will refund your payment.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              const result = await api.payments.refundPayment(delivery.shipment.id);
              Alert.alert('Cancelled', 'Your payment has been refunded', [
                { text: 'OK', onPress: () => navigation.goBack() },
              ]);
            } catch (err: Error | unknown) {
              const errorMessage = err instanceof Error ? err.message : 'Failed to cancel delivery';
              Alert.alert('Error', errorMessage);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const getCurrentStepIndex = () => {
    if (!delivery) return 0;
    const status = delivery.shipment.status;
    const index = STATUS_STEPS.findIndex(s => s.key === status);
    return index >= 0 ? index : 0;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.textPrimary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!delivery) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <ArrowLeft size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Delivery Details</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Delivery not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentStep = getCurrentStepIndex();
  const isSender = delivery.role === 'sender';
  const otherPerson = isSender ? delivery.shipment.courier : delivery.shipment.sender;
  const otherName = otherPerson
    ? `${otherPerson.firstName || ''} ${otherPerson.lastName || ''}`.trim() || 'User'
    : 'User';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Tracking</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.textPrimary}
          />
        }
      >
        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={[
              styles.statusBadge,
              delivery.shipment.status === 'DELIVERED' && styles.statusBadgeCompleted,
            ]}>
              {delivery.shipment.status === 'DELIVERED' ? (
                <CheckCircle size={16} color={colors.success} />
              ) : (
                <Truck size={16} color={colors.textPrimary} />
              )}
              <Text style={[
                styles.statusText,
                delivery.shipment.status === 'DELIVERED' && styles.statusTextCompleted,
              ]}>
                {delivery.shipment.status === 'MATCHED' ? 'In Progress' :
                  delivery.shipment.status === 'ON_WAY' ? 'On Way' :
                    delivery.shipment.status === 'DELIVERED' ? 'Delivered' : delivery.shipment.status}
              </Text>
            </View>
            <Text style={styles.amount}>
              {getCurrencySymbol(delivery.currency)}{delivery.amount}
            </Text>
          </View>

          {/* Progress Steps */}
          <View style={styles.progressContainer}>
            {STATUS_STEPS.map((step, index) => {
              const StepIcon = step.icon;
              const isCompleted = index <= currentStep;
              const isCurrent = index === currentStep;

              return (
                <View key={step.key} style={styles.progressStep}>
                  <View style={[
                    styles.progressDot,
                    isCompleted && styles.progressDotCompleted,
                    isCurrent && styles.progressDotCurrent,
                  ]}>
                    <StepIcon size={14} color={isCompleted ? colors.white : colors.textTertiary} />
                  </View>
                  <Text style={[
                    styles.progressLabel,
                    isCompleted && styles.progressLabelCompleted,
                  ]}>
                    {step.label}
                  </Text>
                  {index < STATUS_STEPS.length - 1 && (
                    <View style={[
                      styles.progressLine,
                      isCompleted && styles.progressLineCompleted,
                    ]} />
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Package Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Package</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Package size={18} color={colors.textSecondary} />
              <Text style={styles.infoText}>{delivery.shipment.content}</Text>
            </View>
          </View>
        </View>

        {/* Route Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Route</Text>
          <View style={styles.infoCard}>
            <View style={styles.routeItem}>
              <View style={styles.routeDot} />
              <View>
                <Text style={styles.routeCity}>{delivery.shipment.originCity}</Text>
                <Text style={styles.routeCountry}>{delivery.shipment.originCountry}</Text>
              </View>
            </View>
            <View style={styles.routeLine} />
            <View style={styles.routeItem}>
              <View style={[styles.routeDot, styles.routeDotDest]} />
              <View>
                <Text style={styles.routeCity}>{delivery.shipment.destCity}</Text>
                <Text style={styles.routeCountry}>{delivery.shipment.destCountry}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Contact Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{isSender ? 'Courier' : 'Sender'}</Text>
          <View style={styles.infoCard}>
            <View style={styles.contactRow}>
              <View style={styles.contactInfo}>
                <User size={18} color={colors.textSecondary} />
                <Text style={styles.contactName}>{otherName}</Text>
              </View>
              <View style={styles.contactActions}>
                <TouchableOpacity
                  style={styles.contactButton}
                  onPress={() => navigation.navigate('Chat', {
                    shipmentId: delivery.shipment.id,
                    recipientId: otherPerson?.id,
                    recipientName: otherName,
                  })}
                >
                  <MessageCircle size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Delivery Window */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivery Window</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Clock size={18} color={colors.textSecondary} />
              <Text style={styles.infoText}>
                {formatDate(delivery.shipment.dateStart)} - {formatDate(delivery.shipment.dateEnd)}
              </Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        {delivery.status === 'HELD' && delivery.shipment.status !== 'DELIVERED' && (
          <View style={styles.actionsSection}>
            {isSender && (
              <>
                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={handleConfirmDelivery}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={colors.textInverse} />
                  ) : (
                    <>
                      <CheckCircle size={20} color={colors.textInverse} />
                      <Text style={styles.confirmButtonText}>Confirm Delivery Received</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={handleCancelDelivery}
                  disabled={actionLoading}
                >
                  <Ban size={18} color={colors.error} />
                  <Text style={styles.cancelButtonText}>Cancel & Refund</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* Payment Released Notice */}
        {delivery.status === 'RELEASED' && (
          <View style={styles.completedNotice}>
            <DollarSign size={20} color={colors.success} />
            <Text style={styles.completedText}>
              Payment of {getCurrencySymbol(delivery.currency)}{delivery.amount} has been released
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
