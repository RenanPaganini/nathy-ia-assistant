'use client';

import type { Message } from '@/src/lib/types';
import { Copy } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { cn } from '@/src/lib/utils';

interface MessageBubbleProps {
  message: Message;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
  };

  return (
    <div className={cn('flex flex-col mb-4', isUser ? 'items-end' : 'items-start')}>
      <div className="flex items-center gap-2 mb-1 px-1">
        <Badge className={isUser ? 'bg-primary text-white' : 'bg-muted text-foreground'}>
          {isUser ? 'You' : 'Nathy AI'}
        </Badge>
      </div>
      
      <div className={cn(
        'max-w-[80%] rounded-2xl px-4 py-3 text-sm break-words whitespace-pre-wrap',
        isUser 
          ? 'bg-primary text-white rounded-br-md'
          : 'bg-muted text-foreground rounded-bl-md'
      )}>
        {message.content}
        {!isUser && message.content.length > 0 && (
          <div className="flex gap-2 mt-2 pt-2">
            <button onClick={handleCopy} className="p-1 hover:bg-foreground/10 rounded">
              <Copy size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
