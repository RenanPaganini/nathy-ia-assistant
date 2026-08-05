'use client';

import Link from 'next/link';
import { Button } from '@/src/components/ui/Button';
import { Bot } from 'lucide-react';

export default function Landing() {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <div className="space-y-6 text-center max-w-2xl">
        <div className="flex justify-center">
          <div className="rounded-full bg-primary/10 p-4">
            <Bot size={48} className="text-primary" />
          </div>
        </div>
        
        <h1 className="text-4xl font-bold tracking-tight">Nathy AI Assistant</h1>
        
        <p className="text-xl text-muted-foreground">
          Your intelligent chat companion powered by Google Gemini. Start a conversation and get instant, helpful responses.
          </p>
          <b>This project is just a demonstration, so its usage is quite limited.</b>
        
        
        <div className="flex gap-4 justify-center pt-6">
          <Link href="/chat">
            <Button size="lg">
              Start Chatting
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
