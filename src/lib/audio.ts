import type { MusicTrackData } from "../types/studio";

export interface AudioMixState {
  chords: boolean;
  melody: boolean;
  bass: boolean;
  drums: boolean;
  vocals?: boolean;
  vocalFx?: boolean;
  vocalDouble?: boolean;
}

const VOCAL_INTRO_OFFSET_SEC = 1.6;

function createStudioReverbBuffer(ctx: BaseAudioContext, seconds = 1.45, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // Slight gentle low-pass smoothing so the plate reverb feels warm, never metallic
      const white = Math.random() * 2 - 1;
      last = last * 0.42 + white * 0.58;
      data[i] = last * env * 0.65;
    }
  }
  return buffer;
}

interface VocalChainHandles {
  input: GainNode;
  setMix: (vocalVolume: number, active: boolean, fxEnabled: boolean, doubleEnabled: boolean) => void;
}

function buildVocalStudioChain(
  ctx: BaseAudioContext,
  destination: AudioNode,
  bpm: number,
  initialVolume: number,
  fxEnabled: boolean,
  doubleEnabled: boolean
): VocalChainHandles {
  const input = ctx.createGain();
  input.gain.value = 1.0;

  // High-pass cleanup (removes mud/rumble under vocals)
  const hpf = ctx.createBiquadFilter();
  hpf.type = "highpass";
  hpf.frequency.value = 110;
  hpf.Q.value = 0.7;

  // Warm low-mid body EQ
  const warmEq = ctx.createBiquadFilter();
  warmEq.type = "peaking";
  warmEq.frequency.value = 220;
  warmEq.Q.value = 1.0;
  warmEq.gain.value = 2.0;

  // Presence EQ so voice cuts cleanly over drums
  const presenceEq = ctx.createBiquadFilter();
  presenceEq.type = "peaking";
  presenceEq.frequency.value = 3200;
  presenceEq.Q.value = 1.1;
  presenceEq.gain.value = 2.6;

  // Studio air shelf
  const airEq = ctx.createBiquadFilter();
  airEq.type = "highshelf";
  airEq.frequency.value = 8500;
  airEq.gain.value = 2.0;

  // Gentle studio compressor to glue voice with the beat
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 14;
  comp.ratio.value = 3.8;
  comp.attack.value = 0.008;
  comp.release.value = 0.16;

  const dryBus = ctx.createGain();
  dryBus.gain.value = 1.0;

  // Warm studio plate reverb
  const reverb = ctx.createConvolver();
  reverb.buffer = createStudioReverbBuffer(ctx, 1.45, 2.6);
  const reverbFilter = ctx.createBiquadFilter();
  reverbFilter.type = "lowpass";
  reverbFilter.frequency.value = 4600;
  const reverbWet = ctx.createGain();
  reverbWet.gain.value = fxEnabled ? 0.24 : 0;

  // Subtle BPM-synced dotted-eighth echo/delay
  const dottedEighth = Math.max(0.14, Math.min(0.62, (60 / Math.max(60, Math.min(180, bpm))) * 0.75));
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = dottedEighth;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = "lowpass";
  delayFilter.frequency.value = 2900;
  const delayFeedback = ctx.createGain();
  delayFeedback.gain.value = 0.22;
  const delayWet = ctx.createGain();
  delayWet.gain.value = fxEnabled ? 0.14 : 0;

  // Optional vocal doubler (micro-delay thickening for chorus feel)
  const dblDelay = ctx.createDelay(0.1);
  dblDelay.delayTime.value = 0.017;
  const dblFilter = ctx.createBiquadFilter();
  dblFilter.type = "bandpass";
  dblFilter.frequency.value = 1450;
  dblFilter.Q.value = 0.55;
  const dblGain = ctx.createGain();
  dblGain.gain.value = doubleEnabled ? 0.34 : 0;

  const outGain = ctx.createGain();
  outGain.gain.value = Math.max(0, Math.min(1.8, initialVolume));

  input.connect(hpf);
  hpf.connect(warmEq);
  warmEq.connect(presenceEq);
  presenceEq.connect(airEq);
  airEq.connect(comp);

  comp.connect(dryBus);
  dryBus.connect(outGain);

  comp.connect(reverb);
  reverb.connect(reverbFilter);
  reverbFilter.connect(reverbWet);
  reverbWet.connect(outGain);

  comp.connect(delay);
  delay.connect(delayFilter);
  delayFilter.connect(delayFeedback);
  delayFeedback.connect(delay);
  delayFilter.connect(delayWet);
  delayWet.connect(outGain);

  comp.connect(dblDelay);
  dblDelay.connect(dblFilter);
  dblFilter.connect(dblGain);
  dblGain.connect(outGain);

  outGain.connect(destination);

  return {
    input,
    setMix: (vocalVolume, active, fxOn, doubleOn) => {
      const now = ctx.currentTime;
      outGain.gain.setTargetAtTime(active ? Math.max(0, Math.min(1.8, vocalVolume)) : 0, now, 0.04);
      reverbWet.gain.setTargetAtTime(active && fxOn ? 0.24 : 0, now, 0.05);
      delayWet.gain.setTargetAtTime(active && fxOn ? 0.14 : 0, now, 0.05);
      dblGain.gain.setTargetAtTime(active && doubleOn ? 0.34 : 0, now, 0.05);
    },
  };
}

async function decodeVocalBuffer(
  ctx: BaseAudioContext,
  base64?: string
): Promise<AudioBuffer | null> {
  if (!base64) return null;
  try {
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return await ctx.decodeAudioData(bytes.buffer.slice(0));
  } catch {
    return null;
  }
}

export type TrackSectionLabel = "Intro" | "Verso" | "Refrão" | "Ponte" | "Final";

export function getTrackSectionAt(elapsedSec: number, totalSec: number): TrackSectionLabel {
  const ratio = Math.max(0, Math.min(1, elapsedSec / Math.max(1, totalSec)));
  if (ratio < 0.1) return "Intro";
  if (ratio < 0.35) return "Verso";
  if (ratio < 0.65) return "Refrão";
  if (ratio < 0.85) return "Ponte";
  return "Final";
}

function getSectionDynamics(section: TrackSectionLabel): {
  padGain: number;
  melodyGain: number;
  bassGain: number;
  drumGain: number;
} {
  switch (section) {
    case "Intro":
      return { padGain: 0.08, melodyGain: 0.05, bassGain: 0.0, drumGain: 0.35 };
    case "Verso":
      return { padGain: 0.07, melodyGain: 0.12, bassGain: 0.15, drumGain: 0.8 };
    case "Refrão":
      return { padGain: 0.095, melodyGain: 0.17, bassGain: 0.21, drumGain: 1.0 };
    case "Ponte":
      return { padGain: 0.09, melodyGain: 0.1, bassGain: 0.11, drumGain: 0.5 };
    case "Final":
      return { padGain: 0.06, melodyGain: 0.08, bassGain: 0.08, drumGain: 0.45 };
  }
}

function getOscTypeForInstrument(instrument?: string): OscillatorType {
  const lower = (instrument || "").toLowerCase();
  if (lower.includes("piano") || lower.includes("rhodes")) return "triangle";
  if (lower.includes("cordas") || lower.includes("pad")) return "sawtooth";
  if (lower.includes("violão") || lower.includes("guitarra")) return "triangle";
  return "sine";
}

function getFilterFreqForAmbience(ambience?: string): number {
  const lower = (ambience || "").toLowerCase();
  if (lower.includes("lo-fi") || lower.includes("analóg")) return 850;
  if (lower.includes("ampla") || lower.includes("reverb")) return 1600;
  if (lower.includes("graves")) return 1050;
  return 1350;
}

function createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.22), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

interface PreparedTrack {
  bpm: number;
  stepDur: number;
  chords: number[][];
  kicks: Set<number>;
  snares: Set<number>;
  hihats: Set<number>;
  melodyMap: Map<number, Array<{ freq: number; dur: number }>>;
  bassMap: Map<number, Array<{ freq: number; dur: number }>>;
  leadOsc: OscillatorType;
  padFilterFreq: number;
}

function prepareTrack(track: MusicTrackData): PreparedTrack {
  const bpm = Math.max(60, Math.min(180, track.bpm || 110));
  const stepDur = 60 / bpm / 4;
  const chords = track.chordsFreq?.length ? track.chordsFreq : [[220, 261.63, 329.63]];
  const kicks = new Set(track.drums?.kick ?? [0, 4, 8, 12]);
  const snares = new Set(track.drums?.snare ?? [4, 12]);
  const hihats = new Set(track.drums?.hihat ?? [0, 2, 4, 6, 8, 10, 12, 14]);

  const melodyMap = new Map<number, Array<{ freq: number; dur: number }>>();
  for (const n of track.melody ?? []) {
    const key = ((n.step % 32) + 32) % 32;
    const arr = melodyMap.get(key) ?? [];
    arr.push({ freq: n.freq, dur: Math.max(1, n.dur || 2) });
    melodyMap.set(key, arr);
  }

  const bassMap = new Map<number, Array<{ freq: number; dur: number }>>();
  for (const b of track.bass ?? []) {
    const key = ((b.step % 32) + 32) % 32;
    const arr = bassMap.get(key) ?? [];
    arr.push({ freq: b.freq, dur: Math.max(1, b.dur || 3) });
    bassMap.set(key, arr);
  }

  return {
    bpm,
    stepDur,
    chords,
    kicks,
    snares,
    hihats,
    melodyMap,
    bassMap,
    leadOsc: getOscTypeForInstrument(track.leadInstrument),
    padFilterFreq: getFilterFreqForAmbience(track.ambience),
  };
}

function scheduleSingleStep(
  ctx: BaseAudioContext,
  master: GainNode,
  noiseBuffer: AudioBuffer,
  prep: PreparedTrack,
  step: number,
  t: number,
  elapsedSec: number,
  totalSec: number,
  mix: AudioMixState
): void {
  const step16 = step % 16;
  const step32 = step % 32;
  const section = getTrackSectionAt(elapsedSec, totalSec);
  const dyn = getSectionDynamics(section);
  const fadeOutMul =
    totalSec - elapsedSec < 6 ? Math.max(0.08, (totalSec - elapsedSec) / 6) : 1;

  // Pad chord every 8 steps
  if (mix.chords && step32 % 8 === 0) {
    const chordIdx = Math.floor(step32 / 8) % prep.chords.length;
    const chordFreqs = prep.chords[chordIdx] ?? [];
    const padLen = prep.stepDur * 8;
    for (const freq of chordFreqs) {
      if (!Number.isFinite(freq) || freq < 60 || freq > 2000) continue;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(prep.padFilterFreq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(dyn.padGain * fadeOutMul, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + padLen);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + padLen + 0.02);
    }
  }

  // Melody synth
  if (mix.melody && dyn.melodyGain > 0) {
    const melNotes = prep.melodyMap.get(step32);
    if (melNotes) {
      for (const m of melNotes) {
        if (!Number.isFinite(m.freq) || m.freq < 100 || m.freq > 2500) continue;
        const len = m.dur * prep.stepDur;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = prep.leadOsc;
        osc.frequency.setValueAtTime(m.freq, t);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(prep.leadOsc === "sawtooth" ? 1900 : 3200, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(dyn.melodyGain * fadeOutMul, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        osc.connect(filter);
        filter.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + len + 0.02);
      }
    }
  }

  // Bass synth
  if (mix.bass && dyn.bassGain > 0) {
    const bNotes = prep.bassMap.get(step32);
    if (bNotes) {
      for (const b of bNotes) {
        if (!Number.isFinite(b.freq) || b.freq < 35 || b.freq > 400) continue;
        const len = b.dur * prep.stepDur;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(b.freq, t);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(340, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(dyn.bassGain * fadeOutMul, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        osc.connect(filter);
        filter.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + len + 0.02);
      }
    }
  }

  // Drums
  if (mix.drums && dyn.drumGain > 0) {
    const dg = dyn.drumGain * fadeOutMul;
    if (prep.kicks.has(step16) && section !== "Intro") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.36 * dg, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    if (prep.snares.has(step16) && section !== "Intro") {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1800, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15 * dg, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + 0.16);
    }

    if (prep.hihats.has(step16)) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(6500, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055 * dg, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + 0.06);
    }
  }
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, length, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let pos = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      pos += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

/**
 * Renders a real playable WAV file for any duration up to 20 minutes (1200s).
 * Uses 44.1kHz stereo for <= 3 min, and 22.05kHz mono for longer tracks (> 3 min)
 * so even a full 20-minute export stays fast and light in the browser (~52 MB).
 */
export async function renderMusicToWavBlob(
  track: MusicTrackData,
  mix: AudioMixState = { chords: true, melody: true, bass: true, drums: true, vocals: true },
  onProgress?: (pct: number) => void,
  vocalVolume = 1.15
): Promise<Blob> {
  const duration = Math.min(1200, Math.max(15, track.durationSeconds || 30));
  const isLong = duration > 180;
  const sampleRate = isLong ? 22050 : 44100;
  const channels = isLong ? 1 : 2;
  const offline = new OfflineAudioContext(channels, Math.floor(sampleRate * duration), sampleRate);
  const master = offline.createGain();
  master.gain.value = 0.56;
  master.connect(offline.destination);

  const noiseBuffer = createNoiseBuffer(offline);
  const prep = prepareTrack(track);
  const totalSteps = Math.max(16, Math.floor((duration - 0.15) / prep.stepDur));

  onProgress?.(15);
  // Schedule instrumental bed (slightly ducked if vocals are present so voice sits crisp in front)
  const instBus = offline.createGain();
  instBus.gain.value = track.vocalAudioBase64 && mix.vocals !== false ? 0.68 : 1.0;
  instBus.connect(master);

  for (let step = 0; step < totalSteps; step++) {
    const t = 0.05 + step * prep.stepDur;
    scheduleSingleStep(offline, instBus, noiseBuffer, prep, step, t, t, duration, mix);
  }
  onProgress?.(45);

  if (track.vocalAudioBase64 && mix.vocals !== false) {
    const vocalBuf = await decodeVocalBuffer(offline, track.vocalAudioBase64);
    if (vocalBuf) {
      const vocalChain = buildVocalStudioChain(
        offline,
        master,
        prep.bpm,
        vocalVolume,
        mix.vocalFx !== false,
        mix.vocalDouble !== false
      );
      const src = offline.createBufferSource();
      src.buffer = vocalBuf;
      src.connect(vocalChain.input);
      const startAt = Math.min(duration - 0.2, VOCAL_INTRO_OFFSET_SEC);
      const availableDur = Math.max(0.2, duration - startAt);
      src.start(startAt, 0, Math.min(vocalBuf.duration, availableDur));
    }
  }
  onProgress?.(65);

  const rendered = await offline.startRendering();
  onProgress?.(88);
  const blob = audioBufferToWavBlob(rendered);
  onProgress?.(100);
  return blob;
}

/**
 * Streaming lookahead Web Audio player — mixes the real neural vocal track
 * directly on top of the instrumental beat with timeline seek & live mute toggles.
 */
export function playTrackLive(
  track: MusicTrackData,
  options: {
    startOffsetSec?: number;
    vocalVolume?: number;
    getMix?: () => AudioMixState;
    onTick?: (step16: number, elapsedSec: number, section: TrackSectionLabel) => void;
    onEnd?: () => void;
  }
): () => void {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.value = 0.56;
  master.connect(ctx.destination);

  const instBus = ctx.createGain();
  instBus.gain.value = track.vocalAudioBase64 ? 0.68 : 1.0;
  instBus.connect(master);

  const defaultMix: AudioMixState = {
    chords: true,
    melody: true,
    bass: true,
    drums: true,
    vocals: true,
    vocalFx: true,
    vocalDouble: true,
  };
  const initMix = options.getMix ? options.getMix() : defaultMix;
  const prep = prepareTrack(track);
  const vocalChain = buildVocalStudioChain(
    ctx,
    master,
    prep.bpm,
    options.vocalVolume ?? 1.15,
    initMix.vocalFx !== false,
    initMix.vocalDouble !== false
  );

  const noiseBuffer = createNoiseBuffer(ctx);
  const totalDuration = Math.min(1200, Math.max(15, track.durationSeconds || 30));
  const startOffset = Math.max(0, Math.min(totalDuration - 1, options.startOffsetSec ?? 0));

  const startCtxTime = ctx.currentTime + 0.08;
  let nextStep = Math.floor(startOffset / prep.stepDur);
  const endStep = Math.floor(totalDuration / prep.stepDur);
  let stopped = false;
  let vocalSource: AudioBufferSourceNode | null = null;

  // Decode and sync the studio-processed neural vocal track immediately
  if (track.vocalAudioBase64) {
    decodeVocalBuffer(ctx, track.vocalAudioBase64).then((buf) => {
      if (stopped || !buf) return;
      const nowElapsed = Math.max(0, ctx.currentTime - startCtxTime + startOffset);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(vocalChain.input);
      if (nowElapsed < VOCAL_INTRO_OFFSET_SEC) {
        const delay = VOCAL_INTRO_OFFSET_SEC - nowElapsed;
        src.start(ctx.currentTime + delay, 0);
      } else {
        const vocalSeek = nowElapsed - VOCAL_INTRO_OFFSET_SEC;
        if (vocalSeek < buf.duration - 0.1) {
          src.start(ctx.currentTime + 0.01, vocalSeek);
        } else {
          return;
        }
      }
      vocalSource = src;
    });
  }

  const scheduleAhead = 0.35; // 350ms lookahead
  const timerId = window.setInterval(() => {
    if (stopped) return;
    const mix = options.getMix ? options.getMix() : defaultMix;
    const vocalsActive = Boolean(track.vocalAudioBase64) && mix.vocals !== false;
    vocalChain.setMix(
      options.vocalVolume ?? 1.15,
      vocalsActive,
      mix.vocalFx !== false,
      mix.vocalDouble !== false
    );
    instBus.gain.setTargetAtTime(vocalsActive ? 0.68 : 1.0, ctx.currentTime, 0.04);

    const elapsedNow = Math.max(0, ctx.currentTime - startCtxTime + startOffset);
    const section = getTrackSectionAt(elapsedNow, totalDuration);
    const currentStep16 = Math.floor(elapsedNow / prep.stepDur) % 16;
    options.onTick?.(currentStep16, Math.min(totalDuration, elapsedNow), section);

    if (elapsedNow >= totalDuration || nextStep >= endStep) {
      stopped = true;
      window.clearInterval(timerId);
      try {
        vocalSource?.stop();
      } catch {
        // Ignore already stopped
      }
      ctx.close().catch(() => {});
      options.onEnd?.();
      return;
    }

    while (nextStep < endStep) {
      const stepRelTime = nextStep * prep.stepDur - startOffset;
      const stepCtxTime = startCtxTime + stepRelTime;
      if (stepCtxTime > ctx.currentTime + scheduleAhead) break;
      scheduleSingleStep(
        ctx,
        instBus,
        noiseBuffer,
        prep,
        nextStep,
        Math.max(ctx.currentTime + 0.01, stepCtxTime),
        nextStep * prep.stepDur,
        totalDuration,
        mix
      );
      nextStep++;
    }
  }, 85);

  return () => {
    stopped = true;
    window.clearInterval(timerId);
    try {
      vocalSource?.stop();
    } catch {
      // Ignore already stopped
    }
    ctx.close().catch(() => {});
  };
}
