import {useState, useRef} from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Send, Info, Check, CheckCheck, CheckCircle, CreditCard, Minus, Plus } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuthStore } from '../../store/useAuthStore';
import { api } from '../../utils/api';
import { chatService, FirestoreMessage } from '../../services/chatService';

import {colors} from '../../theme';
import { getCurrencySymbol } from '../../utils/format';
import { useChatSession, type ChatParams } from './useChatSession';
import { TrackingBar } from './TrackingBar';
import { ActionCard } from './ActionCard';
import { styles } from './ChatScreen.styles';

// ─── Types ──────────────────────────────────────────────────────────────

// ─── Main Component ─────────────────────────────────────────────────────

export default function ChatScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuthStore();
  const flatListRef = useRef<FlatList>(null);

  const params = route.params as ChatParams;

  const {
    conversation,
    metaLoading,
    messages,
    setMessages,
    messagesReady,
    firestoreError,
    fetchConversationMeta,
  } = useChatSession(params, user?.uid);

  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [matching, setMatching] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Counter-offer state
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterPrice, setCounterPrice] = useState(0);

  // ── Send message via Firestore (optimistic UI) ──
  const handleSend = async () => {
    if (!messageInput.trim() || !user || !conversation) return;

    const text = messageInput.trim();
    setMessageInput('');

    // Optimistic: immediately append to local state
    const optimisticMsg: FirestoreMessage = {
      id: `optimistic_${Date.now()}`,
      senderId: user.uid,
      text,
      type: 'TEXT',
      mediaUrl: null,
      location: null,
      status: 'SENT',
      createdAt: new Date(),
    };
    setMessages(prev => [...prev, optimisticMsg]);

    try {
      await chatService.sendMessage(conversation.id, {
        senderId: user.uid,
        text,
        type: 'TEXT',
      });
      // Notify PG of lastMessage only (for InboxScreen preview) — fire and forget
      api.conversations.sendMessage(conversation.id, text).catch(() => {});
    } catch (err: Error | unknown) {
      console.error('Error sending message:', err);
      setMessageInput(text); // restore input on failure
      // Remove optimistic message
      setMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
      Alert.alert('Error', 'Failed to send message');
    }
  };

  // ── Accept Offer ──
  const handleAcceptOffer = async (offerId: string) => {
    if (!conversation?.shipment?.id) return;
    setActionLoading(true);
    try {
      await api.shipments.acceptOffer(conversation.shipment.id, offerId);
      await chatService.sendMessage(conversation.id, {
        senderId: 'system',
        text: '✅ Offer accepted! You are now matched.',
        type: 'SYSTEM',
      });
      await fetchConversationMeta();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to accept offer');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Counter Offer ──
  const handleOpenCounterOffer = (offerId: string) => {
    setCounterOfferId(offerId);
    setCounterPrice(conversation?.shipment?.price || 50);
    setShowCounterModal(true);
  };

  const handleSubmitCounterOffer = async () => {
    if (!conversation?.shipment?.id || !counterOfferId) return;
    setActionLoading(true);
    try {
      await api.shipments.counterOffer(conversation.shipment.id, counterOfferId, counterPrice);
      const currency = getCurrencySymbol(conversation.shipment?.currency || 'USD');
      await chatService.sendMessage(conversation.id, {
        senderId: 'system',
        text: `💰 Counter offer: ${currency}${counterPrice}`,
        type: 'SYSTEM',
      });
      setShowCounterModal(false);
      await fetchConversationMeta();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send counter offer');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Confirm Handover ──
  const handleConfirmHandover = async () => {
    if (!conversation?.shipment?.id) return;
    setActionLoading(true);
    try {
      const result = await api.shipments.confirmHandover(conversation.shipment.id);
      await chatService.sendMessage(conversation.id, {
        senderId: 'system',
        text: result.message,
        type: 'SYSTEM',
      });
      await fetchConversationMeta();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to confirm handover');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Confirm Delivery ──
  const handleConfirmDelivery = async () => {
    if (!conversation?.shipment?.id) return;
    setActionLoading(true);
    try {
      const result = await api.shipments.confirmDelivery(conversation.shipment.id);
      await chatService.sendMessage(conversation.id, {
        senderId: 'system',
        text: result.message,
        type: 'SYSTEM',
      });
      await fetchConversationMeta();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to confirm delivery');
    } finally {
      setActionLoading(false);
    }
  };

  // ── Match handler (unchanged — PG + payment flow) ──
  const handleMatch = async () => {
    if (!user || !conversation) return;
    setMatching(true);

    try {
      await api.payments.holdPayment(
        conversation.shipment?.id || '',
        conversation.otherUser?.id || ''
      );

      // Send system message to Firestore
      await chatService.sendMessage(conversation.id, {
        senderId: 'system',
        text: `🎉 Match confirmed! Agreed price: ${getCurrencySymbol(conversation.shipment?.currency || 'USD')}${conversation.shipment?.price || 0}. Please pay each other directly.`,
        type: 'SYSTEM',
      });

      // Also update PG
      await api.conversations.sendMessage(
        conversation.id,
        `🎉 Match confirmed! Please pay each other directly.`
      );

      setShowMatchModal(false);
      await fetchConversationMeta();
      Alert.alert('Success', 'Match confirmed! Arrange payment directly with your courier.');
    } catch (err: Error | unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to process match';
      console.error('Error matching:', err);
      Alert.alert('Error', errorMessage);
    } finally {
      setMatching(false);
    }
  };

  // ── Render helpers ──
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const renderMessage = ({ item }: { item: FirestoreMessage }) => {
    const isMe = item.senderId === user?.uid;
    const isSystem = item.type === 'SYSTEM';

    if (isSystem) {
      return (
        <View style={styles.systemMessage}>
          <Text style={styles.systemMessageText}>{item.text}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.messageContainer, isMe && styles.myMessageContainer]}>
        <View style={[styles.messageBubble, isMe ? styles.myBubble : styles.theirBubble]}>
          {item.type === 'OFFER' && (
            <Text style={[styles.offerLabel, isMe && styles.myOfferLabel]}>
              📦 Offer Message
            </Text>
          )}
          <Text style={[styles.messageText, isMe && styles.myMessageText]}>
            {item.text}
          </Text>
          <View style={styles.messageFooter}>
            <Text style={[styles.messageTime, isMe && styles.myMessageTime]}>
              {formatTime(item.createdAt)}
            </Text>
            {isMe && (
              <View style={styles.statusTicks}>
                {item.status === 'SENT' && <Check size={14} color={colors.textTertiary} />}
                {item.status === 'READ' && <CheckCheck size={14} color={colors.accent} />}
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  const otherUserName = conversation?.otherUser
    ? `${conversation.otherUser.firstName || ''} ${conversation.otherUser.lastName || ''}`.trim() || 'User'
    : params.recipientName || 'User';

  const shipmentStatus = conversation?.shipment?.status;

  // ── Loading state — subtle skeleton instead of blocking spinner ──
  if (metaLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={[styles.header, { justifyContent: 'center' }]}>
          <View style={{ width: 120, height: 14, backgroundColor: colors.backgroundSecondary, borderRadius: 7 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="small" color={colors.textTertiary} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Main render ──
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>RAVEN</Text>
          <TouchableOpacity
            onPress={() => conversation && navigation.navigate('PublicProfile', { userId: conversation.otherUser?.id })}
          >
            <Text style={styles.headerSubtitle}>{otherUserName}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.infoButton}
          onPress={() => {
            if (!conversation) return;
            if (conversation.shipment?.status === 'OPEN') {
              navigation.navigate('ShipmentDetail', { shipmentId: conversation.shipment?.id });
            } else {
              navigation.navigate('ActivityDetail', { shipmentId: conversation.shipment?.id });
            }
          }}
        >
          <Info size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Tracking Bar — always visible */}
      {shipmentStatus && shipmentStatus !== 'CANCELLED' && (
        <>
          <TrackingBar status={shipmentStatus} />
          {/* Current Offer Pill */}
          {conversation?.shipment?.price != null && (
            <View style={styles.offerPillContainer}>
              <View style={styles.offerPill}>
                <Text style={styles.offerPillText}>
                  Current Offer: {getCurrencySymbol(conversation.shipment?.currency || 'USD')}{conversation.shipment.price}
                </Text>
              </View>
            </View>
          )}
        </>
      )}

      {/* Action Card — contextual based on shipment status */}
      {conversation && user && (
        <ActionCard
          conversation={conversation}
          userId={user.uid}
          onAcceptOffer={handleAcceptOffer}
          onCounterOffer={handleOpenCounterOffer}
          onConfirmHandover={handleConfirmHandover}
          onConfirmDelivery={handleConfirmDelivery}
          loading={actionLoading}
        />
      )}

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {!messagesReady ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.textTertiary} />
          </View>
        ) : (
          <>
            {firestoreError && (
              <View style={styles.offlineBanner}>
                <Text style={styles.offlineBannerText}>
                  ⚠️ Real-time chat unavailable — showing cached messages
                </Text>
              </View>
            )}
            <FlatList
              ref={flatListRef}
              data={[...messages].reverse()}
              inverted
              keyExtractor={(item) => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.messagesList}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyMessages}>
                  <Text style={styles.emptyText}>Start the conversation!</Text>
                  <Text style={styles.emptySubtext}>
                    Introduce yourself and discuss the delivery details.
                  </Text>
                </View>
              }
            />
          </>
        )}

        {/* Input */}
        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Type a message..."
              placeholderTextColor={colors.textTertiary}
              value={messageInput}
              onChangeText={setMessageInput}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.sendButton, (!messageInput.trim() || sending) && styles.sendButtonDisabled]}
              onPress={handleSend}
              disabled={!messageInput.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <Send size={20} color={colors.textInverse} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Match Confirmation Modal */}
      <Modal
        visible={showMatchModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMatchModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIcon}>
              <CheckCircle size={48} color={colors.textPrimary} />
            </View>
            <Text style={styles.modalTitle}>Confirm Match</Text>
            <Text style={styles.modalDescription}>
              You're about to match with {otherUserName} for this delivery.
            </Text>

            <View style={styles.modalPriceBox}>
              <CreditCard size={20} color={colors.textSecondary} />
              <View>
                <Text style={styles.modalPriceLabel}>Payment will be held</Text>
                <Text style={styles.modalPriceValue}>
                  {getCurrencySymbol(conversation?.shipment?.currency || 'USD')}
                  {conversation?.shipment?.price || 0}
                </Text>
              </View>
            </View>

            <Text style={styles.modalNote}>
              Pay the passenger directly once you confirm delivery.
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowMatchModal(false)}
                disabled={matching}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={handleMatch}
                disabled={matching}
              >
                {matching ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Match</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Counter Offer Modal */}
      <Modal
        visible={showCounterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCounterModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.counterModalContent}>
            <View style={styles.counterModalHandle} />
            <Text style={styles.counterModalTitle}>Counter Offer</Text>
            <Text style={styles.counterModalDesc}>
              Propose a different price for this delivery.
            </Text>

            {/* Price Display */}
            <View style={styles.counterPriceDisplay}>
              <Text style={styles.counterPriceSymbol}>
                {getCurrencySymbol(conversation?.shipment?.currency || 'USD')}
              </Text>
              <Text style={styles.counterPriceValue}>{counterPrice}</Text>
            </View>

            {/* Price Controls */}
            <View style={styles.counterPriceControls}>
              <TouchableOpacity
                style={styles.counterPriceBtn}
                onPress={() => setCounterPrice(p => Math.max(5, p - 5))}
              >
                <Minus size={20} color={colors.textPrimary} />
              </TouchableOpacity>

              <View style={styles.counterSliderTrack}>
                <View style={[
                  styles.counterSliderFill,
                  { width: `${Math.min(100, ((counterPrice - 5) / 95) * 100)}%` }
                ]} />
              </View>

              <TouchableOpacity
                style={styles.counterPriceBtn}
                onPress={() => setCounterPrice(p => Math.min(100, p + 5))}
              >
                <Plus size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.counterPriceRange}>
              <Text style={styles.counterPriceRangeText}>$5</Text>
              <Text style={styles.counterPriceRangeText}>$100</Text>
            </View>

            {/* Buttons */}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowCounterModal(false)}
                disabled={actionLoading}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={handleSubmitCounterOffer}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Text style={styles.modalConfirmText}>Send Offer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

