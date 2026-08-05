'use client';

import { useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useChatStore } from '@/src/lib/store';
import { streamAIResponse } from '@/src/lib/services';
import { evaluateMessagesForSafety } from '@/src/lib/safety';
import type { Message } from '@/src/lib/types';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;
const recentMessageTimestamps = new Map<string, number[]>();

function allowedByRateLimit(conversationId: string) {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = recentMessageTimestamps.get(conversationId) ?? [];
  const recent = timestamps.filter((t) => t > windowStart);

  if (recent.length >= RATE_LIMIT_MAX) {
    recentMessageTimestamps.set(conversationId, recent);
    return false;
  }

  recent.push(now);
  recentMessageTimestamps.set(conversationId, recent);
  return true;
}

const DEFAULT_REFUSAL_TEXT = "I'm sorry, I can't assist with that request. I can help with safe, legal alternatives or provide information about support resources.";

export function useAgent() {
  const {
    conversations,
    activeConversationId,
    isStreaming,
    addMessage,
    appendToLastMessage,
    updateLastMessage,
    setIsStreaming,
    createConversation,
    updateConversationTitle,
    agentPrompt,
    setAgentPrompt,
  } = useChatStore();

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  const handleSendMessage = useCallback(
    async (content: string) => {
      let currentCid = activeConversationId;

      if (!currentCid) {
        currentCid = createConversation();
      }

      const conversationBeforeSend = useChatStore.getState().conversations.find(
        (c) => c.id === currentCid
      );

      const userMsg: Message = {
        id: uuidv4(),
        role: 'user',
        content,
        timestamp: Date.now(),
      };
      const shouldSetTitle = (conversationBeforeSend?.messages?.length ?? 0) === 0;
      addMessage(currentCid, userMsg);

      if (shouldSetTitle) {
        const normalizedTitle = content.trim().replace(/\s+/g, ' ').slice(0, 20);
        updateConversationTitle(currentCid, normalizedTitle || 'New Conversation');
      }

      const messagesToSend = [
        ...(conversationBeforeSend?.messages || []),
        userMsg,
      ];

      const safety = evaluateMessagesForSafety([
        { role: userMsg.role, content: userMsg.content },
      ]);

      if (safety.blocked) {
        addMessage(currentCid, {
          id: uuidv4(),
          role: 'assistant',
          content: safety.refusalText || DEFAULT_REFUSAL_TEXT,
          timestamp: Date.now(),
        });
        return;
      }

      if (!allowedByRateLimit(currentCid)) {
        addMessage(currentCid, {
          id: uuidv4(),
          role: 'assistant',
          content: 'You are sending messages too quickly. Please wait a moment before trying again.',
          timestamp: Date.now(),
        });
        return;
      }

      const aiMsgId = uuidv4();
      const aiMsg: Message = {
        id: aiMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        isLoading: true,
      };
      addMessage(currentCid, aiMsg);

      setIsStreaming(true);

      try {
        const options = {
          systemPrompt: agentPrompt,
        };

        try {
          // eslint-disable-next-line no-console
          console.log('AI options:', options);
          // eslint-disable-next-line no-console
          console.log('Sending messages to AI (conversation):', currentCid, messagesToSend.map((m) => ({ role: m.role, len: m.content?.length ?? 0 })));
        } catch {}

        await streamAIResponse(
          messagesToSend,
          (chunk) => {
            appendToLastMessage(currentCid, chunk);
          },
          options
        );
      } catch (error) {
        console.error('Chat error:', error);
        updateLastMessage(
          currentCid,
          'Sorry, I encountered an error processing your request. Please try again later.'
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [
      activeConversationId,
      createConversation,
      addMessage,
      updateConversationTitle,
      appendToLastMessage,
      updateLastMessage,
      setIsStreaming,
      agentPrompt,
    ]
  );

  return {
    activeConversation,
    handleSendMessage,
    isStreaming,
    agentPrompt,
    setAgentPrompt,
  };
}
