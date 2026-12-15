import { personas, type PersonaId } from '@/lib/personas';
import {
  AI_VOICE_UNLOCKED,
  isValidAiVoiceName,
  isValidGroqVoiceId,
  type GeminiVoiceName,
  type GroqVoiceId,
} from '@/lib/personaVoices';

export type VoiceMode = 'groq' | 'browser' | 'ai';

export interface UserPreferences {
  voiceMode: VoiceMode;
  groqVoiceId: GroqVoiceId | null;
  aiVoiceName: GeminiVoiceName | null;
  voiceURI: string | null;
  voiceRateMultiplier: number;
  voicePitchMultiplier: number;
  animatedBackdrop: boolean;
  enterToSend: boolean;
  defaultPersonaId: PersonaId;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = Object.freeze({
  voiceMode: 'groq',
  groqVoiceId: null,
  aiVoiceName: null,
  voiceURI: null,
  voiceRateMultiplier: 1.0,
  voicePitchMultiplier: 1.0,
  animatedBackdrop: true,
  enterToSend: true,
  defaultPersonaId: 'sarcastic_mentor',
});

const USER_PREFS_STORAGE_PREFIX = 'alterego_user_prefs:';
const USER_PREFS_CHANGE_EVENT = 'alterego-user-prefs-change';

const snapshotCache = new Map<string, { raw: string | null; value: UserPreferences }>();

function getStorageKey(userId: string): string {
  return `${USER_PREFS_STORAGE_PREFIX}${userId}`;
}

function clampMultiplier(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, value));
  return Math.round(clamped * 100) / 100;
}

function sanitizePreferences(rawObj: unknown): UserPreferences {
  if (!rawObj || typeof rawObj !== 'object') {
    return DEFAULT_USER_PREFERENCES;
  }

  const parsed = rawObj as Record<string, unknown>;
  const defaultPersonaId =
    typeof parsed.defaultPersonaId === 'string' &&
    Object.hasOwn(personas, parsed.defaultPersonaId)
      ? (parsed.defaultPersonaId as PersonaId)
      : DEFAULT_USER_PREFERENCES.defaultPersonaId;

  let voiceMode: VoiceMode = DEFAULT_USER_PREFERENCES.voiceMode;
  if (parsed.voiceMode === 'browser') {
    voiceMode = 'browser';
  } else if (parsed.voiceMode === 'ai' && AI_VOICE_UNLOCKED) {
    voiceMode = 'ai';
  } else if (parsed.voiceMode === 'groq') {
    voiceMode = 'groq';
  }

  const groqVoiceId = isValidGroqVoiceId(parsed.groqVoiceId)
    ? parsed.groqVoiceId
    : DEFAULT_USER_PREFERENCES.groqVoiceId;

  const aiVoiceName = isValidAiVoiceName(parsed.aiVoiceName)
    ? parsed.aiVoiceName
    : DEFAULT_USER_PREFERENCES.aiVoiceName;

  return {
    voiceMode,
    groqVoiceId,
    aiVoiceName,
    voiceURI: typeof parsed.voiceURI === 'string' && parsed.voiceURI.length > 0 ? parsed.voiceURI : null,
    voiceRateMultiplier: clampMultiplier(parsed.voiceRateMultiplier, 0.7, 1.4, DEFAULT_USER_PREFERENCES.voiceRateMultiplier),
    voicePitchMultiplier: clampMultiplier(parsed.voicePitchMultiplier, 0.7, 1.3, DEFAULT_USER_PREFERENCES.voicePitchMultiplier),
    animatedBackdrop:
      typeof parsed.animatedBackdrop === 'boolean'
        ? parsed.animatedBackdrop
        : DEFAULT_USER_PREFERENCES.animatedBackdrop,
    enterToSend:
      typeof parsed.enterToSend === 'boolean'
        ? parsed.enterToSend
        : DEFAULT_USER_PREFERENCES.enterToSend,
    defaultPersonaId,
  };
}

export function subscribeUserPreferences(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  window.addEventListener(USER_PREFS_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(USER_PREFS_CHANGE_EVENT, callback);
  };
}

export function getUserPreferencesSnapshot(userId: string): UserPreferences {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(getStorageKey(userId));
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }

  const cached = snapshotCache.get(userId);
  if (cached && cached.raw === raw) {
    return cached.value;
  }

  let value = DEFAULT_USER_PREFERENCES;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      value = sanitizePreferences(parsed);
    } catch {
      value = DEFAULT_USER_PREFERENCES;
    }
  }

  snapshotCache.set(userId, { raw, value });
  return value;
}

export function getUserPreferencesServerSnapshot(): UserPreferences {
  return DEFAULT_USER_PREFERENCES;
}

export function updateUserPreferences(
  userId: string,
  patch: Partial<UserPreferences>
): UserPreferences {
  const current = getUserPreferencesSnapshot(userId);
  const next = sanitizePreferences({ ...current, ...patch });
  const serialized = JSON.stringify(next);

  try {
    localStorage.setItem(getStorageKey(userId), serialized);
  } catch {
    // Local storage unavailable
  }

  snapshotCache.set(userId, { raw: serialized, value: next });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(USER_PREFS_CHANGE_EVENT));
  }

  return next;
}

export function resetVoicePreferences(userId: string): UserPreferences {
  return updateUserPreferences(userId, {
    voiceMode: DEFAULT_USER_PREFERENCES.voiceMode,
    groqVoiceId: DEFAULT_USER_PREFERENCES.groqVoiceId,
    aiVoiceName: DEFAULT_USER_PREFERENCES.aiVoiceName,
    voiceURI: DEFAULT_USER_PREFERENCES.voiceURI,
    voiceRateMultiplier: DEFAULT_USER_PREFERENCES.voiceRateMultiplier,
    voicePitchMultiplier: DEFAULT_USER_PREFERENCES.voicePitchMultiplier,
  });
}
