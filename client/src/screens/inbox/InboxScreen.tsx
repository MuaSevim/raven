import { useState, useCallback, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Package, Check, CheckCheck, MessageCircle, ChevronLeft } from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { api } from '../../utils/api';
import type { Conversation } from '../../types/api';
import { colors, typography, borderRadius } from '../../theme';
import SkeletonLoader from '../../components/home/SkeletonLoader';
import { styles } from './InboxScreen.styles';

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } else if (days === 1) {
    return 'Yesterday';
  } else if (days < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

function ConversationItem({
  conversation,
  currentUserId,
  onPress
}: {
  conversation: Conversation;
  currentUserId: string;
  onPress: () => void;
}) {
  const otherName = `${conversation.otherUser?.firstName || ''} ${conversation.otherUser?.lastName || ''}`.trim() || 'Unknown';
  const isUnread = (conversation.unreadCount || 0) > 0;
  const lastMessagePreview = conversation.lastMessage?.content || 'Start a conversation';
  const isMyMessage = conversation.lastMessage?.sender?.id === currentUserId;

  // Determine if current user is the shipment owner
  const isOwner = conversation.user1Id === currentUserId;

  // Get status indicator
  const getStatusInfo = () => {
    if (conversation.shipment?.status === 'MATCHED') {
      return { label: 'Matched', color: colors.success };
    }
    if (conversation.status === 'PENDING') {
      return isOwner
        ? { label: 'New Offer', color: colors.warning }
        : { label: 'Pending', color: colors.warning };
    }
    if (conversation.status === 'ACTIVE') {
      return { label: 'Active', color: colors.accent };
    }
    return null;
  };

  const statusInfo = getStatusInfo();

  return (
    <TouchableOpacity
      style={[styles.conversationItem, isUnread && styles.conversationItemUnread]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Avatar */}
      <View style={styles.avatarContainer}>
        {conversation.otherUser?.avatar ? (
          <Image source={{ uri: conversation.otherUser?.avatar }} style={styles.avatar} />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {otherName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        {statusInfo && (
          <View style={[styles.statusDot, { backgroundColor: statusInfo.color }]} />
        )}
      </View>

      {/* Content */}
      <View style={styles.conversationContent}>
        <View style={styles.conversationHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Text style={[styles.userName, isUnread && styles.userNameUnread]} numberOfLines={1}>
              {otherName}
            </Text>
          </View>
          <Text style={styles.timeText}>
            {conversation.lastMessage ? formatTime(conversation.lastMessage.createdAt) : ''}
          </Text>
        </View>

        <View style={styles.routeBadge}>
          <Package size={10} color={colors.textTertiary} />
          <Text style={styles.routeText}>
            {conversation.shipment?.originCity || 'Unknown'} → {conversation.shipment?.destCity || 'Unknown'}
          </Text>
          {statusInfo && (
            <View style={[styles.statusBadgeSmall, { backgroundColor: statusInfo.color + '20' }]}>
              <Text style={[styles.statusTextSmall, { color: statusInfo.color }]}>
                {statusInfo.label}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.messageRow}>
          <View style={[styles.messagePreviewContainer, { flexDirection: 'row', alignItems: 'center' }]}>
            {isMyMessage && (
              <>
                <Text style={{ fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary }}>You: </Text>
                {conversation.lastMessage?.status === 'READ' || conversation.lastMessage?.status === 'SEEN' ? (
                  <CheckCheck size={14} color={colors.accent} style={{ marginRight: 4 }} />
                ) : (
                  <Check size={14} color={colors.textTertiary} style={{ marginRight: 4 }} />
                )}
              </>
            )}
            <Text
              style={[styles.lastMessage, isUnread && styles.lastMessageUnread, { flex: 1 }]}
              numberOfLines={1}
            >
              {lastMessagePreview}
            </Text>
          </View>
          {isUnread && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{conversation.unreadCount || 0}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity >
  );
}

export default function InboxScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track if we've ever loaded data (for SWR)
  const hasLoadedOnce = useRef(false);

  const fetchConversations = async (showRefresh = false) => {
    if (!user) return;

    if (showRefresh) setRefreshing(true);
    // Only show loading skeleton on first-ever load
    else if (!hasLoadedOnce.current) setLoading(true);

    setError(null);

    try {
      const data = await api.conversations.getAll();
      setConversations(data.data || []);
      hasLoadedOnce.current = true;
    } catch (err: Error | unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch conversations';
      console.error('Error fetching conversations:', err);
      // Only show error if we have no cached data
      if (!hasLoadedOnce.current) setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchConversations();
    }, [user])
  );

  const handleConversationPress = (conversation: Conversation) => {
    navigation.navigate('Chat', {
      conversationId: conversation.id,
      shipmentId: conversation.shipment?.id,
      recipientId: conversation.otherUser?.id,
      recipientName: `${conversation.otherUser?.firstName || ''} ${conversation.otherUser?.lastName || ''}`.trim(),
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Messages</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.skeletonContainer}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.skeletonItem}>
              <SkeletonLoader width={52} height={52} borderRadius={26} />
              <View style={styles.skeletonContent}>
                <View style={styles.skeletonRow}>
                  <SkeletonLoader width="60%" height={16} />
                  <SkeletonLoader width={40} height={12} />
                </View>
                <SkeletonLoader width="40%" height={12} />
                <SkeletonLoader width="80%" height={14} />
              </View>
            </View>
          ))}
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <MessageCircle size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.centerContainer}>
          <MessageCircle size={64} color={colors.textTertiary} />
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptySubtext}>
            Start a conversation by contacting a sender about their shipment
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ConversationItem
              conversation={item}
              currentUserId={user?.uid || ''}
              onPress={() => handleConversationPress(item)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchConversations(true)}
              tintColor={colors.textPrimary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}
