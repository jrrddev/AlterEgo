import type { PersonaId } from '@/lib/personas';

export const VOICE_V1_QUOTA_LIMIT = 10;

export interface VoiceQuota {
  used: number;
  limit: number;
}

// Studio AI Voice (Gemini TTS) remains locked by default to avoid paid API usage.
export const AI_VOICE_UNLOCKED =
  process.env.NEXT_PUBLIC_ENABLE_AI_VOICE === 'true';

export type GroqVoiceId =
  | 'austin'
  | 'daniel'
  | 'troy'
  | 'autumn'
  | 'diana'
  | 'hannah';

export interface GroqVoiceOption {
  id: GroqVoiceId;
  label: string;
  character: string;
}

export const GROQ_VOICE_OPTIONS: GroqVoiceOption[] = [
  { id: 'troy', label: 'Troy', character: 'Sharp, expressive male' },
  { id: 'austin', label: 'Austin', character: 'Upbeat, energetic male' },
  { id: 'daniel', label: 'Daniel', character: 'Calm, refined male' },
  { id: 'hannah', label: 'Hannah', character: 'Youthful, expressive female' },
  { id: 'diana', label: 'Diana', character: 'Clear, poised female' },
  { id: 'autumn', label: 'Autumn', character: 'Warm, relaxed female' },
];

const GROQ_VOICE_SET = new Set<string>(GROQ_VOICE_OPTIONS.map((v) => v.id));

export function isValidGroqVoiceId(value: unknown): value is GroqVoiceId {
  return typeof value === 'string' && GROQ_VOICE_SET.has(value);
}

export type GeminiVoiceName =
  | 'Orus'
  | 'Fenrir'
  | 'Enceladus'
  | 'Algenib'
  | 'Puck'
  | 'Leda'
  | 'Sadaltager'
  | 'Kore'
  | 'Charon'
  | 'Aoede'
  | 'Zephyr'
  | 'Sulafat';

export interface AiVoiceOption {
  id: GeminiVoiceName;
  label: string;
  character: string;
}

export const AI_VOICE_OPTIONS: AiVoiceOption[] = [
  { id: 'Orus', label: 'Orus', character: 'Firm, dry male' },
  { id: 'Fenrir', label: 'Fenrir', character: 'Energetic, bold male' },
  { id: 'Enceladus', label: 'Enceladus', character: 'Soft, calm male' },
  { id: 'Algenib', label: 'Algenib', character: 'Gravelly, deep male' },
  { id: 'Puck', label: 'Puck', character: 'Lively, sharp male' },
  { id: 'Leda', label: 'Leda', character: 'Youthful, expressive female' },
  { id: 'Sadaltager', label: 'Sadaltager', character: 'Distinguished, formal male' },
  { id: 'Kore', label: 'Kore', character: 'Confident, clear female' },
  { id: 'Charon', label: 'Charon', character: 'Deep, composed male' },
  { id: 'Aoede', label: 'Aoede', character: 'Warm, relaxed female' },
  { id: 'Zephyr', label: 'Zephyr', character: 'Bright, crisp female' },
  { id: 'Sulafat', label: 'Sulafat', character: 'Warm, gentle female' },
];

const AI_VOICE_SET = new Set<string>(AI_VOICE_OPTIONS.map((v) => v.id));

export function isValidAiVoiceName(value: unknown): value is GeminiVoiceName {
  return typeof value === 'string' && AI_VOICE_SET.has(value);
}

export interface PersonaVoiceProfile {
  personaId: PersonaId;
  groqVoiceId: GroqVoiceId;
  groqDirection: string;
  aiVoiceName: GeminiVoiceName;
  toneLabel: string;
  toneDescription: string;
  stylePrompt: string;
  previewLine: string;
  fallbackPitch: number;
  fallbackRate: number;
  fallbackLangHint: string;
  fallbackVoiceHints: string[];
}

export const personaVoiceProfiles: Record<PersonaId, PersonaVoiceProfile> = {
  sarcastic_mentor: {
    personaId: 'sarcastic_mentor',
    groqVoiceId: 'troy',
    groqDirection: '[sarcastic]',
    aiVoiceName: 'Orus',
    toneLabel: 'Dry & Deadpan',
    toneDescription: 'Sharp, wry, conversational delivery with subtle ironic pauses.',
    stylePrompt: 'in a dry, deadpan, witty sarcastic tone',
    previewLine:
      'Look, I hate to break it to you, but staring at the problem does not actually solve it. Let us handle this.',
    fallbackPitch: 0.94,
    fallbackRate: 1.02,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['guy', 'andrew', 'david', 'mark', 'google us english', 'daniel'],
  },
  hype_coach: {
    personaId: 'hype_coach',
    groqVoiceId: 'austin',
    groqDirection: '[excited]',
    aiVoiceName: 'Fenrir',
    toneLabel: 'Energized & Booming',
    toneDescription: 'High-voltage pep-talk energy with punchy emphasis and momentum.',
    stylePrompt: 'in an explosive, hyped-up motivational coach tone',
    previewLine:
      'THIS IS YOUR MOMENT! Stop waiting for permission, lock in, and turn today into an absolute win!',
    fallbackPitch: 1.12,
    fallbackRate: 1.16,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['guy', 'brian', 'christopher', 'roger', 'google us english'],
  },
  zen_master: {
    personaId: 'zen_master',
    groqVoiceId: 'daniel',
    groqDirection: '[calm]',
    aiVoiceName: 'Enceladus',
    toneLabel: 'Calm & Meditative',
    toneDescription: 'Soft, unhurried, peaceful cadence with gentle breathing space.',
    stylePrompt: 'slowly in a calm, soft, meditative Zen tone',
    previewLine:
      'Breathe in slowly. Even a restless mind settles when you stop fighting the current.',
    fallbackPitch: 0.84,
    fallbackRate: 0.84,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['steffan', 'eric', 'daniel', 'rishi', 'google uk english male'],
  },
  noir_detective: {
    personaId: 'noir_detective',
    groqVoiceId: 'troy',
    groqDirection: '[dramatic]',
    aiVoiceName: 'Algenib',
    toneLabel: 'Gravelly & Grit',
    toneDescription: 'Smoky 1940s private-eye drawl with deliberate, street-smart weight.',
    stylePrompt: 'in a gravelly, world-weary 1940s noir detective tone',
    previewLine:
      'Rain on the blinds, another messy case on the desk. Give me the facts, kid, and we will crack it.',
    fallbackPitch: 0.76,
    fallbackRate: 0.9,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['david', 'davis', 'george', 'tony', 'mark'],
  },
  paranoid_conspiracist: {
    personaId: 'paranoid_conspiracist',
    groqVoiceId: 'austin',
    groqDirection: '[whisper]',
    aiVoiceName: 'Puck',
    toneLabel: 'Urgent & Hushed',
    toneDescription: 'Fast, wired, suspicious delivery as if glancing over a shoulder.',
    stylePrompt: 'in an urgent, hushed, paranoid tone',
    previewLine:
      'Keep your voice down. Nobody notices the patterns until it is too late, so listen closely.',
    fallbackPitch: 1.08,
    fallbackRate: 1.14,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['jason', 'brandon', 'jacob', 'google us english'],
  },
  sassy_teen: {
    personaId: 'sassy_teen',
    groqVoiceId: 'hannah',
    groqDirection: '[sarcastic]',
    aiVoiceName: 'Leda',
    toneLabel: 'Youthful & Unimpressed',
    toneDescription: 'Casual, eye-rolling modern cadence with dry dramatic flair.',
    stylePrompt: 'in an unimpressed, sarcastic, sassy teenager tone',
    previewLine:
      'Okay tbh you are making this way deeper than it needs to be, but fine, I will help you out.',
    fallbackPitch: 1.18,
    fallbackRate: 1.06,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['jenny', 'aria', 'ava', 'emma', 'samantha', 'zira', 'google us english'],
  },
  victorian_aristocrat: {
    personaId: 'victorian_aristocrat',
    groqVoiceId: 'daniel',
    groqDirection: '[formal]',
    aiVoiceName: 'Sadaltager',
    toneLabel: 'Posh & Refined',
    toneDescription: 'Theatrical 19th-century London aristocratic accent and poise.',
    stylePrompt: 'in a posh, refined 19th-century British aristocratic tone',
    previewLine:
      'I say, my good fellow! Pray tell what sort of modern contraption requires my distinguished counsel today?',
    fallbackPitch: 0.9,
    fallbackRate: 0.94,
    fallbackLangHint: 'en-GB',
    fallbackVoiceHints: ['ryan', 'george', 'oliver', 'daniel', 'arthur', 'google uk english male'],
  },
};

/**
 * Normalizes markdown, fenced code blocks, and URLs so TTS voices sound natural
 * instead of reading syntax characters aloud.
 */
export function prepareTextForSpeech(rawText: string, maxChars = 1200): string {
  if (!rawText) return '';

  let cleaned = rawText
    .replace(/```[\s\S]*?```/g, ' I have included a code snippet below. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/https?:\/\/\S+/g, 'that link')
    .replace(/[*_~#>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > maxChars) {
    const slice = cleaned.slice(0, maxChars);
    const lastStop = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? ')
    );
    cleaned = lastStop > maxChars * 0.5 ? slice.slice(0, lastStop + 1) : slice.trim();
  }

  return cleaned;
}

export function buildPersonaTtsPrompt(text: string, personaId: PersonaId): string {
  const profile = personaVoiceProfiles[personaId];
  return `Say ${profile.stylePrompt}:\n\n${text}`;
}

/**
 * Splits speech text into natural sentence/clause chunks within Groq Orpheus's
 * 200-character per-request limit and applies each persona's vocal direction tag.
 */
export function chunkTextForGroqOrpheus(
  text: string,
  personaId: PersonaId,
  maxRequestChars = 190
): string[] {
  const direction = personaVoiceProfiles[personaId].groqDirection;
  const maxContentLen = Math.max(60, maxRequestChars - direction.length - 1);
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const rawChunks: string[] = [];

  let current = '';
  const pushCurrent = () => {
    if (current.trim()) {
      rawChunks.push(current.trim());
      current = '';
    }
  };

  for (const sentence of sentences) {
    if (sentence.length <= maxContentLen) {
      if (!current) {
        current = sentence;
      } else if (current.length + 1 + sentence.length <= maxContentLen) {
        current += ` ${sentence}`;
      } else {
        pushCurrent();
        current = sentence;
      }
      continue;
    }

    // Split overly long sentences by words
    pushCurrent();
    const words = sentence.split(/\s+/);
    for (const word of words) {
      if (word.length > maxContentLen) {
        if (current) pushCurrent();
        rawChunks.push(word.slice(0, maxContentLen));
        continue;
      }
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxContentLen) {
        current += ` ${word}`;
      } else {
        pushCurrent();
        current = word;
      }
    }
  }
  pushCurrent();

  return rawChunks.map((chunk, idx) =>
    idx === 0 ? `${direction} ${chunk}` : chunk
  );
}
