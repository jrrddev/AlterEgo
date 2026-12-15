import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { personas, type PersonaId } from '@/lib/personas';
import {
  AI_VOICE_UNLOCKED,
  buildPersonaTtsPrompt,
  isValidAiVoiceName,
  personaVoiceProfiles,
  prepareTextForSpeech,
} from '@/lib/personaVoices';
import { promptScenarios } from '@/components/home/personaShowcaseData';

const TTS_MODELS = [
  { id: 'gemini-2.5-flash-preview-tts', supportsStylePrompt: true },
  { id: 'gemini-3.1-flash-tts-preview', supportsStylePrompt: true },
  { id: 'gemini-3.8-flash-tts', supportsStylePrompt: false },
] as const;

const REQUEST_TIMEOUT_MS = 18_000;

function isDemoScenarioText(personaId: PersonaId, rawText: string): boolean {
  const normalized = rawText.trim();
  return promptScenarios.some(
    (scenario) => scenario.replies[personaId]?.trim() === normalized
  );
}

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
 * Wraps raw 16-bit little-endian signed PCM bytes in a standard 44-byte RIFF/WAVE header.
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
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // PCM format tag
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

export async function POST(req: Request) {
  try {
    if (!AI_VOICE_UNLOCKED) {
      return NextResponse.json(
        { error: 'Realistic AI voice is currently locked.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const rawText = typeof body.text === 'string' ? body.text : '';
    const personaIdRaw = typeof body.personaId === 'string' ? body.personaId : '';
    const requestedVoiceName = body.voiceName;

    if (!personaIdRaw || !(personaIdRaw in personas)) {
      return NextResponse.json({ error: 'Invalid persona ID' }, { status: 400 });
    }

    const personaId = personaIdRaw as PersonaId;
    const session = await getSession();
    if (!session && !isDemoScenarioText(personaId, rawText)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const spokenText = prepareTextForSpeech(rawText);
    if (!spokenText) {
      return NextResponse.json({ error: 'Speech text is required' }, { status: 400 });
    }

    const geminiKey = process.env.geminiAPIKey?.replace(/["'\r\n]/g, '').trim();
    if (!geminiKey) {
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

    for (const model of TTS_MODELS) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const onRequestAbort = () => controller.abort();
      req.signal.addEventListener('abort', onRequestAbort, { once: true });

      const modelText = model.supportsStylePrompt ? styledPrompt : spokenText;

      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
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
        return new NextResponse(new Uint8Array(wavBuffer), {
          status: 200,
          headers: {
            'Content-Type': 'audio/wav',
            'Cache-Control': 'private, max-age=3600',
            'X-TTS-Voice': selectedVoice,
          },
        });
      } catch (err) {
        if (req.signal.aborted) {
          return new NextResponse(null, { status: 499 });
        }
        console.warn(`TTS model ${model.id} error:`, err);
      } finally {
        clearTimeout(timeoutId);
        req.signal.removeEventListener('abort', onRequestAbort);
      }
    }

    return NextResponse.json(
      { error: 'Unable to generate voice audio right now.' },
      { status: 502 }
    );
  } catch (error) {
    console.error('TTS API Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
