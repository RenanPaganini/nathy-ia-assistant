'use client';

import { useEffect, useRef, useState } from 'react';
import { useAgent } from '@/src/hooks/useAgent';
import { MessageBubble } from '@/src/components/chat/MessageBubble';
import { ChatInput } from '@/src/components/chat/ChatInput';
import { TypingIndicator } from '@/src/components/chat/TypingIndicator';
import { Button } from '@/src/components/ui/Button';
import { useChatStore } from '@/src/lib/store';
import { validateAgentPromptEdit } from '@/src/lib/safety';

interface ChatViewProps {
  conversationId?: string;
}

export default function ChatView({ conversationId }: ChatViewProps) {
  const {
    activeConversation,
    handleSendMessage,
    isStreaming,
    userInstructions,
    setUserInstructions,
  } = useAgent();
  const setActiveConversation = useChatStore((state) => state.setActiveConversation);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [editorValue, setEditorValue] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);

  useEffect(() => {
    if (editingPrompt) {
      setEditorValue(userInstructions);
      setValidationErrors([]);
      setValidationWarnings([]);
    }
  }, [editingPrompt, userInstructions]);

  useEffect(() => {
    if (conversationId) {
      setActiveConversation(conversationId);
    }
  }, [conversationId, setActiveConversation]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeConversation?.messages, isStreaming]);

  const togglePromptEditor = () => setEditingPrompt((s) => !s);
  const handleClearInstructions = () => {
    setUserInstructions('');
    setEditorValue('');
    setValidationErrors([]);
    setValidationWarnings([]);
  };

  const handleSaveInstructions = () => {
    const { valid, errors, warnings } = validateAgentPromptEdit('', editorValue);
    setValidationErrors(errors);
    setValidationWarnings(warnings);

    if (!valid) {
      return;
    }

    setUserInstructions(editorValue);
    setEditingPrompt(false);
  };

  return (
    <div className="flex flex-1 flex-col h-full">
      <header className="border-b border-border p-4 flex items-center justify-between">
        <h2 className="font-semibold text-lg">Chat</h2>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={togglePromptEditor}>
            {editingPrompt ? 'Close' : 'Customize Assistant'}
          </Button>
        </div>
      </header>

      {editingPrompt && (
        <div className="p-4 border-b border-border bg-muted">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-3">
            <p className="text-sm font-medium text-foreground">Additional instructions</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handleClearInstructions}>
                Clear
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveInstructions}>
                Save
              </Button>
            </div>
          </div>

          <textarea
            value={editorValue}
            onChange={(e) => setEditorValue(e.target.value)}
            placeholder="Add extra instructions for the assistant (optional)"
            className="w-full min-h-[140px] p-2 rounded border border-border bg-background text-foreground"
          />

          {validationErrors.length > 0 && (
            <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-red-800">
              <p className="font-semibold">Prompt validation failed:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                {validationErrors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          {validationWarnings.length > 0 && (
            <div className="mt-3 rounded border border-yellow-300 bg-yellow-50 p-3 text-yellow-900">
              <p className="font-semibold">Warnings:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                {validationWarnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {!activeConversation?.messages.length && (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <p>Send a message to start chatting</p>
          </div>
        )}

        {activeConversation?.messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {isStreaming && <TypingIndicator />}
      </div>

      <ChatInput onSend={handleSendMessage} disabled={isStreaming} />
    </div>
  );
}
