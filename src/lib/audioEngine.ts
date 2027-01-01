import type { AudioLibraryTrack } from '../types/studio';
import {
  applyAudioDuckingByWindows,
  applyNoiseReductionToSamples,
  computeDuckingEnvelope,
  downsampleEnvelope,
  type DuckingOptions,
  type DuckingWindow,
} from './audioDsp';

// Properly licensed original procedural audio tracks generated client-side via Web Audio API
export const AUDIO_LIBRARY: AudioLibraryTrack[] = [
  { id: 'cinematic-pulse', title: 'Horizon Pulse', category: 'Cinematic', duration: 32, bpm: 92, mood: 'Epic, Wide', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'motivational-rise', title: 'Forward Momentum', category: 'Motivational', duration: 28, bpm: 118, mood: 'Driving, Bright', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'emotional-piano', title: 'Glass Rain', category: 'Emotional', duration: 30, bpm: 74, mood: 'Reflective, Warm', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'corporate-bed', title: 'Clean Summit', category: 'Corporate', duration: 24, bpm: 108, mood: 'Confident, Minimal', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'relaxing-ambient', title: 'Pacific Drift', category: 'Relaxing', duration: 36, bpm: 64, mood: 'Calm, Airy', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'bg-minimal', title: 'Midnight Grid', category: 'Background Music', duration: 30, bpm: 100, mood: 'Subtle, Modern', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'instrumental-lofi', title: 'Late Edit Loop', category: 'Instrumental', duration: 26, bpm: 84, mood: 'Chill, Textured', license: 'CC0 Studio Original (Procedural)', kind: 'music' },
  { id: 'sfx-horror', title: 'Dark Sub Riser', category: 'Horror SFX', duration: 4, mood: 'Tense, Low', license: 'CC0 Studio Original (Procedural)', kind: 'sfx' },
  { id: 'sfx-transition', title: 'Clean Sweep Cut', category: 'Transition SFX', duration: 1.4, mood: 'Sharp, Modern', license: 'CC0 Studio Original (Procedural)', kind: 'sfx' },
  { id: 'sfx-whoosh', title: 'Fast Air Whoosh', category: 'Whoosh SFX', duration: 1.1, mood: 'Energetic', license: 'CC0 Studio Original (Procedural)', kind: 'sfx' },
  { id: 'sfx-notification', title: 'Studio Chime', category: 'Notification SFX', duration: 1.0, mood: 'Crisp, Friendly', license: 'CC0 Studio Original (Procedural)', kind: 'sfx' },
  { id: 'sfx-nature', title: 'Coastal Breeze', category: 'Nature Sounds', duration: 12, mood: 'Organic, Soft', license: 'CC0 Studio Original (Procedural)', kind: 'sfx' },
];

export const AUDIO_CATEGORIES = [
  'All',
  'Background Music',
  'Cinematic',
  'Motivational',
  'Emotional',
  'Corporate',
  'Relaxing',
  'Instrumental',
  'Horror SFX',
  'Transition SFX',
  'Whoosh SFX',
  'Notification SFX',
  'Nature Sounds',
] as const;

let activePreview: { ctx: AudioContext; stop: () => void } | null = null;

export function stopAudioPreview() {
  if (activePreview) {
    try {
      activePreview.stop();
    } catch {
      // ignore
    }
    activePreview = null;
  }
}

export function generateWaveformPeaks(seed: string, barCount = 80): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const peaks: number[] = [];
  for (let i = 0; i < barCount; i += 1) {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    const norm = ((hash >>> 0) % 1000) / 1000;
    const envelope = Math.sin((i / barCount) * Math.PI);
    peaks.push(Math.max(0.12, Math.min(1, norm * 0.72 + envelope * 0.35)));
  }
  return peaks;
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderPresetToWavBlob(presetId: string, durationSec = 8): Promise<Blob> {
  const sampleRate = 44100;
  const safeDur = Math.max(1, Math.min(30, durationSec));
  const offline = new OfflineAudioContext(2, Math.floor(sampleRate * safeDur), sampleRate);

  const master = offline.createGain();
  master.gain.setValueAtTime(0.001, 0);
  master.gain.exponentialRampToValueAtTime(0.45, Math.min(0.4, safeDur * 0.15));
  master.gain.setValueAtTime(0.45, Math.max(0.5, safeDur - 0.8));
  master.gain.exponentialRampToValueAtTime(0.001, safeDur);
  master.connect(offline.destination);

  if (presetId.startsWith('sfx-whoosh') || presetId.startsWith('sfx-transition') || presetId === 'sfx-nature') {
    const noiseLen = Math.floor(sampleRate * safeDur);
    const noiseBuf = offline.createBuffer(1, noiseLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
    const src = offline.createBufferSource();
    src.buffer = noiseBuf;
    const filter = offline.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = presetId === 'sfx-nature' ? 0.8 : 2.6;
    filter.frequency.setValueAtTime(presetId === 'sfx-nature' ? 420 : 280, 0);
    filter.frequency.exponentialRampToValueAtTime(presetId === 'sfx-nature' ? 680 : 2600, safeDur * 0.5);
    filter.frequency.exponentialRampToValueAtTime(220, safeDur);
    src.connect(filter);
    filter.connect(master);
    src.start(0);
  } else if (presetId === 'sfx-notification') {
    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      const osc = offline.createOscillator();
      const gain = offline.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.3, idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, Math.min(safeDur, idx * 0.08 + 0.6));
      osc.connect(gain);
      gain.connect(master);
      osc.start(idx * 0.08);
      osc.stop(safeDur);
    });
  } else if (presetId === 'sfx-horror') {
    const osc = offline.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(42, 0);
    osc.frequency.exponentialRampToValueAtTime(110, safeDur);
    const filter = offline.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, 0);
    filter.frequency.exponentialRampToValueAtTime(640, safeDur);
    osc.connect(filter);
    filter.connect(master);
    osc.start(0);
    osc.stop(safeDur);
  } else {
    const chords: Record<string, number[][]> = {
      'cinematic-pulse': [[110, 164.81, 220], [130.81, 196, 261.63], [146.83, 220, 293.66], [98, 146.83, 196]],
      'motivational-rise': [[130.81, 196, 261.63], [146.83, 220, 293.66], [164.81, 246.94, 329.63], [196, 293.66, 392]],
      'emotional-piano': [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 196, 261.63], [196, 246.94, 293.66]],
      'corporate-bed': [[146.83, 220, 293.66], [164.81, 246.94, 329.63], [196, 293.66, 392], [146.83, 220, 293.66]],
      'relaxing-ambient': [[130.81, 164.81, 196], [110, 130.81, 164.81], [146.83, 174.61, 220], [130.81, 164.81, 246.94]],
      'bg-minimal': [[110, 164.81, 246.94], [123.47, 185, 246.94], [130.81, 196, 261.63], [110, 164.81, 220]],
      'instrumental-lofi': [[196, 246.94, 293.66], [164.81, 196, 246.94], [146.83, 174.61, 220], [130.81, 164.81, 196]],
    };
    const prog = chords[presetId] || chords['cinematic-pulse'];
    const barDur = 2;
    const totalBars = Math.ceil(safeDur / barDur);
    const lpf = offline.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = presetId === 'relaxing-ambient' ? 900 : 1800;
    lpf.connect(master);

    for (let bar = 0; bar < totalBars; bar += 1) {
      const start = bar * barDur;
      if (start >= safeDur) break;
      const chord = prog[bar % prog.length];
      chord.forEach((freq, noteIdx) => {
        const osc = offline.createOscillator();
        const g = offline.createGain();
        osc.type = presetId === 'emotional-piano' ? 'triangle' : noteIdx === 0 ? 'sawtooth' : 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.001, start);
        g.gain.exponentialRampToValueAtTime(noteIdx === 0 ? 0.14 : 0.08, start + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, Math.min(safeDur, start + barDur));
        osc.connect(g);
        g.connect(lpf);
        osc.start(start);
        osc.stop(Math.min(safeDur, start + barDur));
      });
    }
  }

  const rendered = await offline.startRendering();
  return encodeWavFromAudioBuffer(rendered);
}

export interface ProcessedNoiseResult {
  blob: Blob;
  estimatedReductionDb: number;
  noiseFloorBefore: number;
  noiseFloorAfter: number;
  durationSec: number;
}

export interface ProcessedDuckingResult {
  blob: Blob;
  maxDuckDb: number;
  activeDuckRatio: number;
  envelopeBars: number[];
  durationSec: number;
}

export function encodeWavFromChannels(channels: Float32Array[], sampleRate: number): Blob {
  const numChannels = Math.min(2, Math.max(1, channels.length));
  const numFrames = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const arr = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arr);
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function processAudioBlobWithNoiseReduction(
  blob: Blob,
  strengthPercent: number
): Promise<ProcessedNoiseResult> {
  const decoded = await decodeAudioBlob(blob);
  const channels: Float32Array[] = [];
  let reductionDb = 0;
  let floorBefore = 0;
  let floorAfter = 0;

  for (let ch = 0; ch < Math.min(2, decoded.numberOfChannels); ch += 1) {
    const res = applyNoiseReductionToSamples(decoded.getChannelData(ch), decoded.sampleRate, strengthPercent);
    channels.push(res.samples);
    if (ch === 0) {
      reductionDb = res.estimatedReductionDb;
      floorBefore = res.noiseFloorBefore;
      floorAfter = res.noiseFloorAfter;
    }
  }

  return {
    blob: encodeWavFromChannels(channels, decoded.sampleRate),
    estimatedReductionDb: reductionDb,
    noiseFloorBefore: floorBefore,
    noiseFloorAfter: floorAfter,
    durationSec: decoded.duration,
  };
}

export async function processAudioBlobWithDucking(
  musicBlob: Blob,
  options: DuckingOptions,
  voiceBlob?: Blob | null,
  windows?: DuckingWindow[]
): Promise<ProcessedDuckingResult> {
  const musicBuf = await decodeAudioBlob(musicBlob);
  const sr = musicBuf.sampleRate;
  const numChannels = Math.min(2, musicBuf.numberOfChannels);

  let voiceMono: Float32Array | null = null;
  if (voiceBlob) {
    const vBuf = await decodeAudioBlob(voiceBlob);
    voiceMono = new Float32Array(musicBuf.length);
    const src = vBuf.getChannelData(0);
    const ratio = vBuf.sampleRate / sr;
    for (let i = 0; i < voiceMono.length; i += 1) {
      const idx = Math.floor(i * ratio);
      voiceMono[i] = idx < src.length ? src[idx] : 0;
    }
  }

  const outChannels: Float32Array[] = [];
  let maxDuckDb = 0;
  let activeDuckRatio = 0;
  let envelopeBars: number[] = [];

  for (let ch = 0; ch < numChannels; ch += 1) {
    const mData = musicBuf.getChannelData(ch);
    const ducked = voiceMono
      ? computeDuckingEnvelope(mData, voiceMono, sr, options)
      : applyAudioDuckingByWindows(
          mData,
          sr,
          windows && windows.length > 0
            ? windows
            : [
                { startSec: 1.0, endSec: Math.min(musicBuf.duration - 0.5, 3.2) },
                { startSec: Math.min(musicBuf.duration * 0.55, 4.5), endSec: Math.min(musicBuf.duration - 0.4, 7.0) },
              ],
          options
        );

    // If a real voice track is attached, mix voice on top of ducked music
    if (voiceMono) {
      const mixed = new Float32Array(mData.length);
      for (let i = 0; i < mixed.length; i += 1) {
        mixed[i] = Math.max(-1, Math.min(1, ducked.samples[i] + voiceMono[i] * 0.95));
      }
      outChannels.push(mixed);
    } else {
      outChannels.push(ducked.samples);
    }

    if (ch === 0) {
      maxDuckDb = ducked.maxDuckDb;
      activeDuckRatio = ducked.activeDuckRatio;
      envelopeBars = downsampleEnvelope(ducked.gainCurve, 64);
    }
  }

  return {
    blob: encodeWavFromChannels(outChannels, sr),
    maxDuckDb,
    activeDuckRatio,
    envelopeBars,
    durationSec: musicBuf.duration,
  };
}

export async function renderPresetWithDsp(
  presetId: string,
  durationSec: number,
  noiseReductionPct: number,
  duckingEnabled: boolean,
  duckingOptions: DuckingOptions,
  duckWindows?: DuckingWindow[]
): Promise<Blob> {
  const baseBlob = await renderPresetToWavBlob(presetId, durationSec);
  let workingBlob = baseBlob;

  if (noiseReductionPct > 0) {
    const nr = await processAudioBlobWithNoiseReduction(workingBlob, noiseReductionPct);
    workingBlob = nr.blob;
  }

  if (duckingEnabled) {
    const dk = await processAudioBlobWithDucking(workingBlob, duckingOptions, null, duckWindows);
    workingBlob = dk.blob;
  }

  return workingBlob;
}

export async function previewAudioBlob(blob: Blob, onEnded?: () => void): Promise<void> {
  stopAudioPreview();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.volume = 0.85;
  const ctx = new AudioContext();
  activePreview = {
    ctx,
    stop: () => {
      audio.pause();
      URL.revokeObjectURL(url);
      ctx.close().catch(() => {});
    },
  };
  audio.onended = () => {
    stopAudioPreview();
    onEnded?.();
  };
  await audio.play();
}

export async function previewAudioPreset(presetId: string, onEnded?: () => void): Promise<void> {
  stopAudioPreview();
  const track = AUDIO_LIBRARY.find((t) => t.id === presetId);
  const dur = track?.kind === 'sfx' ? Math.max(1, track.duration) : 6;
  const blob = await renderPresetToWavBlob(presetId, dur);
  await previewAudioBlob(blob, onEnded);
}
