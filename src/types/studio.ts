export type AppPage =
  | 'home'
  | 'editor'
  | 'audio'
  | 'ai-tools'
  | 'ai-video'
  | 'ai-voice'
  | 'ai-subtitles'
  | 'ai-background'
  | 'ai-enhancer'
  | 'templates'
  | 'projects'
  | 'pricing'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'dashboard'
  | 'settings'
  | 'help'
  | 'contact'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'admin';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '3:4' | '21:9';
export type ResolutionPreset = '360p' | '480p' | '720p' | '1080p' | '1440p' | '2160p';
export type ExportFormat = 'webm' | 'mp4' | 'gif' | 'mp3' | 'wav' | 'srt' | 'vtt';

export type TrackType =
  | 'video-main'
  | 'video-overlay'
  | 'image'
  | 'audio'
  | 'voiceover'
  | 'music'
  | 'text'
  | 'subtitle'
  | 'effect';

export type TransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'crossfade'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'zoom'
  | 'blur'
  | 'wipe'
  | 'circle'
  | 'glitch';

export type EffectPreset =
  | 'none'
  | 'cinematic'
  | 'vintage'
  | 'retro'
  | 'bw'
  | 'vhs'
  | 'glitch'
  | 'film'
  | 'neon'
  | 'rgb-split'
  | 'motion-blur'
  | 'light-leaks'
  | 'camera-shake';

export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  folder: string;
  mimeType: string;
  format: string;
  duration: number;
  sizeBytes: number;
  url: string;
  thumbnailUrl?: string;
  isSample?: boolean;
  audioPresetId?: string;
  createdAt: string;
  width?: number;
  height?: number;
}

export interface ClipColorAdjustments {
  brightness: number; // 0..200 (100 default)
  contrast: number; // 0..200
  saturation: number; // 0..200
  exposure: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  sharpness: number; // 0..100
  blur: number; // 0..20
  vignette: number; // 0..100
  grain: number; // 0..100
}

export interface ClipTransform {
  scale: number; // 0.2..3
  x: number; // -100..100 %
  y: number; // -100..100 %
  rotation: number; // -180..180 deg
  flipH: boolean;
  flipV: boolean;
  cropTop: number; // 0..40 %
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  maskShape: 'none' | 'circle' | 'rounded' | 'cinema';
  opacity: number; // 0..1
  chromaKeyEnabled: boolean;
  chromaKeyColor: string;
  chromaKeyThreshold: number; // 0..100
}

export interface TextOverlayConfig {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  outlineColor: string;
  outlineWidth: number;
  shadow: boolean;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  animation: 'none' | 'fade' | 'slide-up' | 'typewriter' | 'zoom';
  positionY: number; // 10..90%
}

export interface AudioClipSettings {
  volume: number; // 0..2 (1 default)
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number;
  loop: boolean;
  pitch: number; // -12..12 semitones
  pan: number; // -1..1
  noiseReduction: number; // 0..100
  echoRemoval: number; // 0..100
  reverb: number; // 0..100
  bass: number; // -12..12 dB
  treble: number; // -12..12 dB
  compressor: boolean;
  limiter: boolean;
  normalize: boolean;
  ducking: boolean;
  voiceEnhance: boolean;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  mediaId?: string;
  name: string;
  type: 'video' | 'image' | 'audio' | 'text' | 'subtitle' | 'effect';
  startTime: number; // seconds on timeline
  duration: number; // visible duration on timeline
  sourceOffset: number; // trim start inside source
  speed: number; // 0.25..4
  reversed: boolean;
  freezeFrame: boolean;
  stabilized: boolean;
  fadeIn: number;
  fadeOut: number;
  transitionIn: TransitionType;
  transitionOut: TransitionType;
  effectPreset: EffectPreset;
  color: ClipColorAdjustments;
  transform: ClipTransform;
  text?: TextOverlayConfig;
  audio: AudioClipSettings;
  url?: string;
  thumbnailUrl?: string;
  audioPresetId?: string;
  colorTag?: string;
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  locked: boolean;
  hidden: boolean;
  muted: boolean;
  volume: number;
}

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface StudioProject {
  id: string;
  ownerId: string;
  title: string;
  aspectRatio: AspectRatio;
  resolution: ResolutionPreset;
  fps: number;
  duration: number;
  thumbnailUrl: string;
  status: 'draft' | 'editing' | 'exported';
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  subtitles: SubtitleCue[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VideoTemplate {
  id: string;
  title: string;
  category: string;
  aspectRatio: AspectRatio;
  duration: number;
  description: string;
  thumbnailUrl: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  audioPresetId: string;
  effectPreset: EffectPreset;
  isPro?: boolean;
}

export interface ExportSettings {
  filename: string;
  format: ExportFormat;
  resolution: ResolutionPreset;
  fps: 24 | 25 | 30 | 50 | 60;
  aspectRatio: AspectRatio;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
  codec: 'vp9' | 'vp8' | 'h264';
  quality: 'draft' | 'standard' | 'high' | 'master';
  audioOnly: boolean;
  includeSubtitles: boolean;
}

export interface ExportHistoryItem {
  id: string;
  projectId: string;
  filename: string;
  format: ExportFormat;
  resolution: string;
  fps: number;
  sizeBytes: number;
  createdAt: string;
}

export interface AiHistoryItem {
  id: string;
  tool: string;
  prompt: string;
  summary: string;
  createdAt: string;
}

export interface AudioLibraryTrack {
  id: string;
  title: string;
  category:
    | 'Background Music'
    | 'Cinematic'
    | 'Motivational'
    | 'Emotional'
    | 'Corporate'
    | 'Relaxing'
    | 'Horror SFX'
    | 'Transition SFX'
    | 'Whoosh SFX'
    | 'Notification SFX'
    | 'Nature Sounds'
    | 'Instrumental';
  duration: number;
  bpm?: number;
  mood: string;
  license: string;
  kind: 'music' | 'sfx';
}

export interface SmartEditAction {
  type:
    | 'trim_start'
    | 'make_vertical'
    | 'make_landscape'
    | 'make_square'
    | 'add_title'
    | 'add_music'
    | 'generate_captions'
    | 'enhance_audio'
    | 'remove_silence'
    | 'apply_filter'
    | 'create_short_version'
    | 'adjust_speed'
    | 'set_fade';
  valueNumber?: number;
  valueText?: string;
}
