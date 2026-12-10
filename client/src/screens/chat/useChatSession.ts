import { useState, useRef, useCallback, useEffect } from 'react';

import { api } from '../../utils/api';
import { chatService, FirestoreMessage } from '../../services/chatService';
import type { ConversationDetailResponse } from '../../types/api';

import { Alert } from '../../components/ui/Dialog';
export interface ChatParams {
  conversationId?: string;
  shipmentId: string;
  recipientId: string;
  recipientName?: string;
}

/** Map a Postgres message row to the shape the chat list renders. */
function toFirestoreMessage(m: any): FirestoreMessage {
  return {
    id: m.id,
    senderId: m.senderId,
    text: m.content,
    type: (m.type as any) || 'TEXT',
    mediaUrl: null,
    location: null,
    status: (m.status as 'SENT' | 'READ') || 'SENT',
    createdAt: new Date(m.createdAt),
  };
}

/**
 * Loads the conversation (Postgres) and keeps its messages live (Firestore).
 * Falls back to the Postgres copy if Firestore is slow or unavailable.
 */
export function useChatSession(params: ChatParams, userId?: string) {
  const [conversation, setConversation] = useState<ConversationDetailResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [messages, setMessages] = useState<FirestoreMessage[]>([]);
  const [messagesReady, setMessagesReady] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const messagesReadyRef = useRef(false);

  const fetchConversationMeta = useCallback(async () => {
    if (!userId) return;
    try {
      let data;
      if (params.conversationId) {
        data = await api.conversations.getById(params.conversationId);
      } else {
        // Reuse an existing conversation for this shipment before creating one
        try {
          const all = await api.conversations.getAll();
          const existing = (all.data || []).find(
            (c: any) => c.shipmentId === params.shipmentId || c.shipment?.id === params.shipmentId
          );
          if (existing) data = await api.conversations.getById(existing.id);
        } catch {}

        if (!data) {
          data = await api.conversations.create({
            shipmentId: params.shipmentId,
            recipientId: params.recipientId,
          });
        }
      }
      setConversation(data);

      // Seed from Postgres so the chat isn't blank while Firestore connects
      const msgs = data?.messages;
      if (Array.isArray(msgs) && msgs.length > 0) {
        setMessages(msgs.map(toFirestoreMessage));
        setMessagesReady(true);
      }
    } catch (err: Error | unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load conversation';
      console.error('Error loading conversation:', err);
      Alert.alert('Error', errorMessage);
    } finally {
      setMetaLoading(false);
    }
  }, [userId, params.conversationId, params.shipmentId, params.recipientId]);

  // Once on mount (not on every focus)
  useEffect(() => {
    fetchConversationMeta();
  }, []);

  // Live messages once we know the conversation id
  useEffect(() => {
    const convoId = conversation?.id;
    if (!convoId) return;

    const markReady = () => {
      messagesReadyRef.current = true;
      setMessagesReady(true);
    };

    // If Firestore hasn't answered in 3s, show what we have
    const fallbackTimer = setTimeout(() => {
      if (!messagesReadyRef.current) markReady();
    }, 3000);

    const unsubscribe = chatService.subscribeToMessages(
      convoId,
      (firestoreMsgs) => {
        clearTimeout(fallbackTimer);

        if (firestoreMsgs.length === 0 && !messagesReadyRef.current) {
          // Firestore empty: seed from Postgres (e.g. the initial offer message)
          const pgMessages = conversation?.messages || [];
          if (pgMessages.length > 0) setMessages(pgMessages.map(toFirestoreMessage));
        } else {
          // Merge: keep optimistic messages that aren't in the snapshot yet
          setMessages((prev) => {
            const optimistic = prev.filter(
              (m) =>
                m.id.startsWith('optimistic_') &&
                !firestoreMsgs.some((fm) => fm.text === m.text && fm.senderId === m.senderId)
            );
            return [...firestoreMsgs, ...optimistic];
          });
        }
        setFirestoreError(null);
        markReady();
      },
      (error) => {
        console.error('Firestore listener error:', error);
        clearTimeout(fallbackTimer);
        setFirestoreError('Real-time chat unavailable');
        setMessages((conversation?.messages || []).map(toFirestoreMessage));
        markReady();
      }
    );

    return () => {
      clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [conversation?.id]);

  // Mark as read
  useEffect(() => {
    if (!userId || !conversation?.id) return;
    api.conversations.markAsRead(conversation.id).catch(() => {});
  }, [userId, conversation?.id]);

  return {
    conversation,
    metaLoading,
    messages,
    setMessages,
    messagesReady,
    firestoreError,
    fetchConversationMeta,
  };
}
