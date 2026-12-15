export class SpeechService {
  private synth: SpeechSynthesis;
  private voice: SpeechSynthesisVoice | null = null;
  private preferredVoiceURI: string | null = null;
  private isMuted: boolean = true;
  private voiceListeners = new Set<() => void>();

  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : (null as unknown as SpeechSynthesis);
    if (this.synth) {
      this.initVoice();
      // Voices load asynchronously in some browsers
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => {
          this.initVoice();
          this.voiceListeners.forEach((listener) => listener());
        };
      }
    }
  }

  private initVoice() {
    const voices = this.synth.getVoices();
    // Try to find a good default English voice
    this.voice = voices.find(v => v.lang === 'en-US' && v.name.includes('Google')) ||
                 voices.find(v => v.lang.startsWith('en')) ||
                 voices[0] || null;
  }

  public isSupported(): boolean {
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

  private resolveVoice(overrideVoiceURI?: string | null): SpeechSynthesisVoice | null {
    const targetURI = overrideVoiceURI !== undefined ? overrideVoiceURI : this.preferredVoiceURI;
    if (targetURI) {
      const matched = this.getAvailableVoices().find((v) => v.voiceURI === targetURI);
      if (matched) return matched;
    }
    if (!this.voice) {
      this.initVoice();
    }
    return this.voice;
  }

  public speak(
    text: string,
    options?: {
      pitch?: number;
      rate?: number;
      voiceURI?: string | null;
      ignoreMute?: boolean;
      onEnd?: () => void;
    }
  ) {
    if ((!options?.ignoreMute && this.isMuted) || !this.synth) {
      options?.onEnd?.();
      return;
    }

    const selectedVoice = this.resolveVoice(options?.voiceURI);

    if (!selectedVoice) {
      options?.onEnd?.();
      return;
    }

    // Cancel any ongoing speech before starting a new one
    this.synth.cancel();

    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, value));

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = selectedVoice;
    utterance.pitch = clamp(options?.pitch ?? 1, 0.1, 2.0);
    utterance.rate = clamp(options?.rate ?? 1, 0.5, 2.0);
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();

    this.synth.speak(utterance);
  }

  public stop() {
    if (this.synth) {
      this.synth.cancel();
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.isMuted) {
      this.stop();
    }
    return this.isMuted;
  }

  public toggleMute() {
    return this.setMuted(!this.isMuted);
  }

  public getMutedState() {
    return this.isMuted;
  }
}

export const speechService = new SpeechService();
