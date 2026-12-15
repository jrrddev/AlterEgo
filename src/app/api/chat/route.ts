import { NextResponse } from 'next/server';
import { buildPersonaSystemPrompt, personas, PersonaId } from '@/lib/personas';
import { sanitizeReplyText } from '@/lib/replyFormat';
import { models } from '@/lib/models';
import { getVerifiedUser } from '@/lib/auth';
import {
  consumeDailyMessageQuota,
  getMessageQuotaCookieOptions,
  MESSAGE_QUOTA_COOKIE_NAME,
  refundDailyMessageQuota,
  signMessageQuotaDayCookie,
} from '@/lib/quotaReset';
import { checkRateLimit } from '@/lib/rateLimit';
import { supabase } from '@/lib/supabase';

const MAX_CHAT_MESSAGE_LENGTH = 100;
const MAX_OUTPUT_TOKENS = 1024;
const UPSTREAM_TIMEOUT_MS = 25_000;

function isValidPersonaId(value: unknown): value is PersonaId {
  return typeof value === 'string' && Object.hasOwn(personas, value);
}

export async function POST(req: Request) {
  let quotaReservedForUser: string | null = null;
  let reservedDayKey: string | undefined;

  try {
    const verified = await getVerifiedUser();
    if (!verified) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const { session, user } = verified;

    const rateLimit = checkRateLimit(`chat:${session.userId}`, 30, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSec) },
        }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const rawContent = (body as Record<string, unknown>).content;
    const personaId = (body as Record<string, unknown>).personaId;
    const modelId = (body as Record<string, unknown>).modelId;

    if (!rawContent || typeof rawContent !== 'string' || !rawContent.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const userContent = rawContent.trim();
    if (userContent.length > MAX_CHAT_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.` },
        { status: 400 }
      );
    }

    if (!isValidPersonaId(personaId)) {
      return NextResponse.json({ error: 'Invalid persona ID' }, { status: 400 });
    }

    const aiModel =
      typeof modelId === 'string' && Object.hasOwn(models, modelId)
        ? models[modelId]
        : models['server_1'];

    const openRouterKey = process.env.OPENROUTER_API_KEY?.replace(/["'\r\n]/g, '').trim();
    const geminiKey = process.env.geminiAPIKey?.replace(/["'\r\n]/g, '').trim();

    if (aiModel.id === 'server_1' && !openRouterKey) {
      return NextResponse.json({ error: 'AI service is not configured.' }, { status: 500 });
    }
    if (aiModel.id === 'server_2' && !geminiKey) {
      return NextResponse.json({ error: 'AI service is not configured.' }, { status: 500 });
    }

    // Fetch recent chat history before reserving quota
    const { data: history, error: historyErr } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('user_id', session.userId)
      .eq('persona_id', personaId)
      .eq('is_error', false)
      .order('created_at', { ascending: true })
      .limit(20);

    if (historyErr) {
      console.error('Failed to fetch chat history:', historyErr.code);
      return NextResponse.json({ error: 'Failed to load conversation state.' }, { status: 500 });
    }

    const previousMessages = history || [];

    if (previousMessages.length >= 20) {
      return NextResponse.json(
        { error: 'History limit reached. Please clear your chat history to continue.' },
        { status: 403 }
      );
    }

    // Atomically check and reserve 1 daily quota unit before invoking upstream LLM
    const quotaResult = await consumeDailyMessageQuota(session.userId, user);
    if (!quotaResult.allowed) {
      if (quotaResult.raceConflict) {
        return NextResponse.json(
          { error: 'Too many concurrent messages. Please try again in a moment.' },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          error:
            'You have reached your daily message limit. Your quota resets automatically tomorrow.',
        },
        { status: 403 }
      );
    }

    quotaReservedForUser = session.userId;
    reservedDayKey = quotaResult.dayKey;

    const persona = personas[personaId];
    const systemPrompt = buildPersonaSystemPrompt(persona);
    let assistantContent = '';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    const onRequestAbort = () => controller.abort();
    req.signal.addEventListener('abort', onRequestAbort, { once: true });

    try {
      if (aiModel.id === 'server_1') {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openRouterKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'AlterEgo AI',
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: aiModel.modelString,
            temperature: persona.temperature,
            max_tokens: MAX_OUTPUT_TOKENS,
            messages: [
              { role: 'system', content: systemPrompt },
              ...previousMessages,
              { role: 'user', content: userContent },
            ],
          }),
        });

        if (!response.ok) {
          console.warn(`OpenRouter error status=${response.status}`);
          await refundDailyMessageQuota(session.userId, quotaResult.dayKey);
          quotaReservedForUser = null;
          return NextResponse.json(
            {
              error:
                'The AI service is temporarily unavailable. Please try again or switch servers.',
            },
            { status: response.status >= 500 || response.status === 429 ? response.status : 502 }
          );
        }

        const data = await response.json();
        assistantContent = sanitizeReplyText(data.choices?.[0]?.message?.content || '');
        if (!assistantContent) {
          await refundDailyMessageQuota(session.userId, quotaResult.dayKey);
          quotaReservedForUser = null;
          return NextResponse.json(
            { error: 'Provider returned an empty response. Please try again.' },
            { status: 502 }
          );
        }
      } else if (aiModel.id === 'server_2') {
        const geminiMessages = previousMessages.map((msg) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        }));

        geminiMessages.push({ role: 'user', parts: [{ text: userContent }] });

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${aiModel.modelString}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey as string,
            },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemPrompt }],
              },
              contents: geminiMessages,
              generationConfig: {
                temperature: persona.temperature,
                maxOutputTokens: MAX_OUTPUT_TOKENS,
              },
            }),
          }
        );

        if (!response.ok) {
          console.warn(`Gemini error status=${response.status}`);
          await refundDailyMessageQuota(session.userId, quotaResult.dayKey);
          quotaReservedForUser = null;
          return NextResponse.json(
            {
              error:
                'The AI service is temporarily unavailable. Please try again or switch servers.',
            },
            { status: response.status >= 500 || response.status === 429 ? response.status : 502 }
          );
        }

        const data = await response.json();
        assistantContent = sanitizeReplyText(data.candidates?.[0]?.content?.parts?.[0]?.text || '');
        if (!assistantContent) {
          await refundDailyMessageQuota(session.userId, quotaResult.dayKey);
          quotaReservedForUser = null;
          return NextResponse.json(
            { error: 'Provider returned an empty response. Please try again.' },
            { status: 502 }
          );
        }
      }
    } finally {
      clearTimeout(timeoutId);
      req.signal.removeEventListener('abort', onRequestAbort);
    }

    // Persist both turns only after upstream completion
    const { error: insertErr } = await supabase.from('chat_messages').insert([
      {
        user_id: session.userId,
        persona_id: personaId,
        role: 'user',
        content: userContent,
      },
      {
        user_id: session.userId,
        persona_id: personaId,
        role: 'assistant',
        content: assistantContent,
      },
    ]);

    if (insertErr) {
      console.error('Failed to save chat messages:', insertErr.code);
    }

    quotaReservedForUser = null;

    const dayCookieValue = await signMessageQuotaDayCookie(
      session.userId,
      quotaResult.dayKey
    );

    const response = NextResponse.json({
      content: assistantContent,
      usage: { sent: quotaResult.messagesSent, limit: quotaResult.messageLimit },
    });
    response.cookies.set(
      MESSAGE_QUOTA_COOKIE_NAME,
      dayCookieValue,
      getMessageQuotaCookieOptions()
    );
    return response;
  } catch (error: unknown) {
    if (quotaReservedForUser) {
      await refundDailyMessageQuota(quotaReservedForUser, reservedDayKey).catch(() => {});
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      return NextResponse.json(
        { error: 'The AI request timed out. Please try again or switch servers.' },
        { status: 504 }
      );
    }
    console.error('Chat API Error:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const verified = await getVerifiedUser();
  if (!verified) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const personaId = searchParams.get('personaId');

  if (!isValidPersonaId(personaId)) {
    return NextResponse.json({ error: 'Invalid personaId' }, { status: 400 });
  }

  const { data: history } = await supabase
    .from('chat_messages')
    .select('id, role, content, is_error')
    .eq('user_id', verified.session.userId)
    .eq('persona_id', personaId)
    .order('created_at', { ascending: true });

  return NextResponse.json({ messages: history || [] });
}

export async function DELETE(req: Request) {
  const verified = await getVerifiedUser();
  if (!verified) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const personaId = searchParams.get('personaId');

  if (!isValidPersonaId(personaId)) {
    return NextResponse.json({ error: 'Invalid personaId' }, { status: 400 });
  }

  await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', verified.session.userId)
    .eq('persona_id', personaId);

  return NextResponse.json({ success: true });
}
