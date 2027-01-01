import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraTransform,
  findActiveScene,
  normalizeMotionVideoPlan,
  seededRandom,
} from './motionVideoEngine';

test('normalizeMotionVideoPlan enforces total duration and safe hex/enum defaults', () => {
  const plan = normalizeMotionVideoPlan(
    {
      title: 'Neon Launch',
      style: 'Neon Cyber',
      scenes: [
        { durationSec: 2, headline: 'Step Into Future', bgStart: '#111827', bgMid: 'bad-color', accentColor: '#ef4444', effect: 'invalid_fx', camera: 'zoom-in', textAnimation: 'slide-up' },
        { durationSec: 4, headline: 'Built For Speed', bgStart: '#0f172a', effect: 'grid', camera: 'pan-left', textAnimation: 'fade' },
      ],
    },
    'Fallback prompt',
    9,
    '16:9'
  );

  assert.equal(plan.totalDurationSec, 9);
  assert.equal(plan.aspectRatio, '16:9');
  assert.equal(plan.scenes.length, 2);
  const sum = plan.scenes.reduce((acc, s) => acc + s.durationSec, 0);
  assert.ok(Math.abs(sum - 9) < 0.05, `Expected duration sum ~9, got ${sum}`);
  assert.equal(plan.scenes[0].effect, 'particles'); // invalid enum normalized
  assert.match(plan.scenes[0].bgMid, /^#[0-9a-fA-F]{6}$/); // bad hex normalized
  assert.equal(plan.scenes[1].effect, 'grid');
});

test('normalizeMotionVideoPlan creates fallback scene when AI returns empty scenes', () => {
  const plan = normalizeMotionVideoPlan({}, 'Sunset over calm ocean', 6, '9:16');
  assert.equal(plan.scenes.length, 1);
  assert.equal(plan.totalDurationSec, 6);
  assert.equal(plan.scenes[0].durationSec, 6);
  assert.equal(plan.aspectRatio, '9:16');
  assert.ok(plan.scenes[0].headline.includes('Sunset'));
});

test('findActiveScene transitions smoothly across scene boundaries', () => {
  const plan = normalizeMotionVideoPlan(
    {
      scenes: [
        { durationSec: 4, headline: 'Scene A', effect: 'aurora' },
        { durationSec: 4, headline: 'Scene B', effect: 'waves' },
      ],
    },
    'Demo',
    8,
    '16:9'
  );

  const start = findActiveScene(plan, 0.2);
  assert.equal(start.sceneIndex, 0);
  assert.equal(start.crossfadeAlpha, 0);

  const transition = findActiveScene(plan, 3.85);
  assert.equal(transition.sceneIndex, 0);
  assert.ok(transition.crossfadeAlpha > 0 && transition.crossfadeAlpha < 1);
  assert.equal(transition.nextScene?.headline, 'Scene B');

  const second = findActiveScene(plan, 5.5);
  assert.equal(second.sceneIndex, 1);
  assert.equal(second.scene.headline, 'Scene B');
});

test('computeCameraTransform eases zoom and pan predictably', () => {
  const start = computeCameraTransform('zoom-in', 0);
  const end = computeCameraTransform('zoom-in', 1);
  assert.ok(end.scale > start.scale);

  const panStart = computeCameraTransform('pan-left', 0);
  const panEnd = computeCameraTransform('pan-left', 1);
  assert.ok(panStart.translateX > panEnd.translateX);
});

test('seededRandom is deterministic for the same seed', () => {
  const r1 = seededRandom(42);
  const r2 = seededRandom(42);
  assert.equal(r1(), r2());
  assert.equal(r1(), r2());
});
