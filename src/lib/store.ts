'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type { Message, Conversation } from '@/src/lib/types';
import { DEFAULT_AGENT_PROMPT, saveAgentPrompt } from '@/src/config/agentPrompt';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isStreaming: boolean;
  agentPrompt: string;
  
  createConversation: () => string;
  setActiveConversation: (id: string) => void;
  addMessage: (conversationId: string, message: Message) => void;
  updateLastMessage: (conversationId: string, content: string) => void;
  appendToLastMessage: (conversationId: string, chunk: string) => void;
  updateConversationTitle: (conversationId: string, title: string) => void;
  setIsStreaming: (status: boolean) => void;
  deleteConversation: (id: string) => void;
  setAgentPrompt: (prompt: string) => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      conversations: [],
      activeConversationId: null,
      isStreaming: false,
      agentPrompt: DEFAULT_AGENT_PROMPT,

      createConversation: () => {
        const id = uuidv4();
        const newConv: Conversation = {
          id,
          title: 'New Conversation',
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((state) => ({
          conversations: [newConv, ...state.conversations],
          activeConversationId: id,
        }));
        return id;
      },

      setActiveConversation: (id) => set({ activeConversationId: id }),

      addMessage: (cid, msg) => set((state) => ({
        conversations: state.conversations.map(c => 
          c.id === cid ? { ...c, messages: [...c.messages, msg], updatedAt: Date.now() } : c
        )
      })),

      updateLastMessage: (cid, content) => set((state) => ({
        conversations: state.conversations.map(c => {
          if (c.id !== cid) return c;
          const msgs = [...c.messages];
          const lastIdx = msgs.length - 1;
          if (lastIdx >= 0) {
            msgs[lastIdx] = { ...msgs[lastIdx], content };
          }
          return { ...c, messages: msgs };
        })
      })),

      appendToLastMessage: (cid, chunk) => set((state) => ({
        conversations: state.conversations.map(c => {
          if (c.id !== cid) return c;
          const msgs = [...c.messages];
          const lastIdx = msgs.length - 1;
          if (lastIdx >= 0) {
            const lastMessage = msgs[lastIdx];
            msgs[lastIdx] = {
              ...lastMessage,
              content: `${lastMessage.content}${chunk}`,
            };
          }
          return { ...c, messages: msgs };
        })
      })),

      updateConversationTitle: (cid, title) => set((state) => ({
        conversations: state.conversations.map((c) =>
          c.id === cid ? { ...c, title, updatedAt: Date.now() } : c
        ),
      })),

      setAgentPrompt: (prompt) => {
        try {
          // eslint-disable-next-line no-console
          console.log('Saving agent prompt:', prompt);
        } catch {}
        saveAgentPrompt(prompt);
        set({ agentPrompt: prompt });
      },

      setIsStreaming: (status) => set({ isStreaming: status }),

      deleteConversation: (id) => set((state) => ({
        conversations: state.conversations.filter(c => c.id !== id),
        activeConversationId: state.activeConversationId === id ? null : state.activeConversationId
      })),
    }),
    { name: 'ai-chat-storage' }
  )
);
