import type { Message } from "@/src/lib/types";

interface StreamOptions {
  userInstructions?: string;
}

interface StreamCallbacks {
  onChunk: (chunk: string) => void;
  onDone?: () => void;
  onError?: (message: string) => void;
}

export async function streamAIResponse(
  messages: Message[],
  callbacks: StreamCallbacks,
  options?: StreamOptions
) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages,
      userInstructions: options?.userInstructions,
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

    const segments = buffer.split('\n\n');
    buffer = segments.pop() ?? '';

    for (const segment of segments) {
      const line = segment.trim();
      if (!line.startsWith('data:')) continue;

      const payload = line.slice('data:'.length).trim();
      if (!payload) continue;

      let event: { type: string; text?: string; message?: string };
      try {
        event = JSON.parse(payload);
      } catch {
        continue;
      }

      if (event.type === 'chunk' && event.text) {
        callbacks.onChunk(event.text);
      } else if (event.type === 'done') {
        callbacks.onDone?.();
        return;
      } else if (event.type === 'error') {
        callbacks.onError?.(event.message ?? 'Stream failed.');
        return;
      }
    }
  }
}
