import type { PersonaId } from '@/lib/personas';
import {
  AI_VOICE_UNLOCKED,
  personaVoiceProfiles,
  prepareTextForSpeech,
  type GeminiVoiceName,
  type GroqVoiceId,
  type VoiceQuota,
} from '@/lib/personaVoices';
import type { VoiceMode } from '@/lib/userPreferences';

export interface VoiceNotice {
  message: string;
  code?: string;
  termsUrl?: string;
  voiceQuota?: VoiceQuota;
}

export interface SpeakOptions {
  personaId?: PersonaId;
  mode?: VoiceMode;
  groqVoiceId?: GroqVoiceId | null;
  aiVoiceName?: GeminiVoiceName | null;
  rateMultiplier?: number;
  pitchMultiplier?: number;
  pitch?: number;
  rate?: number;
  voiceURI?: string | null;
  ignoreMute?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onNotice?: (notice: VoiceNotice) => void;
  onQuotaUpdate?: (quota: VoiceQuota) => void;
}

const MAX_AUDIO_CACHE_ENTRIES = 40;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class SpeechService {
  private synth: SpeechSynthesis | null = null;
  private preferredVoiceURI: string | null = null;
  private preferredVoiceMode: VoiceMode = 'groq';
  private preferredGroqVoiceId: GroqVoiceId | null = null;
  private preferredAiVoiceName: GeminiVoiceName | null = null;
  private isMuted: boolean = true;
  private voiceListeners = new Set<() => void>();

  private activeAudio: HTMLAudioElement | null = null;
  private activeAbortController: AbortController | null = null;
  private playbackToken = 0;
  private audioUrlCache = new Map<string, string>();

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => {
          this.voiceListeners.forEach((listener) => listener());
        };
      }
    }
  }

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(this.synth || typeof Audio !== 'undefined');
  }

  public isBrowserSpeechSupported(): boolean {
    return Boolean(this.synth);
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.synth ? this.synth.getVoices() : [];
  }

  public onVoicesChanged(listener: () => void): () => void {
    this.voiceListeners.add(listener);
    return () => {
      this.voiceListeners.delete(listener);
    };
  }

  public setPreferredVoiceURI(voiceURI: string | null): void {
    this.preferredVoiceURI = voiceURI;
  }

  public getPreferredVoiceURI(): string | null {
    return this.preferredVoiceURI;
  }

  public setPreferredVoiceMode(mode: VoiceMode): void {
    this.preferredVoiceMode = mode;
  }

  public setPreferredGroqVoiceId(voiceId: GroqVoiceId | null): void {
    this.preferredGroqVoiceId = voiceId;
  }

  public setPreferredAiVoiceName(voiceName: GeminiVoiceName | null): void {
    this.preferredAiVoiceName = voiceName;
  }

  private resolveBrowserVoice(
    personaId: PersonaId,
    overrideVoiceURI?: string | null
  ): SpeechSynthesisVoice | null {
    const voices = this.getAvailableVoices();
    if (voices.length === 0) return null;

    const targetURI =
      overrideVoiceURI !== undefined ? overrideVoiceURI : this.preferredVoiceURI;
    if (targetURI) {
      const matched = voices.find((v) => v.voiceURI === targetURI);
      if (matched) return matched;
    }

    const profile = personaVoiceProfiles[personaId];
    const targetLang = profile.fallbackLangHint.toLowerCase();

    let bestVoice: SpeechSynthesisVoice | null = null;
    let bestScore = -1;

    for (const voice of voices) {
      const nameLower = voice.name.toLowerCase();
      const langLower = voice.lang.toLowerCase();
      let score = 0;

      if (langLower === targetLang) {
        score += 40;
      } else if (langLower.startsWith('en')) {
        score += 20;
      }

      if (nameLower.includes('natural') || nameLower.includes('neural')) {
        score += 25;
      } else if (nameLower.includes('google') || nameLower.includes('online')) {
        score += 18;
      }

      for (let i = 0; i < profile.fallbackVoiceHints.length; i += 1) {
        if (nameLower.includes(profile.fallbackVoiceHints[i])) {
          score += 30 - i * 2;
          break;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestVoice = voice;
      }
    }

    return bestVoice || voices[0] || null;
  }

  private getCachedAudioUrl(cacheKey: string): string | null {
    const existing = this.audioUrlCache.get(cacheKey);
    if (!existing) return null;
    this.audioUrlCache.delete(cacheKey);
    this.audioUrlCache.set(cacheKey, existing);
    return existing;
  }

  private setCachedAudioUrl(cacheKey: string, url: string): void {
    if (this.audioUrlCache.has(cacheKey)) {
      const oldUrl = this.audioUrlCache.get(cacheKey);
      if (oldUrl && oldUrl !== url) {
        URL.revokeObjectURL(oldUrl);
      }
      this.audioUrlCache.delete(cacheKey);
    }

    this.audioUrlCache.set(cacheKey, url);

    while (this.audioUrlCache.size > MAX_AUDIO_CACHE_ENTRIES) {
      const oldestKey = this.audioUrlCache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestUrl = this.audioUrlCache.get(oldestKey);
      if (oldestUrl) {
        URL.revokeObjectURL(oldestUrl);
      }
      this.audioUrlCache.delete(oldestKey);
    }
  }

  private cleanupActivePlayback(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }

    if (this.activeAudio) {
      this.activeAudio.onended = null;
      this.activeAudio.onerror = null;
      this.activeAudio.onplay = null;
      this.activeAudio.pause();
      this.activeAudio.removeAttribute('src');
      this.activeAudio.load();
      this.activeAudio = null;
    }

    if (this.synth) {
      this.synth.cancel();
    }
  }

  private playAudioUrl(
    audioUrl: string,
    token: number,
    playbackRate: number,
    options?: SpeakOptions
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (token !== this.playbackToken || typeof Audio === 'undefined') {
        resolve(false);
        return;
      }

      const audio = new Audio(audioUrl);
      audio.playbackRate = clamp(playbackRate, 0.7, 1.5);
      if ('preservesPitch' in audio) {
        audio.preservesPitch = true;
      }
      this.activeAudio = audio;

      let settled = false;
      const finish = (playedOk: boolean) => {
        if (settled) return;
        settled = true;
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        if (token === this.playbackToken && playedOk) {
          options?.onEnd?.();
        }
        resolve(playedOk);
      };

      audio.onplay = () => {
        if (token === this.playbackToken) {
          options?.onStart?.();
        }
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      audio.play().catch(() => finish(false));
    });
  }

  private speakWithBrowserSpeech(
    spokenText: string,
    token: number,
    options?: SpeakOptions
  ): void {
    if (token !== this.playbackToken) return;
    if (!this.synth) {
      options?.onEnd?.();
      return;
    }

    const personaId = options?.personaId ?? 'sarcastic_mentor';
    const profile = personaVoiceProfiles[personaId];
    const selectedVoice = this.resolveBrowserVoice(personaId, options?.voiceURI);

    if (!selectedVoice) {
      options?.onEnd?.();
      return;
    }

    const rateMultiplier = options?.rateMultiplier ?? 1.0;
    const pitchMultiplier = options?.pitchMultiplier ?? 1.0;
    const targetRate = options?.rate ?? profile.fallbackRate * rateMultiplier;
    const targetPitch = options?.pitch ?? profile.fallbackPitch * pitchMultiplier;

    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.voice = selectedVoice;
    utterance.pitch = clamp(targetPitch, 0.5, 1.8);
    utterance.rate = clamp(targetRate, 0.6, 1.7);

    utterance.onend = () => {
      if (token === this.playbackToken) {
        options?.onEnd?.();
      }
    };
    utterance.onerror = () => {
      if (token === this.playbackToken) {
        options?.onEnd?.();
      }
    };

    options?.onStart?.();
    this.synth.speak(utterance);
  }

  public speak(text: string, options?: SpeakOptions): void {
    if (!options?.ignoreMute && this.isMuted) {
      options?.onEnd?.();
      return;
    }

    const spokenText = prepareTextForSpeech(text);
    if (!spokenText) {
      options?.onEnd?.();
      return;
    }

    this.playbackToken += 1;
    const currentToken = this.playbackToken;
    this.cleanupActivePlayback();

    const personaId: PersonaId = options?.personaId ?? 'sarcastic_mentor';
    const requestedMode: VoiceMode = options?.mode ?? this.preferredVoiceMode;
    const effectiveMode: VoiceMode =
      requestedMode === 'ai' && !AI_VOICE_UNLOCKED ? 'browser' : requestedMode;

    const groqVoiceId =
      options?.groqVoiceId !== undefined
        ? options.groqVoiceId
        : this.preferredGroqVoiceId;
    const aiVoiceName =
      options?.aiVoiceName !== undefined
        ? options.aiVoiceName
        : this.preferredAiVoiceName;
    const rateMultiplier = options?.rateMultiplier ?? options?.rate ?? 1.0;

    if (
      effectiveMode === 'browser' ||
      typeof fetch === 'undefined' ||
      typeof Audio === 'undefined'
    ) {
      this.speakWithBrowserSpeech(spokenText, currentToken, options);
      return;
    }

    const profile = personaVoiceProfiles[personaId];
    const provider = effectiveMode === 'ai' ? 'gemini' : 'groq';
    const selectedVoice =
      provider === 'gemini'
        ? aiVoiceName || profile.aiVoiceName
        : groqVoiceId || profile.groqVoiceId;

    const cacheKey = `${provider}|${personaId}|${selectedVoice}|${spokenText}`;
    const cachedUrl = this.getCachedAudioUrl(cacheKey);

    if (cachedUrl) {
      void this.playAudioUrl(cachedUrl, currentToken, rateMultiplier, options).then(
        (playedOk) => {
          if (!playedOk && currentToken === this.playbackToken) {
            this.speakWithBrowserSpeech(spokenText, currentToken, options);
          }
        }
      );
      return;
    }

    const controller = new AbortController();
    this.activeAbortController = controller;
    options?.onLoadingChange?.(true);

    void (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            provider,
            text: spokenText,
            personaId,
            voiceName:
              provider === 'gemini'
                ? (aiVoiceName ?? undefined)
                : (groqVoiceId ?? undefined),
          }),
        });

        if (currentToken !== this.playbackToken || controller.signal.aborted) {
          return;
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          const parsedQuota =
            errData?.voiceQuota &&
            typeof errData.voiceQuota.used === 'number' &&
            typeof errData.voiceQuota.limit === 'number'
              ? (errData.voiceQuota as VoiceQuota)
              : undefined;
          if (parsedQuota) {
            options?.onQuotaUpdate?.(parsedQuota);
          }
          options?.onNotice?.({
            message:
              errData?.error ||
              'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
            code: errData?.code || 'voice_v1_unavailable',
            termsUrl: errData?.termsUrl,
            voiceQuota: parsedQuota,
          });
          throw new Error(errData?.error || `TTS request failed (${res.status})`);
        }

        const usedHeader = res.headers.get('X-Voice-V1-Used');
        const limitHeader = res.headers.get('X-Voice-V1-Limit');
        if (usedHeader !== null && limitHeader !== null) {
          const used = Number.parseInt(usedHeader, 10);
          const limit = Number.parseInt(limitHeader, 10);
          if (Number.isFinite(used) && Number.isFinite(limit)) {
            options?.onQuotaUpdate?.({ used, limit });
          }
        }

        const audioBlob = await res.blob();
        if (currentToken !== this.playbackToken || controller.signal.aborted) {
          return;
        }

        if (audioBlob.size === 0) {
          options?.onNotice?.({
            message:
              'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
            code: 'voice_v1_unavailable',
          });
          throw new Error('TTS returned empty audio');
        }

        const objectUrl = URL.createObjectURL(audioBlob);
        this.setCachedAudioUrl(cacheKey, objectUrl);

        options?.onLoadingChange?.(false);
        const playedOk = await this.playAudioUrl(
          objectUrl,
          currentToken,
          rateMultiplier,
          options
        );
        if (!playedOk && currentToken === this.playbackToken) {
          this.speakWithBrowserSpeech(spokenText, currentToken, options);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (currentToken !== this.playbackToken) {
          return;
        }
        if (
          err instanceof Error &&
          !err.message.startsWith('TTS request failed') &&
          !err.message.startsWith('TTS returned empty')
        ) {
          options?.onNotice?.({
            message:
              'Voice V1 is temporarily unavailable. Playing with Device Voice instead.',
            code: 'voice_v1_unavailable',
          });
        }
        options?.onLoadingChange?.(false);
        this.speakWithBrowserSpeech(spokenText, currentToken, options);
      } finally {
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
      }
    })();
  }

  public stop(): void {
    this.playbackToken += 1;
    this.cleanupActivePlayback();
  }

  public setMuted(muted: boolean): boolean {
    this.isMuted = muted;
    if (this.isMuted) {
      this.stop();
    }
    return this.isMuted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.isMuted);
  }

  public getMutedState(): boolean {
    return this.isMuted;
  }
}

export const speechService = new SpeechService();
