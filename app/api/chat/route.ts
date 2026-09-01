import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import type { Message } from '@/src/lib/types';
import { evaluateMessagesForSafety, validateAgentPromptEdit } from '@/src/lib/safety';
import { DEFAULT_AGENT_PROMPT, GUARDRAILS_PREAMBLE } from '@/src/config/agentPrompt';

const RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const RATE_LIMIT_MAX = 10;
const ipRequestLog = new Map<string, number[]>();

function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }

  return 'unknown';
}

function sseEncode(event: Record<string, unknown>) {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.warn('Gemini API key not found. Set GEMINI_API_KEY.');
}

const ai = new GoogleGenAI({ apiKey: apiKey ?? '' });

export async function POST(request: NextRequest) {
  const ip = getClientIp(request) || 'unknown';
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = ipRequestLog.get(ip) ?? [];
  const recent = timestamps.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= RATE_LIMIT_MAX) {
    return NextResponse.json(
      {
        error: 'Rate limit exceeded: maximum 10 questions per IP in 24 hours.',
      },
      { status: 429 }
    );
  }

  recent.push(now);
  ipRequestLog.set(ip, recent);

  let body: { messages?: Message[]; userInstructions?: string };

  try {
    body = await request.json();
  } catch (error) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!Array.isArray(body.messages)) {
    return NextResponse.json({ error: 'Missing messages array' }, { status: 400 });
  }

  const safety = evaluateMessagesForSafety(
    body.messages.map((msg) => ({ role: msg.role, content: msg.content }))
  );

  if (safety.blocked) {
    return NextResponse.json(
      { error: safety.refusalText ?? 'Request blocked by content safety rules.', issues: safety.issues },
      { status: 400 }
    );
  }

  const userInstructions = typeof body.userInstructions === 'string' ? body.userInstructions.trim() : '';

  const promptCheck = validateAgentPromptEdit('', userInstructions);

  if (!promptCheck.valid) {
    return NextResponse.json(
      { error: 'Instructions rejected by validation.', issues: promptCheck.errors },
      { status: 400 }
    );
  }

  if (!apiKey) {
    return NextResponse.json({ error: 'Server configuration error: missing Gemini API key.' }, { status: 500 });
  }

  const effectiveSystemInstruction = userInstructions
    ? `${GUARDRAILS_PREAMBLE}\n\n${DEFAULT_AGENT_PROMPT}\n\n${userInstructions}`
    : `${GUARDRAILS_PREAMBLE}\n\n${DEFAULT_AGENT_PROMPT}`;

  const contents = [
    effectiveSystemInstruction,
    ...body.messages.map((msg) => msg.content || ''),
  ];

  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      config: {
        systemInstruction: effectiveSystemInstruction,
      },
      contents,
    });

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of responseStream) {
            const text = chunk.text ?? '';
            if (text) {
              controller.enqueue(sseEncode({ type: 'chunk', text }));
            }
          }
          controller.enqueue(sseEncode({ type: 'done' }));
          controller.close();
        } catch (error) {
          controller.enqueue(sseEncode({ type: 'error', message: 'Stream failed. Please try again.' }));
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Server chat error:', error);
    return NextResponse.json({ error: 'Failed to generate AI response' }, { status: 500 });
  }
}
