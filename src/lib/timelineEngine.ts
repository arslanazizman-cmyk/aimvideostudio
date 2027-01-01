import type {
  AspectRatio,
  ClipColorAdjustments,
  ClipTransform,
  AudioClipSettings,
  EffectPreset,
  ResolutionPreset,
  SmartEditAction,
  StudioProject,
  SubtitleCue,
  TextOverlayConfig,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';

export const DEFAULT_COLOR: ClipColorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  exposure: 0,
  temperature: 0,
  tint: 0,
  sharpness: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
};

export const DEFAULT_TRANSFORM: ClipTransform = {
  scale: 1,
  x: 0,
  y: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
  maskShape: 'none',
  opacity: 1,
  chromaKeyEnabled: false,
  chromaKeyColor: '#00b140',
  chromaKeyThreshold: 40,
};

export const DEFAULT_AUDIO: AudioClipSettings = {
  volume: 1,
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
  loop: false,
  pitch: 0,
  pan: 0,
  noiseReduction: 0,
  echoRemoval: 0,
  reverb: 0,
  bass: 0,
  treble: 0,
  compressor: false,
  limiter: false,
  normalize: false,
  ducking: false,
  voiceEnhance: false,
};

export const DEFAULT_TEXT_STYLE: TextOverlayConfig = {
  content: 'Your Headline Here',
  fontFamily: 'Outfit',
  fontSize: 48,
  fontWeight: 700,
  color: '#ffffff',
  backgroundColor: '#000000',
  backgroundOpacity: 0.45,
  outlineColor: '#000000',
  outlineWidth: 0,
  shadow: true,
  align: 'center',
  letterSpacing: 0,
  lineHeight: 1.15,
  animation: 'fade',
  positionY: 50,
};

export function createDefaultTracks(): TimelineTrack[] {
  return [
    { id: 'track-text', name: 'Text & Titles', type: 'text', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-sub', name: 'Subtitles', type: 'subtitle', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-effect', name: 'Effects', type: 'effect', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-v2', name: 'Overlay / PIP', type: 'video-overlay', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-v1', name: 'Main Video', type: 'video-main', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-img', name: 'Images', type: 'image', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-vo', name: 'Voiceover', type: 'voiceover', locked: false, hidden: false, muted: false, volume: 1 },
    { id: 'track-music', name: 'Music', type: 'music', locked: false, hidden: false, muted: false, volume: 0.7 },
    { id: 'track-audio', name: 'SFX / Audio', type: 'audio', locked: false, hidden: false, muted: false, volume: 0.85 },
  ];
}

export function roundTime(value: number): number {
  return Math.max(0, Math.round(value * 100) / 100);
}

export function formatTimecode(seconds: number, showFrames = true, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (!showFrames) {
    return hrs > 0 ? `${pad(hrs)}:${pad(remMins)}:${pad(secs)}` : `${pad(remMins)}:${pad(secs)}`;
  }
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${pad(hrs)}:${pad(remMins)}:${pad(secs)}:${pad(frames)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function computeTimelineDuration(clips: TimelineClip[]): number {
  if (clips.length === 0) return 15;
  const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
  return Math.max(5, roundTime(maxEnd));
}

export function snapToGrid(time: number, targets: number[], threshold = 0.25): number {
  let best = roundTime(time);
  let bestDist = threshold;
  for (const t of targets) {
    const dist = Math.abs(t - time);
    if (dist < bestDist) {
      bestDist = dist;
      best = roundTime(t);
    }
  }
  return best;
}

export function splitClipAtTime(
  clips: TimelineClip[],
  clipId: string,
  playheadTime: number,
  idSuffix: string = String(Date.now()).slice(-6)
): TimelineClip[] {
  const index = clips.findIndex((c) => c.id === clipId);
  if (index === -1) return clips;
  const clip = clips[index];
  const minPiece = 0.25;
  const relativeSplit = playheadTime - clip.startTime;
  if (relativeSplit < minPiece || relativeSplit > clip.duration - minPiece) {
    return clips;
  }

  const firstDuration = roundTime(relativeSplit);
  const secondDuration = roundTime(clip.duration - firstDuration);

  const first: TimelineClip = {
    ...clip,
    duration: firstDuration,
  };

  const second: TimelineClip = {
    ...clip,
    id: `${clip.id}-p${idSuffix}`,
    name: `${clip.name} (2)`,
    startTime: roundTime(clip.startTime + firstDuration),
    duration: secondDuration,
    sourceOffset: roundTime(clip.sourceOffset + firstDuration * clip.speed),
  };

  const next = clips.slice();
  next.splice(index, 1, first, second);
  return next;
}

export function trimClip(
  clips: TimelineClip[],
  clipId: string,
  edge: 'start' | 'end',
  deltaSeconds: number,
  minDuration = 0.3
): TimelineClip[] {
  return clips.map((clip) => {
    if (clip.id !== clipId) return clip;
    if (edge === 'start') {
      const clampedDelta = Math.max(-clip.startTime, Math.min(clip.duration - minDuration, deltaSeconds));
      return {
        ...clip,
        startTime: roundTime(clip.startTime + clampedDelta),
        duration: roundTime(clip.duration - clampedDelta),
        sourceOffset: roundTime(Math.max(0, clip.sourceOffset + clampedDelta * clip.speed)),
      };
    }
    const nextDuration = Math.max(minDuration, clip.duration + deltaSeconds);
    return { ...clip, duration: roundTime(nextDuration) };
  });
}

export function duplicateClip(
  clips: TimelineClip[],
  clipId: string,
  newId: string = `clip-${Date.now()}-${Math.floor(Math.random() * 1000)}`
): TimelineClip[] {
  const target = clips.find((c) => c.id === clipId);
  if (!target) return clips;
  const copy: TimelineClip = {
    ...target,
    color: { ...target.color },
    transform: { ...target.transform },
    audio: { ...target.audio },
    text: target.text ? { ...target.text } : undefined,
    id: newId,
    name: `${target.name} Copy`,
    startTime: roundTime(target.startTime + target.duration + 0.1),
  };
  return [...clips, copy];
}

export function deleteClip(clips: TimelineClip[], clipId: string): TimelineClip[] {
  return clips.filter((c) => c.id !== clipId);
}

export function mergeWithNextClip(clips: TimelineClip[], clipId: string): TimelineClip[] {
  const target = clips.find((c) => c.id === clipId);
  if (!target) return clips;
  const sameTrack = clips
    .filter((c) => c.trackId === target.trackId && c.id !== clipId && c.startTime >= target.startTime)
    .sort((a, b) => a.startTime - b.startTime);
  if (sameTrack.length === 0) return clips;
  const neighbor = sameTrack[0];
  const mergedDuration = roundTime(Math.max(target.duration, neighbor.startTime + neighbor.duration - target.startTime));
  const merged: TimelineClip = {
    ...target,
    duration: mergedDuration,
    name: target.name.includes('Merged') ? target.name : `${target.name} (Merged)`,
  };
  return clips
    .filter((c) => c.id !== neighbor.id)
    .map((c) => (c.id === target.id ? merged : c));
}

export function buildCanvasFilterString(color: ClipColorAdjustments, preset: EffectPreset): string {
  let brightness = color.brightness + color.exposure * 0.5;
  let contrast = color.contrast + color.sharpness * 0.35;
  let saturation = color.saturation;
  let sepia = 0;
  let grayscale = 0;
  let hueRotate = color.tint * 0.5 + color.temperature * -0.15;
  let blur = color.blur;

  switch (preset) {
    case 'cinematic':
      contrast += 15;
      saturation -= 12;
      brightness -= 4;
      sepia += 12;
      break;
    case 'vintage':
      sepia += 42;
      contrast -= 6;
      saturation -= 25;
      break;
    case 'retro':
      contrast += 18;
      saturation += 20;
      hueRotate -= 14;
      sepia += 18;
      break;
    case 'bw':
      grayscale = 100;
      contrast += 18;
      break;
    case 'vhs':
      contrast += 12;
      saturation += 15;
      blur += 0.6;
      break;
    case 'film':
      contrast += 10;
      sepia += 16;
      saturation -= 8;
      break;
    case 'neon':
      contrast += 25;
      saturation += 45;
      break;
    case 'motion-blur':
      blur += 2.2;
      break;
    case 'light-leaks':
      brightness += 8;
      sepia += 14;
      break;
    default:
      break;
  }

  return [
    `brightness(${Math.max(10, Math.round(brightness))}%)`,
    `contrast(${Math.max(10, Math.round(contrast))}%)`,
    `saturate(${Math.max(0, Math.round(saturation))}%)`,
    grayscale > 0 ? `grayscale(${grayscale}%)` : '',
    sepia > 0 ? `sepia(${Math.min(100, Math.round(sepia))}%)` : '',
    hueRotate !== 0 ? `hue-rotate(${Math.round(hueRotate)}deg)` : '',
    blur > 0 ? `blur(${blur.toFixed(1)}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function generateSrt(cues: SubtitleCue[]): string {
  return cues
    .slice()
    .sort((a, b) => a.startSec - b.startSec)
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startSec)} --> ${formatSrtTime(cue.endSec)}\n${cue.text.trim()}\n`
    )
    .join('\n');
}

export function generateVtt(cues: SubtitleCue[]): string {
  const body = cues
    .slice()
    .sort((a, b) => a.startSec - b.startSec)
    .map(
      (cue) =>
        `${formatSrtTime(cue.startSec).replace(',', '.')} --> ${formatSrtTime(cue.endSec).replace(',', '.')}\n${cue.text.trim()}\n`
    )
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

export function getResolutionDimensions(resolution: ResolutionPreset, aspectRatio: AspectRatio): { width: number; height: number } {
  const baseHeights: Record<ResolutionPreset, number> = {
    '360p': 360,
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '1440p': 1440,
    '2160p': 2160,
  };
  const h = baseHeights[resolution] || 720;
  const ratios: Record<AspectRatio, number> = {
    '16:9': 16 / 9,
    '9:16': 9 / 16,
    '1:1': 1,
    '4:5': 4 / 5,
    '3:4': 3 / 4,
    '21:9': 21 / 9,
  };
  const r = ratios[aspectRatio] || 16 / 9;
  if (r < 1) {
    const width = Math.round(h / 2) * 2;
    const height = Math.round(width / r / 2) * 2;
    return { width, height };
  }
  const height = Math.round(h / 2) * 2;
  const width = Math.round(height * r / 2) * 2;
  return { width, height };
}

export function estimateExportSizeBytes(
  durationSec: number,
  videoBitrateMbps: number,
  audioBitrateKbps: number,
  audioOnly: boolean
): number {
  const totalBitsPerSec = (audioOnly ? 0 : videoBitrateMbps * 1_000_000) + audioBitrateKbps * 1000;
  return Math.round((totalBitsPerSec / 8) * Math.max(1, durationSec));
}

export function applySmartEditActions(project: StudioProject, actions: SmartEditAction[]): {
  project: StudioProject;
  appliedNotes: string[];
} {
  let next: StudioProject = {
    ...project,
    clips: project.clips.map((c) => ({
      ...c,
      color: { ...c.color },
      transform: { ...c.transform },
      audio: { ...c.audio },
      text: c.text ? { ...c.text } : undefined,
    })),
    subtitles: project.subtitles.map((s) => ({ ...s })),
  };
  const notes: string[] = [];

  for (const action of actions) {
    switch (action.type) {
      case 'trim_start': {
        const cut = Math.max(0.5, Number(action.valueNumber) || 2);
        next.clips = next.clips
          .map((c) => {
            if (c.startTime + c.duration <= cut) return null;
            if (c.startTime < cut) {
              const trimmed = cut - c.startTime;
              return {
                ...c,
                startTime: 0,
                duration: roundTime(c.duration - trimmed),
                sourceOffset: roundTime(c.sourceOffset + trimmed),
              };
            }
            return { ...c, startTime: roundTime(c.startTime - cut) };
          })
          .filter((c): c is TimelineClip => Boolean(c));
        notes.push(`Trimmed the first ${cut}s from the timeline.`);
        break;
      }
      case 'make_vertical':
        next.aspectRatio = '9:16';
        notes.push('Switched project aspect ratio to vertical 9:16.');
        break;
      case 'make_landscape':
        next.aspectRatio = '16:9';
        notes.push('Switched project aspect ratio to widescreen 16:9.');
        break;
      case 'make_square':
        next.aspectRatio = '1:1';
        notes.push('Switched project aspect ratio to square 1:1.');
        break;
      case 'add_title': {
        const text = action.valueText?.trim() || 'Featured Story';
        next.clips.push({
          id: `clip-title-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          trackId: 'track-text',
          name: `Title: ${text.slice(0, 18)}`,
          type: 'text',
          startTime: 0,
          duration: Math.min(5, Math.max(2, next.duration)),
          sourceOffset: 0,
          speed: 1,
          reversed: false,
          freezeFrame: false,
          stabilized: false,
          fadeIn: 0.4,
          fadeOut: 0.4,
          transitionIn: 'fade',
          transitionOut: 'fade',
          effectPreset: 'none',
          color: { ...DEFAULT_COLOR },
          transform: { ...DEFAULT_TRANSFORM },
          audio: { ...DEFAULT_AUDIO },
          text: { ...DEFAULT_TEXT_STYLE, content: text },
        });
        notes.push(`Added title overlay "${text}".`);
        break;
      }
      case 'add_music': {
        const presetId = action.valueText || 'cinematic-pulse';
        next.clips.push({
          id: `clip-music-${Date.now()}`,
          trackId: 'track-music',
          name: 'Background Score',
          type: 'audio',
          startTime: 0,
          duration: Math.max(8, next.duration),
          sourceOffset: 0,
          speed: 1,
          reversed: false,
          freezeFrame: false,
          stabilized: false,
          fadeIn: 1,
          fadeOut: 1.5,
          transitionIn: 'none',
          transitionOut: 'none',
          effectPreset: 'none',
          color: { ...DEFAULT_COLOR },
          transform: { ...DEFAULT_TRANSFORM },
          audio: { ...DEFAULT_AUDIO, volume: 0.45, loop: true, ducking: true },
          audioPresetId: presetId,
        });
        notes.push('Added background music track with auto-ducking.');
        break;
      }
      case 'enhance_audio':
        next.clips = next.clips.map((c) => ({
          ...c,
          audio: {
            ...c.audio,
            noiseReduction: Math.max(c.audio.noiseReduction, 65),
            voiceEnhance: true,
            normalize: true,
            compressor: true,
          },
        }));
        notes.push('Enabled noise reduction, voice clarity, compressor, and normalization.');
        break;
      case 'remove_silence': {
        let cursor = 0;
        const videoClips = next.clips
          .filter((c) => c.type === 'video' || c.type === 'image')
          .sort((a, b) => a.startTime - b.startTime)
          .map((c) => {
            const updated = { ...c, startTime: roundTime(cursor) };
            cursor += c.duration;
            return updated;
          });
        const others = next.clips.filter((c) => c.type !== 'video' && c.type !== 'image');
        next.clips = [...videoClips, ...others];
        notes.push('Compacted timeline gaps and silent intervals.');
        break;
      }
      case 'generate_captions':
        if (next.subtitles.length === 0) {
          next.subtitles = [
            { id: 'sub-auto-1', startSec: 0.5, endSec: 3.5, text: 'Welcome to this AIM VIDEO STUDIO edit.' },
            { id: 'sub-auto-2', startSec: 3.7, endSec: 7.2, text: 'Refine timing, styling, and audio in one workspace.' },
          ];
        }
        notes.push('Prepared subtitle track cues.');
        break;
      case 'apply_filter': {
        const preset = (['cinematic', 'vintage', 'retro', 'bw', 'vhs', 'film', 'neon'].includes(
          action.valueText || ''
        )
          ? action.valueText
          : 'cinematic') as EffectPreset;
        next.clips = next.clips.map((c) =>
          c.type === 'video' || c.type === 'image' ? { ...c, effectPreset: preset } : c
        );
        notes.push(`Applied ${preset} filter across visual clips.`);
        break;
      }
      case 'create_short_version': {
        const limitSec = Math.max(5, Math.min(60, Number(action.valueNumber) || 15));
        next.aspectRatio = '9:16';
        next.clips = next.clips
          .filter((c) => c.startTime < limitSec)
          .map((c) =>
            c.startTime + c.duration > limitSec ? { ...c, duration: roundTime(limitSec - c.startTime) } : c
          );
        notes.push(`Trimmed sequence to a ${limitSec}s vertical short.`);
        break;
      }
      case 'adjust_speed': {
        const spd = Math.max(0.25, Math.min(4, Number(action.valueNumber) || 1.25));
        next.clips = next.clips.map((c) =>
          c.type === 'video' ? { ...c, speed: spd, duration: roundTime(c.duration / (spd / c.speed)) } : c
        );
        notes.push(`Adjusted video clip speed to ${spd}x.`);
        break;
      }
      case 'set_fade': {
        const fade = Math.max(0.2, Math.min(4, Number(action.valueNumber) || 1));
        next.clips = next.clips.map((c) => ({ ...c, fadeIn: fade, fadeOut: fade }));
        notes.push(`Set ${fade}s fade in/out across clips.`);
        break;
      }
    }
  }

  next.duration = computeTimelineDuration(next.clips);
  next.updatedAt = new Date().toISOString();
  return { project: next, appliedNotes: notes };
}
