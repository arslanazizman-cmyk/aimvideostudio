import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AUDIO,
  DEFAULT_COLOR,
  DEFAULT_TRANSFORM,
  applySmartEditActions,
  buildCanvasFilterString,
  computeTimelineDuration,
  createDefaultTracks,
  deleteClip,
  duplicateClip,
  estimateExportSizeBytes,
  formatTimecode,
  generateSrt,
  generateVtt,
  getResolutionDimensions,
  mergeWithNextClip,
  snapToGrid,
  splitClipAtTime,
  trimClip,
} from './timelineEngine';
import type { StudioProject, TimelineClip } from '../types/studio';

function makeClip(overrides: Partial<TimelineClip> = {}): TimelineClip {
  return {
    id: 'clip-1',
    trackId: 'track-v1',
    name: 'Scene 1',
    type: 'video',
    startTime: 0,
    duration: 10,
    sourceOffset: 0,
    speed: 1,
    reversed: false,
    freezeFrame: false,
    stabilized: false,
    fadeIn: 0,
    fadeOut: 0,
    transitionIn: 'none',
    transitionOut: 'none',
    effectPreset: 'none',
    color: { ...DEFAULT_COLOR },
    transform: { ...DEFAULT_TRANSFORM },
    audio: { ...DEFAULT_AUDIO },
    ...overrides,
  };
}

test('splitClipAtTime splits a clip accurately into two contiguous segments', () => {
  const result = splitClipAtTime([makeClip()], 'clip-1', 4, 'abc');
  assert.equal(result.length, 2);
  assert.equal(result[0].duration, 4);
  assert.equal(result[1].startTime, 4);
  assert.equal(result[1].duration, 6);
  assert.equal(result[1].sourceOffset, 4);
});

test('splitClipAtTime ignores split too close to clip edges', () => {
  const original = [makeClip()];
  assert.equal(splitClipAtTime(original, 'clip-1', 0.1).length, 1);
  assert.equal(splitClipAtTime(original, 'clip-1', 9.9).length, 1);
});

test('trimClip adjusts start/end boundaries and source offset safely', () => {
  const trimmedStart = trimClip([makeClip()], 'clip-1', 'start', 2);
  assert.equal(trimmedStart[0].startTime, 2);
  assert.equal(trimmedStart[0].duration, 8);
  assert.equal(trimmedStart[0].sourceOffset, 2);

  const trimmedEnd = trimClip(trimmedStart, 'clip-1', 'end', -3);
  assert.equal(trimmedEnd[0].duration, 5);
});

test('duplicateClip, mergeWithNextClip, and deleteClip work deterministically', () => {
  const duped = duplicateClip([makeClip()], 'clip-1', 'clip-2');
  assert.equal(duped.length, 2);
  assert.equal(duped[1].startTime, 10.1);

  const merged = mergeWithNextClip(duped, 'clip-1');
  assert.equal(merged.length, 1);
  assert.equal(merged[0].duration, 20.1);

  const deleted = deleteClip(merged, 'clip-1');
  assert.equal(deleted.length, 0);
});

test('snapToGrid snaps within threshold and leaves distant values unchanged', () => {
  assert.equal(snapToGrid(4.12, [0, 4, 8], 0.25), 4);
  assert.equal(snapToGrid(5.4, [0, 4, 8], 0.25), 5.4);
});

test('formatTimecode produces frame-accurate SMPTE strings', () => {
  assert.equal(formatTimecode(65.5, true, 30), '00:01:05:15');
  assert.equal(formatTimecode(125, false), '02:05');
});

test('generateSrt and generateVtt emit valid subtitle files', () => {
  const cues = [
    { id: '1', startSec: 0, endSec: 2.5, text: 'Hello studio' },
    { id: '2', startSec: 3, endSec: 6, text: 'Welcome aboard' },
  ];
  const srt = generateSrt(cues);
  assert.ok(srt.includes('00:00:00,000 --> 00:00:02,500'));
  assert.ok(srt.includes('Hello studio'));

  const vtt = generateVtt(cues);
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('00:00:03.000 --> 00:00:06.000'));
});

test('applySmartEditActions handles vertical crop, trim, title, and short version', () => {
  const project: StudioProject = {
    id: 'p1',
    ownerId: 'u1',
    title: 'Test Edit',
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 30,
    duration: 20,
    thumbnailUrl: '',
    status: 'draft',
    tracks: createDefaultTracks(),
    clips: [makeClip({ duration: 20 })],
    subtitles: [],
    createdAt: '',
    updatedAt: '',
  };

  const { project: updated, appliedNotes } = applySmartEditActions(project, [
    { type: 'trim_start', valueNumber: 5 },
    { type: 'make_vertical' },
    { type: 'add_title', valueText: 'Launch Reel' },
    { type: 'apply_filter', valueText: 'cinematic' },
  ]);

  assert.equal(updated.aspectRatio, '9:16');
  assert.equal(updated.clips.length, 2);
  assert.equal(updated.clips[0].duration, 15);
  assert.equal(updated.clips[0].effectPreset, 'cinematic');
  assert.equal(updated.clips[1].text?.content, 'Launch Reel');
  assert.equal(appliedNotes.length, 4);
  assert.equal(computeTimelineDuration(updated.clips), 15);
});

test('buildCanvasFilterString, resolution dimensions, and export size estimate', () => {
  const filter = buildCanvasFilterString(DEFAULT_COLOR, 'bw');
  assert.ok(filter.includes('grayscale(100%)'));

  const dims = getResolutionDimensions('1080p', '16:9');
  assert.equal(dims.width, 1920);
  assert.equal(dims.height, 1080);

  const vertDims = getResolutionDimensions('720p', '9:16');
  assert.equal(vertDims.width, 720);
  assert.equal(vertDims.height, 1280);

  const est = estimateExportSizeBytes(10, 8, 128, false);
  assert.ok(est > 10_000_000);
});
