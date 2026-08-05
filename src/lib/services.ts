import type { Message } from "@/src/lib/types";

interface StreamOptions {
  systemPrompt?: string;
}

export async function streamAIResponse(
  messages: Message[],
  onChunk: (chunk: string) => void,
  options?: StreamOptions
) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages,
      systemPrompt: options?.systemPrompt,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || 'Failed to fetch AI response');
  }

  if (!response.body) {
    throw new Error('Response body is null');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const text = buffer;
    buffer = '';

    if (text) {
      onChunk(text);
    }
  }
}
