export class SpeechService {
  private synth: SpeechSynthesis;
  private voice: SpeechSynthesisVoice | null = null;
  private isMuted: boolean = true;

  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : (null as unknown as SpeechSynthesis);
    if (this.synth) {
      this.initVoice();
      // Voices load asynchronously in some browsers
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = this.initVoice.bind(this);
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

  public speak(
    text: string,
    options?: {
      pitch?: number;
      rate?: number;
      ignoreMute?: boolean;
      onEnd?: () => void;
    }
  ) {
    if ((!options?.ignoreMute && this.isMuted) || !this.synth) {
      options?.onEnd?.();
      return;
    }

    if (!this.voice) {
      this.initVoice();
    }

    if (!this.voice) {
      options?.onEnd?.();
      return;
    }

    // Cancel any ongoing speech before starting a new one
    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = this.voice;
    utterance.pitch = options?.pitch ?? 1;
    utterance.rate = options?.rate ?? 1;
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
