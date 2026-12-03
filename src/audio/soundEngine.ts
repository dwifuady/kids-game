export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private indonesianVoice: SpeechSynthesisVoice | null = null;

  private readonly bufferCache = new Map<string, Promise<AudioBuffer | null>>();
  private readonly maxCachedBuffers = 32;
  private currentVoiceSource: AudioBufferSourceNode | null = null;
  private playToken = 0;

  constructor() {
    this.loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        this.loadVoices();
      });
    }
  }

  private loadVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    this.indonesianVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('id') && /google|gadis|damayanti|natural/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('id')) ??
      null;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Play a tiny silent buffer to reliably unlock iOS Safari Web Audio on first tap
    try {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore unlock errors
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopVoice();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public stopVoice(): void {
    this.playToken++;
    if (this.currentVoiceSource) {
      try {
        this.currentVoiceSource.onended = null;
        this.currentVoiceSource.stop();
      } catch {
        // Already stopped
      }
      this.currentVoiceSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private getClipUrl(clipId: string): string {
    const base = import.meta.env.BASE_URL ?? './';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}audio/voice/${clipId}.mp3?v=el2`;
  }

  private loadClipBuffer(clipId: string): Promise<AudioBuffer | null> {
    const existing = this.bufferCache.get(clipId);
    if (existing) {
      // Refresh LRU insertion order
      this.bufferCache.delete(clipId);
      this.bufferCache.set(clipId, existing);
      return existing;
    }

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    const promise = fetch(this.getClipUrl(clipId))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .catch(() => {
        this.bufferCache.delete(clipId);
        return null;
      });

    this.bufferCache.set(clipId, promise);
    while (this.bufferCache.size > this.maxCachedBuffers) {
      const oldestKey = this.bufferCache.keys().next().value;
      if (oldestKey) this.bufferCache.delete(oldestKey);
    }
    return promise;
  }

  public preloadClips(clipIds: string[]): void {
    if (!this.enabled) return;
    // Preload gently in the background without blocking gameplay
    for (const id of clipIds) {
      void this.loadClipBuffer(id);
    }
  }

  /**
   * Plays one or more pre-generated neural Indonesian MP3 clips in sequence
   * via Web Audio API (reliable on iOS/Android), falling back to Web Speech API
   * only if a clip cannot be fetched or decoded.
   */
  public playVoiceClips(clipIds: string[], fallbackText: string): void {
    if (!this.enabled) return;
    this.stopVoice();
    const token = this.playToken;

    const ctx = this.ensureContext();
    if (!ctx || clipIds.length === 0) {
      this.speakFallback(fallbackText);
      return;
    }

    void this.runClipSequence(ctx, clipIds, fallbackText, token);
  }

  private async runClipSequence(
    ctx: AudioContext,
    clipIds: string[],
    fallbackText: string,
    token: number,
  ): Promise<void> {
    const buffers = await Promise.all(clipIds.map((id) => this.loadClipBuffer(id)));
    if (token !== this.playToken || !this.enabled) return;

    if (buffers.some((b) => !b)) {
      this.speakFallback(fallbackText);
      return;
    }

    for (const buffer of buffers) {
      if (token !== this.playToken || !this.enabled || !buffer) return;
      await this.playSingleBuffer(ctx, buffer, token);
    }
  }

  private playSingleBuffer(ctx: AudioContext, buffer: AudioBuffer, token: number): Promise<void> {
    return new Promise((resolve) => {
      if (token !== this.playToken || !this.enabled) {
        resolve();
        return;
      }
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.value = 1.0;

      source.connect(gain);
      gain.connect(ctx.destination);

      this.currentVoiceSource = source;
      source.onended = () => {
        if (this.currentVoiceSource === source) {
          this.currentVoiceSource = null;
        }
        try {
          source.disconnect();
          gain.disconnect();
        } catch {
          // Already disconnected
        }
        resolve();
      };
      source.start(0);
    });
  }

  public speakFallback(text: string): void {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    if (this.indonesianVoice) {
      utterance.voice = this.indonesianVoice;
    }
    utterance.rate = 0.88;
    utterance.pitch = 1.15;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.22);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playBoost(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.28);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playStar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.18, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.22);
    });
  }

  public playCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playGentleWrong(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.28);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCheckpoint(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playDanceJingle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playVictoryFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0, d: 0.14 },
      { f: 659.25, t: 0.14, d: 0.14 },
      { f: 783.99, t: 0.28, d: 0.14 },
      { f: 1046.5, t: 0.42, d: 0.45 },
      { f: 783.99, t: 0.62, d: 0.14 },
      { f: 1046.5, t: 0.78, d: 0.55 },
    ];
    melody.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.22, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + d + 0.02);
    });
  }
}
