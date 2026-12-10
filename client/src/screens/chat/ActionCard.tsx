import { View, Text } from 'react-native';
import { CheckCircle, Package, Truck, Clock } from 'lucide-react-native';
import type { ConversationDetailResponse } from '../../types/api';
import { colors } from '../../theme';
import { getCurrencySymbol } from '../../utils/format';
import { styles } from './ChatScreen.styles';
import Button from '../../components/ui/Button';
// ─── Action Card ────────────────────────────────────────────────────────

interface ActionCardProps {
  conversation: ConversationDetailResponse;
  userId: string;
  onAcceptOffer: (offerId: string) => void;
  onCounterOffer: (offerId: string) => void;
  onConfirmHandover: () => void;
  onConfirmDelivery: () => void;
  loading: boolean;
}

export function ActionCard({ conversation, userId, onAcceptOffer, onCounterOffer, onConfirmHandover, onConfirmDelivery, loading }: ActionCardProps) {
  const shipment = conversation.shipment as any;
  if (!shipment) return null;

  const status = shipment.status;
  const isSender = shipment.senderId === userId;
  const currency = getCurrencySymbol(shipment.currency || 'USD');
  const price = shipment.price || 0;

  // State 1: OPEN — Show offer info + Accept button for sender
  if (status === 'OPEN') {
    const pendingOffer = shipment.offers?.find((o: any) => o.status === 'PENDING');
    if (!pendingOffer) return null;

    const courierName = pendingOffer.courier
      ? `${pendingOffer.courier.firstName || ''} ${pendingOffer.courier.lastName || ''}`.trim()
      : 'Courier';

    if (isSender) {
      return (
        <View style={styles.actionCard}>
          <View style={styles.actionCardHeader}>
            <Package size={18} color={colors.textPrimary} />
            <Text style={styles.actionCardTitle}>Delivery Offer</Text>
            <Text style={styles.actionCardPrice}>{currency}{price}</Text>
          </View>
          <Text style={styles.actionCardDesc}>
            {courierName} proposes to transport your item.
          </Text>
          <View style={styles.actionCardButtons}>
            <Button title="Accept" size="md" fullWidth={false} style={{ flex: 1 }} onPress={() => onAcceptOffer(pendingOffer.id)} loading={loading} />
            <Button title="Counter offer" size="md" fullWidth={false} style={{ flex: 1 }} variant="outline" onPress={() => onCounterOffer(pendingOffer.id)} />
          </View>
        </View>
      );
    }
    // Courier sees "Awaiting Response"
    return (
      <View style={styles.actionCard}>
        <View style={styles.actionCardHeader}>
          <Clock size={18} color={colors.textSecondary} />
          <Text style={styles.actionCardTitle}>Offer Sent</Text>
          <Text style={styles.actionCardPrice}>{currency}{price}</Text>
        </View>
        <Text style={styles.actionCardDesc}>Waiting for the sender to review your offer.</Text>
      </View>
    );
  }

  // State 2: MATCHED — Confirm Handover
  if (status === 'MATCHED' || status === 'HANDED_OVER') {
    const myConfirmed = isSender ? shipment.senderConfirmedHandover : shipment.courierConfirmedHandover;
    const otherConfirmed = isSender ? shipment.courierConfirmedHandover : shipment.senderConfirmedHandover;

    return (
      <View style={styles.actionCard}>
        <View style={styles.actionCardHeader}>
          <CheckCircle size={18} color={colors.textPrimary} />
          <Text style={styles.actionCardTitle}>Meet Up Phase</Text>
        </View>
        <Text style={styles.actionCardDesc}>
          Meet with your {isSender ? 'courier' : 'sender'} to hand over the package.
        </Text>
        <View style={styles.actionCardButtons}>
          {myConfirmed ? (
            <View style={styles.actionBtnDisabled}>
              <Clock size={14} color={colors.textTertiary} />
              <Text style={styles.actionBtnDisabledText}>
                {otherConfirmed ? 'Both confirmed!' : 'Waiting for other party...'}
              </Text>
            </View>
          ) : (
            <Button title="Confirm handover" size="md" onPress={onConfirmHandover} loading={loading} />
          )}
        </View>
      </View>
    );
  }

  // State 3: ON_WAY — Confirm Delivery
  if (status === 'ON_WAY') {
    const myConfirmed = isSender ? shipment.senderConfirmedDelivery : shipment.courierConfirmedDelivery;
    const otherConfirmed = isSender ? shipment.courierConfirmedDelivery : shipment.senderConfirmedDelivery;

    return (
      <View style={styles.actionCard}>
        <View style={styles.actionCardHeader}>
          <Truck size={18} color={colors.textPrimary} />
          <Text style={styles.actionCardTitle}>In Transit</Text>
        </View>
        <Text style={styles.actionCardDesc}>
          Package is on the way. Confirm when delivery is complete.
        </Text>
        <View style={styles.actionCardButtons}>
          {myConfirmed ? (
            <View style={styles.actionBtnDisabled}>
              <Clock size={14} color={colors.textTertiary} />
              <Text style={styles.actionBtnDisabledText}>
                {otherConfirmed ? 'Delivery confirmed!' : 'Waiting for other party...'}
              </Text>
            </View>
          ) : (
            <Button title="Confirm delivery" size="md" onPress={onConfirmDelivery} loading={loading} />
          )}
        </View>
      </View>
    );
  }

  // State 4: DELIVERED — Complete
  if (status === 'DELIVERED') {
    return (
      <View style={styles.actionCard}>
        <View style={styles.actionCardHeader}>
          <CheckCircle size={18} color={colors.textPrimary} />
          <Text style={styles.actionCardTitle}>Delivery Complete</Text>
        </View>
        <Text style={styles.actionCardDesc}>Package has been delivered successfully! 🎉</Text>
      </View>
    );
  }

  return null;
}
