// Persistent Web Audio Game Engine for I.A DO DIGITAL GAME | O ÚLTIMO REGISTRO
// Single AudioContext unlocked on user gesture, ambient scene soundtrack,
// per-character dialogue voice pips, SFX, and persisted mixer settings.

export type GameAudioMood = "menu" | "nexora" | "university" | "cafe" | "tension";

export type GameSfxKind =
  | "hover"
  | "click"
  | "clue"
  | "trust_up"
  | "trust_down"
  | "secret"
  | "chapter"
  | "transition"
  | "test";

export interface GameAudioSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

const AUDIO_STORAGE_KEY = "ia_digital_game_audio_v1";

const DEFAULT_SETTINGS: GameAudioSettings = {
  muted: false,
  musicVolume: 0.45,
  sfxVolume: 0.72,
};

interface CharacterVoiceProfile {
  baseFreq: number;
  spread: number;
  wave: OscillatorType;
  duration: number;
}

const CHARACTER_VOICES: Record<string, CharacterVoiceProfile> = {
  marina: { baseFreq: 390, spread: 75, wave: "triangle", duration: 0.042 },
  rafael: { baseFreq: 215, spread: 42, wave: "sine", duration: 0.036 },
  helena: { baseFreq: 290, spread: 46, wave: "sine", duration: 0.045 },
  lucas: { baseFreq: 340, spread: 95, wave: "triangle", duration: 0.038 },
  beatriz: { baseFreq: 425, spread: 80, wave: "sine", duration: 0.035 },
  andre: { baseFreq: 175, spread: 34, wave: "triangle", duration: 0.05 },
  eduardo: { baseFreq: 158, spread: 28, wave: "triangle", duration: 0.04 },
};

const MOOD_CHORDS: Record<GameAudioMood, { bass: number[]; pads: number[][]; arp: number[]; intervalMs: number; cutoff: number }> = {
  menu: {
    bass: [65.41, 55.0, 49.0, 58.27],
    pads: [
      [196.0, 233.08, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [174.61, 233.08, 261.63, 349.23],
    ],
    arp: [523.25, 587.33, 659.25, 783.99, 987.77],
    intervalMs: 4200,
    cutoff: 640,
  },
  nexora: {
    bass: [55.0, 61.74, 49.0, 55.0],
    pads: [
      [164.81, 220.0, 246.94, 329.63],
      [185.0, 220.0, 277.18, 369.99],
      [146.83, 196.0, 246.94, 293.66],
      [164.81, 207.65, 246.94, 329.63],
    ],
    arp: [440.0, 493.88, 659.25, 739.99, 880.0],
    intervalMs: 4600,
    cutoff: 520,
  },
  university: {
    bass: [65.41, 73.42, 82.41, 58.27],
    pads: [
      [196.0, 246.94, 293.66, 392.0],
      [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
    ],
    arp: [523.25, 659.25, 783.99, 880.0],
    intervalMs: 4400,
    cutoff: 760,
  },
  cafe: {
    bass: [73.42, 65.41, 55.0, 61.74],
    pads: [
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [185.0, 220.0, 277.18, 329.63],
    ],
    arp: [440.0, 523.25, 659.25, 783.99],
    intervalMs: 4800,
    cutoff: 820,
  },
  tension: {
    bass: [49.0, 46.25, 43.65, 46.25],
    pads: [
      [146.83, 174.61, 220.0, 277.18],
      [138.59, 174.61, 207.65, 261.63],
      [130.81, 164.81, 196.0, 246.94],
      [138.59, 164.81, 207.65, 261.63],
    ],
    arp: [293.66, 349.23, 415.3, 523.25],
    intervalMs: 3600,
    cutoff: 440,
  },
};

function loadStoredSettings(): GameAudioSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameAudioSettings>;
    return {
      muted: Boolean(parsed.muted),
      musicVolume:
        typeof parsed.musicVolume === "number"
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === "number"
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveStoredSettings(settings: GameAudioSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: GameAudioSettings = loadStoredSettings();
  private currentMood: GameAudioMood | null = null;
  private chordIndex = 0;
  private chordTimer: number | null = null;
  private arpTimer: number | null = null;
  private activeAmbientNodes: Set<{ stop?: (t?: number) => void; disconnect: () => void }> = new Set();
  private lastVoicePipAt = 0;
  private listeners: Set<(s: GameAudioSettings) => void> = new Set();

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains(true);
    }
    return this.ctx;
  }

  private applyGains(immediate = false): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = this.settings.muted ? 0 : 1;
    const musicTarget = this.settings.musicVolume * 0.42;
    const sfxTarget = this.settings.sfxVolume * 0.5;
    if (immediate) {
      this.masterGain.gain.setValueAtTime(masterTarget, now);
      this.musicGain.gain.setValueAtTime(musicTarget, now);
      this.sfxGain.gain.setValueAtTime(sfxTarget, now);
    } else {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(masterTarget, now + 0.08);
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.linearRampToValueAtTime(musicTarget, now + 0.12);
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.linearRampToValueAtTime(sfxTarget, now + 0.08);
    }
  }

  private emit(): void {
    const snap = this.getSettings();
    this.listeners.forEach((cb) => cb(snap));
  }

  subscribe(listener: (settings: GameAudioSettings) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSettings());
    return () => this.listeners.delete(listener);
  }

  getSettings(): GameAudioSettings {
    return { ...this.settings };
  }

  isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === "running");
  }

  unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(false);
    this.applyGains(false);
    if (ctx.state === "suspended") {
      return ctx
        .resume()
        .then(() => {
          if (this.currentMood && !this.chordTimer) {
            this.scheduleLoop(this.currentMood);
          }
          return ctx.state === "running";
        })
        .catch(() => false);
    }
    return Promise.resolve(ctx.state === "running");
  }

  setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    saveStoredSettings(this.settings);
    this.applyGains(false);
    this.emit();
  }

  toggleMute(): boolean {
    const next = !this.settings.muted;
    this.setMuted(next);
    if (!next) {
      void this.unlock().then(() => {
        if (this.currentMood) this.startAmbient(this.currentMood);
      });
    }
    return next;
  }

  setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.settings = { ...this.settings, musicVolume: clamped };
    if (clamped > 0 && this.settings.muted) {
      this.settings.muted = false;
    }
    saveStoredSettings(this.settings);
    this.applyGains(false);
    this.emit();
  }

  setSfxVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.settings = { ...this.settings, sfxVolume: clamped };
    saveStoredSettings(this.settings);
    this.applyGains(false);
    this.emit();
  }

  private clearAmbientTimers(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.arpTimer !== null) {
      window.clearInterval(this.arpTimer);
      this.arpTimer = null;
    }
  }

  private playPadChord(mood: GameAudioMood): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== "running") return;

    const palette = MOOD_CHORDS[mood];
    const idx = this.chordIndex % palette.pads.length;
    this.chordIndex = (this.chordIndex + 1) % palette.pads.length;
    const notes = palette.pads[idx];
    const bassFreq = palette.bass[idx];
    const durSec = palette.intervalMs / 1000 + 1.6;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(palette.cutoff * 0.72, now);
    filter.frequency.linearRampToValueAtTime(palette.cutoff, now + durSec * 0.45);
    filter.frequency.linearRampToValueAtTime(palette.cutoff * 0.65, now + durSec);
    filter.Q.value = 1.2;

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.26, now + 1.2);
    chordGain.gain.linearRampToValueAtTime(0.18, now + durSec - 1.4);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

    filter.connect(chordGain);
    chordGain.connect(this.musicGain);

    // Warm sub bass
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = "sine";
    bass.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.32, now);
    bass.connect(bassGain);
    bassGain.connect(chordGain);
    bass.start(now);
    bass.stop(now + durSec + 0.05);
    this.activeAmbientNodes.add(bass);

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((i - 1.5) * 4.5, now);

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.09, now);

      osc.connect(voiceGain);
      voiceGain.connect(filter);
      osc.start(now);
      osc.stop(now + durSec + 0.05);
      this.activeAmbientNodes.add(osc);
      osc.onended = () => {
        this.activeAmbientNodes.delete(osc);
        voiceGain.disconnect();
      };
    });

    bass.onended = () => {
      this.activeAmbientNodes.delete(bass);
      bassGain.disconnect();
      filter.disconnect();
      chordGain.disconnect();
    };
  }

  private playArpNote(mood: GameAudioMood): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== "running" || this.settings.muted) return;

    const palette = MOOD_CHORDS[mood];
    const freq = palette.arp[Math.floor(Math.random() * palette.arp.length)];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 1.85);
    osc.onended = () => {
      gain.disconnect();
      osc.disconnect();
    };
  }

  private scheduleLoop(mood: GameAudioMood): void {
    this.clearAmbientTimers();
    const palette = MOOD_CHORDS[mood];
    this.playPadChord(mood);
    this.chordTimer = window.setInterval(() => {
      if (this.currentMood === mood) {
        this.playPadChord(mood);
      }
    }, palette.intervalMs);

    this.arpTimer = window.setInterval(() => {
      if (this.currentMood === mood && Math.random() < 0.7) {
        this.playArpNote(mood);
      }
    }, 1550);
  }

  startAmbient(mood: GameAudioMood): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sameMood = this.currentMood === mood;
    this.currentMood = mood;

    if (ctx.state === "suspended") {
      void ctx.resume().then(() => {
        if (this.currentMood === mood && !this.chordTimer) {
          this.scheduleLoop(mood);
        }
      });
      return;
    }

    if (sameMood && this.chordTimer !== null) return;
    this.scheduleLoop(mood);
  }

  stopAmbient(): void {
    this.currentMood = null;
    this.clearAmbientTimers();
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.activeAmbientNodes.forEach((node) => {
        try {
          node.stop?.(now + 0.15);
        } catch {
          // ignore
        }
      });
      this.activeAmbientNodes.clear();
    }
  }

  playVoicePip(characterId: string): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - this.lastVoicePipAt < 58) return;
    this.lastVoicePipAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== "running") return;

    const profile = CHARACTER_VOICES[characterId] || {
      baseFreq: 300,
      spread: 50,
      wave: "sine" as OscillatorType,
      duration: 0.038,
    };

    const now = ctx.currentTime;
    const freq = profile.baseFreq + (Math.random() - 0.5) * profile.spread;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile.wave;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + profile.duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration + 0.015);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + profile.duration + 0.02);
    osc.onended = () => {
      gain.disconnect();
      osc.disconnect();
    };
  }

  playSfx(kind: GameSfxKind): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const run = () => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;

      const tone = (
        freqStart: number,
        freqEnd: number,
        startOffset: number,
        dur: number,
        vol: number,
        wave: OscillatorType = "sine"
      ) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = wave;
        const t = now + startOffset;
        osc.frequency.setValueAtTime(freqStart, t);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
        }
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.02);
        osc.onended = () => {
          g.disconnect();
          osc.disconnect();
        };
      };

      switch (kind) {
        case "hover":
          tone(680, 740, 0, 0.035, 0.04, "sine");
          break;
        case "click":
          tone(520, 620, 0, 0.055, 0.1, "triangle");
          break;
        case "transition":
          tone(280, 560, 0, 0.14, 0.09, "sine");
          tone(420, 640, 0.04, 0.18, 0.06, "triangle");
          break;
        case "clue":
          tone(587.33, 587.33, 0, 0.18, 0.18, "triangle");
          tone(880, 880, 0.09, 0.24, 0.16, "sine");
          tone(1174.66, 1174.66, 0.18, 0.34, 0.12, "sine");
          break;
        case "trust_up":
          tone(440, 554.37, 0, 0.15, 0.16, "sine");
          tone(659.25, 659.25, 0.08, 0.26, 0.14, "triangle");
          break;
        case "trust_down":
          tone(329.63, 246.94, 0, 0.22, 0.15, "triangle");
          tone(220, 196, 0.09, 0.24, 0.12, "sine");
          break;
        case "secret":
          tone(392, 392, 0, 0.28, 0.18, "triangle");
          tone(523.25, 523.25, 0.1, 0.32, 0.18, "sine");
          tone(659.25, 659.25, 0.2, 0.38, 0.16, "sine");
          tone(783.99, 783.99, 0.3, 0.65, 0.16, "triangle");
          break;
        case "chapter":
          tone(261.63, 261.63, 0, 0.48, 0.18, "triangle");
          tone(392, 392, 0.12, 0.52, 0.15, "sine");
          tone(523.25, 523.25, 0.24, 0.65, 0.15, "sine");
          break;
        case "test":
          tone(523.25, 523.25, 0, 0.14, 0.22, "triangle");
          tone(659.25, 659.25, 0.11, 0.18, 0.22, "sine");
          tone(783.99, 783.99, 0.22, 0.32, 0.24, "triangle");
          break;
      }
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(run);
    } else {
      run();
    }
  }
}

export const gameAudio = new GameAudioEngine();
