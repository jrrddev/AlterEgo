import { NextResponse } from 'next/server';
import { getVerifiedUser } from '@/lib/auth';
import { personas, type PersonaId } from '@/lib/personas';
import {
  AI_VOICE_UNLOCKED,
  buildPersonaTtsPrompt,
  chunkTextForGroqOrpheus,
  isValidAiVoiceName,
  isValidGroqVoiceId,
  personaVoiceProfiles,
  prepareTextForSpeech,
} from '@/lib/personaVoices';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  consumeVoiceV1Quota,
  getVoiceQuotaCookieOptions,
  refundVoiceV1Quota,
  VOICE_QUOTA_COOKIE_NAME,
  type VoiceQuota,
} from '@/lib/voiceQuota';

const GROQ_TTS_URL = 'https://api.groq.com/openai/v1/audio/speech';
const GROQ_TTS_MODEL = 'canopylabs/orpheus-v1-english';

const GEMINI_TTS_MODELS = [
  { id: 'gemini-2.5-flash-preview-tts', supportsStylePrompt: true },
  { id: 'gemini-3.1-flash-tts-preview', supportsStylePrompt: true },
  { id: 'gemini-3.8-flash-tts', supportsStylePrompt: false },
] as const;

const REQUEST_TIMEOUT_MS = 18_000;
const MAX_RAW_TTS_TEXT_LENGTH = 2000;
const MAX_GROQ_CHUNKS = 6;

function parsePcmMimeParams(mimeType: string): { sampleRate: number; channels: number } {
  const rateMatch = mimeType.match(/rate=(\d+)/i);
  const channelsMatch = mimeType.match(/channels=(\d+)/i);
  const sampleRate = rateMatch ? Number.parseInt(rateMatch[1], 10) : 24000;
  const channels = channelsMatch ? Number.parseInt(channelsMatch[1], 10) : 1;

  return {
    sampleRate: Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 24000,
    channels: Number.isFinite(channels) && channels > 0 ? channels : 1,
  };
}

/**
 * Wraps raw little-endian signed PCM bytes in a standard 44-byte RIFF/WAVE header.
 */
function pcmToWavBuffer(
  pcmData: Buffer,
  sampleRate: number,
  channels: number,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

function toWavBuffer(base64Data: string, mimeType: string): Buffer {
  const rawBuffer = Buffer.from(base64Data, 'base64');
  const normalizedMime = mimeType.toLowerCase();

  if (normalizedMime.includes('wav')) {
    return rawBuffer;
  }

  const { sampleRate, channels } = parsePcmMimeParams(normalizedMime);
  return pcmToWavBuffer(rawBuffer, sampleRate, channels, 16);
}

interface ParsedWav {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  pcmData: Buffer;
}

function parseWavBuffer(wav: Buffer): ParsedWav | null {
  if (wav.length < 44) return null;
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let pcmData: Buffer | null = null;

  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(wav.length, dataStart + chunkSize);

    if (chunkId === 'fmt ' && dataEnd - dataStart >= 16) {
      channels = wav.readUInt16LE(dataStart + 2);
      sampleRate = wav.readUInt32LE(dataStart + 4);
      bitsPerSample = wav.readUInt16LE(dataStart + 14);
    } else if (chunkId === 'data') {
      pcmData = wav.subarray(dataStart, dataEnd);
    }

    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  if (!pcmData) return null;
  return { sampleRate, channels, bitsPerSample, pcmData };
}

function stitchWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 1) return buffers[0];

  const parsedChunks = buffers
    .map(parseWavBuffer)
    .filter((item): item is ParsedWav => item !== null && item.pcmData.length > 0);

  if (parsedChunks.length === 0) {
    return buffers[0];
  }

  const first = parsedChunks[0];
  const combinedPcm = Buffer.concat(parsedChunks.map((c) => c.pcmData));
  return pcmToWavBuffer(
    combinedPcm,
    first.sampleRate,
    first.channels,
    first.bitsPerSample
  );
}

async function synthesizeWithGroq(
  req: Request,
  userId: string,
  userRecord: Record<string, unknown>,
  reservedQuota: VoiceQuota,
  cookieValue: string,
  spokenText: string,
  personaId: PersonaId,
  requestedVoiceName: unknown
): Promise<NextResponse> {
  const groqKey = (process.env.groq || process.env.GROQ_API_KEY)
    ?.replace(/["'\r\n]/g, '')
    .trim();

  if (!groqKey) {
    const refunded = await refundVoiceV1Quota(userId, userRecord);
    return NextResponse.json(
      {
        error: 'Voice V1 is currently unavailable. Playing with Device Voice instead.',
        code: 'voice_v1_unavailable',
        voiceQuota: refunded,
      },
      { status: 503 }
    );
  }

  const profile = personaVoiceProfiles[personaId];
  const selectedVoice = isValidGroqVoiceId(requestedVoiceName)
    ? requestedVoiceName
    : profile.groqVoiceId;

  const chunks = chunkTextForGroqOrpheus(spokenText, personaId).slice(0, MAX_GROQ_CHUNKS);
  const wavBuffers: Buffer[] = [];

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const onRequestAbort = () => controller.abort();
    req.signal.addEventListener('abort', onRequestAbort, { once: true });

    try {
      const response = await fetch(GROQ_TTS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: GROQ_TTS_MODEL,
          voice: selectedVoice,
          input: chunk,
          response_format: 'wav',
        }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => null);
        const errCode = errPayload?.error?.code;
        const refunded = await refundVoiceV1Quota(userId, userRecord);

        if (errCode === 'model_terms_required') {
          console.warn('Groq Orpheus TTS model terms acceptance required in API console.');
          return NextResponse.json(
            {
              error:
                'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
              code: 'voice_v1_unavailable',
              voiceQuota: refunded,
            },
            { status: 503 }
          );
        }
        if (response.status === 429) {
          return NextResponse.json(
            {
              error:
                'Voice V1 is temporarily at its service limit. Playing with Device Voice instead — please try again shortly.',
              code: 'voice_v1_rate_limited',
              voiceQuota: refunded,
            },
            { status: 429 }
          );
        }
        console.warn(`Groq TTS failed with status ${response.status}`);
        return NextResponse.json(
          {
            error:
              'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
            code: 'voice_v1_unavailable',
            voiceQuota: refunded,
          },
          { status: response.status >= 500 ? 502 : response.status }
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        const refunded = await refundVoiceV1Quota(userId, userRecord);
        return NextResponse.json(
          {
            error:
              'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
            code: 'voice_v1_unavailable',
            voiceQuota: refunded,
          },
          { status: 502 }
        );
      }

      wavBuffers.push(Buffer.from(arrayBuffer));
    } catch (err) {
      await refundVoiceV1Quota(userId, userRecord);
      if (req.signal.aborted) {
        return new NextResponse(null, { status: 499 });
      }
      console.warn('Groq TTS request error:', err instanceof Error ? err.message : 'Unknown');
      return NextResponse.json(
        {
          error:
            'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
          code: 'voice_v1_unavailable',
          voiceQuota: reservedQuota,
        },
        { status: 502 }
      );
    } finally {
      clearTimeout(timeoutId);
      req.signal.removeEventListener('abort', onRequestAbort);
    }
  }

  const finalWav = stitchWavBuffers(wavBuffers);
  const res = new NextResponse(new Uint8Array(finalWav), {
    status: 200,
    headers: {
      'Content-Type': 'audio/wav',
      'Cache-Control': 'private, max-age=3600',
      'X-TTS-Provider': 'groq',
      'X-TTS-Voice': selectedVoice,
      'X-Voice-V1-Used': String(reservedQuota.used),
      'X-Voice-V1-Limit': String(reservedQuota.limit),
    },
  });
  if (cookieValue) {
    res.cookies.set(
      VOICE_QUOTA_COOKIE_NAME,
      cookieValue,
      getVoiceQuotaCookieOptions()
    );
  }
  return res;
}

async function synthesizeWithGemini(
  req: Request,
  userId: string,
  userRecord: Record<string, unknown>,
  reservedQuota: VoiceQuota,
  cookieValue: string,
  spokenText: string,
  personaId: PersonaId,
  requestedVoiceName: unknown
): Promise<NextResponse> {
  const geminiKey = process.env.geminiAPIKey?.replace(/["'\r\n]/g, '').trim();
  if (!geminiKey) {
    await refundVoiceV1Quota(userId, userRecord);
    return NextResponse.json(
      { error: 'Voice service is not configured.' },
      { status: 503 }
    );
  }

  const profile = personaVoiceProfiles[personaId];
  const selectedVoice = isValidAiVoiceName(requestedVoiceName)
    ? requestedVoiceName
    : profile.aiVoiceName;
  const styledPrompt = buildPersonaTtsPrompt(spokenText, personaId);

  for (const model of GEMINI_TTS_MODELS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const onRequestAbort = () => controller.abort();
    req.signal.addEventListener('abort', onRequestAbort, { once: true });

    const modelText = model.supportsStylePrompt ? styledPrompt : spokenText;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: modelText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: selectedVoice,
                  },
                },
              },
            },
          }),
        }
      );

      if (!response.ok) {
        console.warn(`TTS model ${model.id} failed with status ${response.status}`);
        continue;
      }

      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const audioPart = Array.isArray(parts)
        ? parts.find((part: { inlineData?: { data?: string; mimeType?: string } }) =>
            Boolean(part?.inlineData?.data)
          )
        : null;

      const base64Audio = audioPart?.inlineData?.data;
      const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';

      if (!base64Audio) {
        console.warn(`TTS model ${model.id} returned empty audio`);
        continue;
      }

      const wavBuffer = toWavBuffer(base64Audio, mimeType);
      const res = new NextResponse(new Uint8Array(wavBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Cache-Control': 'private, max-age=3600',
          'X-TTS-Provider': 'gemini',
          'X-TTS-Voice': selectedVoice,
          'X-Voice-V1-Used': String(reservedQuota.used),
          'X-Voice-V1-Limit': String(reservedQuota.limit),
        },
      });
      if (cookieValue) {
        res.cookies.set(
          VOICE_QUOTA_COOKIE_NAME,
          cookieValue,
          getVoiceQuotaCookieOptions()
        );
      }
      return res;
    } catch (err) {
      if (req.signal.aborted) {
        await refundVoiceV1Quota(userId, userRecord);
        return new NextResponse(null, { status: 499 });
      }
      console.warn(`TTS model ${model.id} error:`, err instanceof Error ? err.message : 'Unknown');
    } finally {
      clearTimeout(timeoutId);
      req.signal.removeEventListener('abort', onRequestAbort);
    }
  }

  await refundVoiceV1Quota(userId, userRecord);
  return NextResponse.json(
    { error: 'Unable to generate voice audio right now.' },
    { status: 502 }
  );
}

export async function POST(req: Request) {
  try {
    const verified = await getVerifiedUser();
    if (!verified) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { session, user } = verified;
    const isAdmin = user.role === 'admin';

    const rateLimit = checkRateLimit(`tts:${session.userId}`, 20, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many voice requests. Please try again shortly.' },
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

    const rawText = typeof body.text === 'string' ? body.text : '';
    const personaIdRaw = typeof body.personaId === 'string' ? body.personaId : '';
    const provider = body.provider === 'gemini' ? 'gemini' : 'groq';
    const requestedVoiceName = body.voiceName;

    if (!personaIdRaw || !Object.hasOwn(personas, personaIdRaw)) {
      return NextResponse.json({ error: 'Invalid persona ID' }, { status: 400 });
    }

    if (rawText.length > MAX_RAW_TTS_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Speech text must be ${MAX_RAW_TTS_TEXT_LENGTH} characters or fewer.` },
        { status: 400 }
      );
    }

    if (provider === 'gemini' && !AI_VOICE_UNLOCKED) {
      return NextResponse.json(
        { error: 'Gemini Studio Voice is currently locked.' },
        { status: 403 }
      );
    }

    const personaId = personaIdRaw as PersonaId;
    const spokenText = prepareTextForSpeech(rawText);
    if (!spokenText) {
      return NextResponse.json({ error: 'Speech text is required' }, { status: 400 });
    }

    const quotaReservation = await consumeVoiceV1Quota(session.userId, user, isAdmin);
    if (!quotaReservation.allowed) {
      return NextResponse.json(
        {
          error: `You have used all ${quotaReservation.quota.limit} Voice V1 plays for today. Playing with Device Voice instead until your daily reset.`,
          code: 'voice_v1_quota_exceeded',
          voiceQuota: quotaReservation.quota,
        },
        { status: 429 }
      );
    }

    if (provider === 'gemini') {
      return await synthesizeWithGemini(
        req,
        session.userId,
        user,
        quotaReservation.quota,
        quotaReservation.cookieValue,
        spokenText,
        personaId,
        requestedVoiceName
      );
    }

    return await synthesizeWithGroq(
      req,
      session.userId,
      user,
      quotaReservation.quota,
      quotaReservation.cookieValue,
      spokenText,
      personaId,
      requestedVoiceName
    );
  } catch (error) {
    console.error('TTS API Error:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
