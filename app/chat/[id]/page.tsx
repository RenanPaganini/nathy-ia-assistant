import ChatView from '@/src/components/chat/ChatView';

interface ChatPageProps {
  params: {
    id: string;
  };
}

export default function ChatConversationPage({ params }: ChatPageProps) {
  return <ChatView conversationId={params.id} />;
}
