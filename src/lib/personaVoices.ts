import type { PersonaId } from '@/lib/personas';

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
    aiVoiceName: 'Orus',
    toneLabel: 'Dry & Deadpan',
    toneDescription: 'Sharp, wry, conversational delivery with subtle ironic pauses.',
    stylePrompt:
      'in a dry, deadpan, witty, slightly cynical tone like a sharp friend playfully teasing while giving honest, grounded advice. Keep the pacing natural and conversational',
    previewLine:
      'Look, I hate to break it to you, but staring at the problem does not actually solve it. Let us handle this.',
    fallbackPitch: 0.94,
    fallbackRate: 1.02,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['guy', 'andrew', 'david', 'mark', 'google us english', 'daniel'],
  },
  hype_coach: {
    personaId: 'hype_coach',
    aiVoiceName: 'Fenrir',
    toneLabel: 'Energized & Booming',
    toneDescription: 'High-voltage pep-talk energy with punchy emphasis and momentum.',
    stylePrompt:
      'with explosive, upbeat, passionate motivational coach energy. Sound genuinely fired up, confident, and encouraging with punchy emphasis on key words',
    previewLine:
      'THIS IS YOUR MOMENT! Stop waiting for permission, lock in, and turn today into an absolute win!',
    fallbackPitch: 1.12,
    fallbackRate: 1.16,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['guy', 'brian', 'christopher', 'roger', 'google us english'],
  },
  zen_master: {
    personaId: 'zen_master',
    aiVoiceName: 'Enceladus',
    toneLabel: 'Calm & Meditative',
    toneDescription: 'Soft, unhurried, peaceful cadence with gentle breathing space.',
    stylePrompt:
      'slowly, softly, and serenely in a calm, meditative, grounded tone. Leave gentle, unhurried pauses between phrases so every word feels peaceful and balanced',
    previewLine:
      'Breathe in slowly. Even a restless mind settles when you stop fighting the current.',
    fallbackPitch: 0.84,
    fallbackRate: 0.84,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['steffan', 'eric', 'daniel', 'rishi', 'google uk english male'],
  },
  noir_detective: {
    personaId: 'noir_detective',
    aiVoiceName: 'Algenib',
    toneLabel: 'Gravelly & Grit',
    toneDescription: 'Smoky 1940s private-eye drawl with deliberate, street-smart weight.',
    stylePrompt:
      'like a gravelly, world-weary 1940s hardboiled noir private detective speaking from a dimly lit office. Keep the cadence smoky, gritty, deliberate, and street-smart',
    previewLine:
      'Rain on the blinds, another messy case on the desk. Give me the facts, kid, and we will crack it.',
    fallbackPitch: 0.76,
    fallbackRate: 0.9,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['david', 'davis', 'george', 'tony', 'mark'],
  },
  paranoid_conspiracist: {
    personaId: 'paranoid_conspiracist',
    aiVoiceName: 'Puck',
    toneLabel: 'Urgent & Hushed',
    toneDescription: 'Fast, wired, suspicious delivery as if glancing over a shoulder.',
    stylePrompt:
      'in an urgent, quick-paced, hushed, slightly paranoid conspiratorial tone, as if leaning in close and glancing around to make sure nobody is listening',
    previewLine:
      'Keep your voice down. Nobody notices the patterns until it is too late, so listen closely.',
    fallbackPitch: 1.08,
    fallbackRate: 1.14,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['jason', 'brandon', 'jacob', 'google us english'],
  },
  sassy_teen: {
    personaId: 'sassy_teen',
    aiVoiceName: 'Leda',
    toneLabel: 'Youthful & Unimpressed',
    toneDescription: 'Casual, eye-rolling modern cadence with dry dramatic flair.',
    stylePrompt:
      'like an unimpressed, sarcastic, casually dramatic teenager talking to a friend. Use relaxed modern inflection, slight eye-roll energy, and effortless deadpan attitude',
    previewLine:
      'Okay tbh you are making this way deeper than it needs to be, but fine, I will help you out.',
    fallbackPitch: 1.18,
    fallbackRate: 1.06,
    fallbackLangHint: 'en-US',
    fallbackVoiceHints: ['jenny', 'aria', 'ava', 'emma', 'samantha', 'zira', 'google us english'],
  },
  victorian_aristocrat: {
    personaId: 'victorian_aristocrat',
    aiVoiceName: 'Sadaltager',
    toneLabel: 'Posh & Refined',
    toneDescription: 'Theatrical 19th-century London aristocratic accent and poise.',
    stylePrompt:
      'with a crisp, posh, theatrical 19th-century British aristocratic accent from London. Sound dignified, refined, slightly pompous, and amusedly baffled by modern life',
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
export function prepareTextForSpeech(rawText: string, maxChars = 1800): string {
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
  return `Say the following ${profile.stylePrompt}:\n\n${text}`;
}
