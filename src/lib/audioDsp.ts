export interface NoiseReductionParams {
  highPassHz: number;
  lowPassHz: number;
  gateThreshold: number;
  attenuationFloor: number;
  strength: number; // 0..1
}

export interface NoiseReductionResult {
  samples: Float32Array;
  noiseFloorBefore: number;
  noiseFloorAfter: number;
  estimatedReductionDb: number;
}

export interface DuckingOptions {
  amountDb: number; // negative dB attenuation, e.g. -12 (0 to -24)
  threshold: number; // 0.01..0.3 RMS trigger
  attackMs: number; // 10..200
  releaseMs: number; // 80..900
}

export interface DuckingWindow {
  startSec: number;
  endSec: number;
}

export interface DuckingResult {
  samples: Float32Array;
  gainCurve: Float32Array;
  maxDuckDb: number;
  activeDuckRatio: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export function computeNoiseReductionParams(strengthPercent: number): NoiseReductionParams {
  const strength = clamp(strengthPercent, 0, 100) / 100;
  return {
    strength,
    highPassHz: 55 + strength * 115, // 55Hz -> 170Hz rumble cut
    lowPassHz: 18000 - strength * 12200, // 18kHz -> 5.8kHz hiss cut
    gateThreshold: 0.004 + strength * 0.068, // soft noise-floor threshold
    attenuationFloor: 1 - strength * 0.86, // 1.0 (bypass) -> 0.14 (-17 dB floor)
  };
}

export function estimateNoiseFloorRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  const blockSize = Math.max(64, Math.min(512, Math.floor(samples.length / 20) || 64));
  const blockRms: number[] = [];

  for (let i = 0; i < samples.length; i += blockSize) {
    const end = Math.min(samples.length, i + blockSize);
    let sumSq = 0;
    for (let j = i; j < end; j += 1) {
      sumSq += samples[j] * samples[j];
    }
    blockRms.push(Math.sqrt(sumSq / Math.max(1, end - i)));
  }

  blockRms.sort((a, b) => a - b);
  const idx = Math.max(0, Math.floor(blockRms.length * 0.15));
  return blockRms[idx] || 0;
}

/**
 * Deterministic client-side noise reduction DSP:
 * 1) One-pole high-pass filter to reduce low-frequency hum & rumble
 * 2) One-pole low-pass filter to tame steady high-frequency hiss
 * 3) Smooth envelope-follower expander/gate to attenuate quiet background floor
 */
export function applyNoiseReductionToSamples(
  input: Float32Array,
  sampleRate: number,
  strengthPercent: number
): NoiseReductionResult {
  const out = new Float32Array(input.length);
  if (input.length === 0 || strengthPercent <= 0) {
    out.set(input);
    const floor = estimateNoiseFloorRms(input);
    return { samples: out, noiseFloorBefore: floor, noiseFloorAfter: floor, estimatedReductionDb: 0 };
  }

  const p = computeNoiseReductionParams(strengthPercent);
  const dt = 1 / Math.max(8000, sampleRate);

  const hpRc = 1 / (2 * Math.PI * p.highPassHz);
  const hpAlpha = hpRc / (hpRc + dt);

  const lpRc = 1 / (2 * Math.PI * p.lowPassHz);
  const lpAlpha = dt / (lpRc + dt);

  const envAttack = Math.exp(-1 / (sampleRate * 0.006)); // 6ms
  const envRelease = Math.exp(-1 / (sampleRate * 0.095)); // 95ms
  const gainAttack = Math.exp(-1 / (sampleRate * 0.008));
  const gainRelease = Math.exp(-1 / (sampleRate * 0.12));

  let prevX = 0;
  let hpY = 0;
  let lpY = 0;
  let env = 0;
  let currentGain = 1;

  for (let i = 0; i < input.length; i += 1) {
    const x = input[i];
    hpY = hpAlpha * (hpY + x - prevX);
    prevX = x;
    lpY = lpY + lpAlpha * (hpY - lpY);

    const absVal = Math.abs(lpY);
    if (absVal > env) {
      env = envAttack * env + (1 - envAttack) * absVal;
    } else {
      env = envRelease * env + (1 - envRelease) * absVal;
    }

    const targetGain =
      env >= p.gateThreshold
        ? 1
        : Math.max(p.attenuationFloor, (env / Math.max(0.0001, p.gateThreshold)) ** 1.35);

    if (targetGain > currentGain) {
      currentGain = gainAttack * currentGain + (1 - gainAttack) * targetGain;
    } else {
      currentGain = gainRelease * currentGain + (1 - gainRelease) * targetGain;
    }

    out[i] = lpY * currentGain;
  }

  const before = estimateNoiseFloorRms(input);
  const after = estimateNoiseFloorRms(out);
  const ratio = before > 1e-6 ? Math.max(0.01, after / before) : 1;
  const reductionDb = before > 1e-6 ? Math.max(0, Number((-20 * Math.log10(ratio)).toFixed(1))) : 0;

  return {
    samples: out,
    noiseFloorBefore: before,
    noiseFloorAfter: after,
    estimatedReductionDb: reductionDb,
  };
}

/**
 * Sidechain audio ducking: lowers music volume smoothly whenever voice/speech exceeds threshold.
 */
export function computeDuckingEnvelope(
  musicSamples: Float32Array,
  voiceSamples: Float32Array,
  sampleRate: number,
  options: DuckingOptions
): DuckingResult {
  const len = musicSamples.length;
  const out = new Float32Array(len);
  const gainCurve = new Float32Array(len);
  if (len === 0) {
    return { samples: out, gainCurve, maxDuckDb: 0, activeDuckRatio: 0 };
  }

  const minGain = dbToLinear(-Math.abs(clamp(options.amountDb, -24, 0)));
  const threshold = clamp(options.threshold, 0.005, 0.5);
  const attackCoeff = Math.exp(-1 / Math.max(1, sampleRate * (clamp(options.attackMs, 5, 300) / 1000)));
  const releaseCoeff = Math.exp(-1 / Math.max(1, sampleRate * (clamp(options.releaseMs, 40, 1200) / 1000)));
  const envDecay = Math.exp(-1 / Math.max(1, sampleRate * 0.03));

  let sidechainEnv = 0;
  let currentGain = 1;
  let minAppliedGain = 1;
  let duckedCount = 0;

  for (let i = 0; i < len; i += 1) {
    const v = i < voiceSamples.length ? Math.abs(voiceSamples[i]) : 0;
    sidechainEnv = Math.max(v, sidechainEnv * envDecay);

    const targetGain = sidechainEnv >= threshold ? minGain : 1;
    if (targetGain < currentGain) {
      currentGain = attackCoeff * currentGain + (1 - attackCoeff) * targetGain;
    } else {
      currentGain = releaseCoeff * currentGain + (1 - releaseCoeff) * targetGain;
    }

    gainCurve[i] = currentGain;
    out[i] = musicSamples[i] * currentGain;

    if (currentGain < minAppliedGain) minAppliedGain = currentGain;
    if (currentGain < 0.92) duckedCount += 1;
  }

  const maxDuckDb = minAppliedGain < 0.999 ? Number((20 * Math.log10(minAppliedGain)).toFixed(1)) : 0;
  return {
    samples: out,
    gainCurve,
    maxDuckDb,
    activeDuckRatio: duckedCount / len,
  };
}

/**
 * Timeline-window ducking: ducks music smoothly during active voiceover or subtitle time ranges.
 */
export function applyAudioDuckingByWindows(
  musicSamples: Float32Array,
  sampleRate: number,
  windows: DuckingWindow[],
  options: DuckingOptions
): DuckingResult {
  const voiceGuide = new Float32Array(musicSamples.length);
  for (const w of windows) {
    const startIdx = Math.max(0, Math.floor(w.startSec * sampleRate));
    const endIdx = Math.min(musicSamples.length, Math.ceil(w.endSec * sampleRate));
    for (let i = startIdx; i < endIdx; i += 1) {
      voiceGuide[i] = 1;
    }
  }
  return computeDuckingEnvelope(musicSamples, voiceGuide, sampleRate, {
    ...options,
    threshold: 0.25,
  });
}

export function downsampleEnvelope(curve: Float32Array, barCount = 80): number[] {
  if (curve.length === 0 || barCount <= 0) return [];
  const step = curve.length / barCount;
  const result: number[] = [];
  for (let i = 0; i < barCount; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.min(curve.length, Math.max(start + 1, Math.floor((i + 1) * step)));
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += curve[j];
    result.push(clamp(sum / Math.max(1, end - start), 0, 1));
  }
  return result;
}
