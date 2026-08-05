'use client';

import { useChatStore } from '@/src/lib/store';
import { Button } from '@/src/components/ui/Button';
import { Plus, Trash2, MessageSquare } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import Link from 'next/link';

export function Sidebar() {
  const { conversations, activeConversationId, setActiveConversation, createConversation, deleteConversation } = useChatStore();

  return (
    <div className="w-64 h-screen bg-muted border-r border-border flex flex-col">
      <div className="p-4">
        <Button onClick={createConversation} className="w-full justify-start gap-2">
          <Plus size={16} /> New Chat
        </Button>
      </div>
      
      <div className="flex-1 overflow-y-auto px-2">
        {conversations.map((conv) => (
          <Link key={conv.id} href={`/chat/${conv.id}`}>
            <div
              onClick={() => setActiveConversation(conv.id)}
              className={cn(
                'group flex items-center justify-between w-full p-2 rounded-lg cursor-pointer mb-1 text-sm text-muted-foreground hover:bg-accent',
                activeConversationId === conv.id && 'bg-accent text-foreground'
              )}
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <MessageSquare size={14} />
                <span className="truncate">{conv.title || 'New Chat'}</span>
              </div>
              <button
                onClick={(e) => { 
                  e.preventDefault();
                  e.stopPropagation();
                  deleteConversation(conv.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
