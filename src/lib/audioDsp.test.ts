import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAudioDuckingByWindows,
  applyNoiseReductionToSamples,
  computeDuckingEnvelope,
  computeNoiseReductionParams,
  downsampleEnvelope,
} from './audioDsp';

test('computeNoiseReductionParams scales cutoff frequencies and gate threshold smoothly', () => {
  const off = computeNoiseReductionParams(0);
  const max = computeNoiseReductionParams(100);
  assert.equal(off.strength, 0);
  assert.equal(off.attenuationFloor, 1);
  assert.ok(max.highPassHz > off.highPassHz);
  assert.ok(max.lowPassHz < off.lowPassHz);
  assert.ok(max.gateThreshold > off.gateThreshold);
  assert.ok(max.attenuationFloor < 0.25);
});

test('applyNoiseReductionToSamples suppresses low-level background noise while preserving louder speech tones', () => {
  const sr = 16000;
  const len = sr; // 1 second
  const signal = new Float32Array(len);

  for (let i = 0; i < len; i += 1) {
    // Low-amplitude hiss everywhere (pseudo-deterministic)
    const hiss = Math.sin(i * 1.97) * 0.015 + Math.cos(i * 3.11) * 0.012;
    // Strong vocal-range tone during middle 0.35s..0.75s
    const speech = i > sr * 0.35 && i < sr * 0.75 ? Math.sin((2 * Math.PI * 320 * i) / sr) * 0.6 : 0;
    signal[i] = speech + hiss;
  }

  const res = applyNoiseReductionToSamples(signal, sr, 80);
  assert.equal(res.samples.length, signal.length);
  assert.ok(res.noiseFloorAfter < res.noiseFloorBefore, 'noise floor should decrease');
  assert.ok(res.estimatedReductionDb > 2, 'should report measurable dB reduction');

  // Middle speech peak should stay strong
  let speechPeak = 0;
  for (let i = Math.floor(sr * 0.45); i < Math.floor(sr * 0.65); i += 1) {
    speechPeak = Math.max(speechPeak, Math.abs(res.samples[i]));
  }
  assert.ok(speechPeak > 0.4, `expected speech peak > 0.4, got ${speechPeak}`);
});

test('computeDuckingEnvelope attenuates music smoothly during loud voice segments', () => {
  const sr = 8000;
  const len = sr * 2;
  const music = new Float32Array(len).fill(0.5);
  const voice = new Float32Array(len);
  // Voice speaks from 0.5s to 1.2s
  for (let i = Math.floor(sr * 0.5); i < Math.floor(sr * 1.2); i += 1) {
    voice[i] = 0.7;
  }

  const res = computeDuckingEnvelope(music, voice, sr, {
    amountDb: -12,
    threshold: 0.1,
    attackMs: 30,
    releaseMs: 180,
  });

  assert.equal(res.samples.length, len);
  assert.ok(res.maxDuckDb <= -10, `expected duck <= -10 dB, got ${res.maxDuckDb}`);
  assert.ok(res.activeDuckRatio > 0.25);

  // During silence (start), music should stay near original 0.5
  assert.ok(res.samples[10] > 0.45);
  // During speech (0.9s), music should be attenuated significantly
  assert.ok(res.samples[Math.floor(sr * 0.9)] < 0.2);
});

test('applyAudioDuckingByWindows ducks music inside subtitle/voiceover windows and recovers after', () => {
  const sr = 8000;
  const len = sr * 3;
  const music = new Float32Array(len).fill(0.8);
  const res = applyAudioDuckingByWindows(
    music,
    sr,
    [{ startSec: 0.8, endSec: 1.8 }],
    { amountDb: -15, threshold: 0.2, attackMs: 25, releaseMs: 150 }
  );

  const envelope = downsampleEnvelope(res.gainCurve, 30);
  assert.equal(envelope.length, 30);
  assert.ok(envelope[2] > 0.95, 'before window should be near 1.0');
  assert.ok(envelope[13] < 0.3, 'inside window should be ducked');
  assert.ok(envelope[28] > 0.85, 'after window should recover');
});
