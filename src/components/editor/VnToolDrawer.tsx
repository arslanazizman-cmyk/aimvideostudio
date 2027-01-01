import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FlipHorizontal,
  FlipVertical,
  FolderPlus,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  EffectPreset,
  MediaAsset,
  SubtitleCue,
  TextOverlayConfig,
  TimelineClip,
  TransitionType,
} from '../../types/studio';
import {
  DEFAULT_COLOR,
  DEFAULT_TRANSFORM,
  formatBytes,
  generateSrt,
  generateVtt,
} from '../../lib/timelineEngine';
import { downloadBlob } from '../../lib/studioExport';
import { SafeImage } from '../common/SafeImage';

export type VnDrawerTab =
  | 'media'
  | 'ai'
  | 'filter'
  | 'adjust'
  | 'fx'
  | 'text'
  | 'subs'
  | 'speed'
  | 'transform'
  | 'mask'
  | 'audio'
  | null;

interface VnToolDrawerProps {
  activeTool: Exclude<VnDrawerTab, null>;
  selectedClip: TimelineClip | null;
  subtitles: SubtitleCue[];
  mediaAssets: MediaAsset[];
  folders: string[];
  activeFolder: string;
  mediaSearch: string;
  aiCommand: string;
  aiBusy: boolean;
  onClose: () => void;
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onUpdateSubtitles: (subs: SubtitleCue[]) => void;
  onAddTextOverlay: (preset: 'title' | 'lower-third' | 'end-screen') => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onRemoveMediaAsset: (id: string) => void;
  onRenameMediaAsset: (id: string, name: string) => void;
  onImportFiles: (files: FileList | null) => void;
  onCreateFolder: () => void;
  onFolderChange: (folder: string) => void;
  onMediaSearchChange: (q: string) => void;
  onAiCommandChange: (val: string) => void;
  onRunSmartEdit: (e: React.FormEvent) => void;
}

const ACCEPTED_TYPES =
  '.mp4,.mov,.avi,.mkv,.webm,.gif,.mp3,.wav,.aac,.m4a,.png,.jpg,.jpeg,.webp,video/*,audio/*,image/*';

const EFFECTS: { id: EffectPreset; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'retro', label: 'Retro' },
  { id: 'bw', label: 'B&W' },
  { id: 'vhs', label: 'VHS' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'film', label: 'Film' },
  { id: 'neon', label: 'Neon' },
  { id: 'rgb-split', label: 'RGB Split' },
  { id: 'motion-blur', label: 'Blur' },
  { id: 'light-leaks', label: 'Light Leak' },
  { id: 'camera-shake', label: 'Shake' },
];

const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'slide-left', label: 'Slide L' },
  { id: 'slide-right', label: 'Slide R' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Dn' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'blur', label: 'Blur' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'circle', label: 'Circle' },
  { id: 'glitch', label: 'Glitch' },
];

const TOOL_TITLES: Record<Exclude<VnDrawerTab, null>, string> = {
  media: 'Media Library',
  ai: 'AI Smart Edit',
  filter: 'Filters & Looks',
  adjust: 'Color Adjustments',
  fx: 'FX & Transitions',
  text: 'Text & Titles',
  subs: 'Subtitles & Captions',
  speed: 'Speed & Playback',
  transform: 'Crop, Scale & Fade',
  mask: 'Mask Shape',
  audio: 'Volume & Audio FX',
};

function DrawerSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1.5 min-w-0">
      <div className="flex justify-between gap-2 text-xs text-neutral-700 dark:text-neutral-300">
        <span className="truncate">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400 shrink-0">
          {Number.isInteger(step) ? value : value.toFixed(1)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </label>
  );
}

function NoClipHint({ message }: { message: string }) {
  return (
    <div className="py-8 px-2 text-center text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
      {message}
    </div>
  );
}

export function VnToolDrawer({
  activeTool,
  selectedClip,
  subtitles,
  mediaAssets,
  folders,
  activeFolder,
  mediaSearch,
  aiCommand,
  aiBusy,
  onClose,
  onUpdateClip,
  onUpdateSubtitles,
  onAddTextOverlay,
  onAddAssetToTimeline,
  onRemoveMediaAsset,
  onRenameMediaAsset,
  onImportFiles,
  onCreateFolder,
  onFolderChange,
  onMediaSearchChange,
  onAiCommandChange,
  onRunSmartEdit,
}: VnToolDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const update = (fn: (clip: TimelineClip) => TimelineClip) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, fn);
  };

  const filteredMedia = mediaAssets.filter((m) => {
    const matchFolder = activeFolder === 'All' || m.folder === activeFolder;
    const matchSearch = !mediaSearch.trim() || m.name.toLowerCase().includes(mediaSearch.toLowerCase());
    return matchFolder && matchSearch;
  });

  return (
    <div
      className="flex flex-col h-full min-h-0 bg-white dark:bg-[#121216] text-neutral-900 dark:text-neutral-100"
      role="region"
      aria-label={TOOL_TITLES[activeTool]}
    >
      {/* Panel Header */}
      <div className="min-h-10 py-1.5 px-3.5 border-b border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-neutral-900 dark:text-white whitespace-nowrap truncate">
            {TOOL_TITLES[activeTool]}
          </div>
          {selectedClip && !['media', 'ai', 'subs'].includes(activeTool) && (
            <div className="text-[11px] font-normal text-neutral-500 truncate">
              {selectedClip.name}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {activeTool === 'adjust' && selectedClip && (
            <button
              onClick={() => update((c) => ({ ...c, color: { ...DEFAULT_COLOR } }))}
              className="text-[11px] text-neutral-500 hover:text-red-600 inline-flex items-center gap-1 px-1.5 py-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
          {activeTool === 'transform' && selectedClip && (
            <button
              onClick={() => update((c) => ({ ...c, transform: { ...DEFAULT_TRANSFORM } }))}
              className="text-[11px] text-neutral-500 hover:text-red-600 inline-flex items-center gap-1 px-1.5 py-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 studio-btn-press"
            aria-label="Done editing tool"
          >
            <Check className="w-3 h-3" /> Done
          </button>
        </div>
      </div>

      {/* Scrollable Panel Body */}
      <div className="flex-1 min-h-0 px-3.5 py-3 overflow-y-auto overflow-x-hidden">
        {/* MEDIA LIBRARY */}
        {activeTool === 'media' && (
          <div className="space-y-3">
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_TYPES}
                className="hidden"
                onChange={(e) => {
                  onImportFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 studio-btn-press"
                >
                  <Upload className="w-3.5 h-3.5" /> Import
                </button>
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={mediaSearch}
                    onChange={(e) => onMediaSearchChange(e.target.value)}
                    placeholder="Search..."
                    aria-label="Search uploaded media"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-red-600"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {folders.map((folder) => {
                  const label =
                    folder === 'Sample Media' ? 'Samples' : folder === 'Sample Audio' ? 'Audio' : folder;
                  return (
                    <button
                      key={folder}
                      onClick={() => onFolderChange(folder)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        activeFolder === folder
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  onClick={onCreateFolder}
                  className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="New folder"
                  aria-label="Create media folder"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {filteredMedia.map((asset) => (
                <div
                  key={asset.id}
                  className="min-w-0 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 p-1.5 space-y-1.5"
                >
                  <div className="relative">
                    {asset.type === 'audio' ? (
                      <div className="w-full h-16 rounded bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-center text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        {asset.format}
                      </div>
                    ) : (
                      <SafeImage
                        src={asset.thumbnailUrl || asset.url}
                        alt={asset.name}
                        className="w-full h-16 rounded object-cover border border-neutral-200 dark:border-neutral-800"
                        fallbackTitle={asset.format}
                      />
                    )}
                    {!asset.isSample && (
                      <button
                        onClick={() => onRemoveMediaAsset(asset.id)}
                        className="absolute top-1 right-1 p-1 rounded bg-white/90 dark:bg-black/70 text-neutral-600 dark:text-neutral-300 hover:text-red-600"
                        aria-label={`Delete ${asset.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {renamingId === asset.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => {
                        if (renameValue.trim()) onRenameMediaAsset(asset.id, renameValue.trim());
                        setRenamingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (renameValue.trim()) onRenameMediaAsset(asset.id, renameValue.trim());
                          setRenamingId(null);
                        }
                      }}
                      className="w-full px-1 py-0.5 text-[10px] bg-white dark:bg-neutral-950 border border-red-500 rounded"
                    />
                  ) : (
                    <button
                      onDoubleClick={() => {
                        setRenamingId(asset.id);
                        setRenameValue(asset.name);
                      }}
                      className="block w-full text-left text-[11px] font-medium text-neutral-800 dark:text-neutral-200 truncate"
                      title="Double-click to rename"
                    >
                      {asset.name}
                    </button>
                  )}
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono tabular-nums text-neutral-500 truncate">
                      {asset.duration}s · {formatBytes(asset.sizeBytes)}
                    </span>
                    <button
                      onClick={() => onAddAssetToTimeline(asset)}
                      className="px-1.5 py-0.5 rounded bg-neutral-900 dark:bg-neutral-700 hover:bg-red-600 text-white text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0"
                    >
                      <Plus className="w-2.5 h-2.5" /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI SMART EDIT */}
        {activeTool === 'ai' && (
          <form onSubmit={onRunSmartEdit} className="space-y-3 py-1">
            <div className="relative">
              <Wand2 className="w-4 h-4 text-red-500 absolute left-3 top-3" />
              <textarea
                rows={4}
                value={aiCommand}
                onChange={(e) => onAiCommandChange(e.target.value)}
                placeholder='Tell AI what to edit, e.g. "Make vertical 9:16 & add title Summer Launch"'
                aria-label="AI Smart Video Editor command"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-600 resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={aiBusy || !aiCommand.trim()}
              className="w-full px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-semibold studio-btn-press"
            >
              {aiBusy ? 'Applying...' : 'Apply AI Edit'}
            </button>
          </form>
        )}

        {/* FILTERS */}
        {activeTool === 'filter' && (
          !selectedClip ? (
            <NoClipHint message="Select a video or image clip on the timeline to apply filters." />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {EFFECTS.map((fx) => (
                <button
                  key={fx.id}
                  onClick={() => update((c) => ({ ...c, effectPreset: fx.id }))}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all studio-btn-press ${
                    selectedClip.effectPreset === fx.id
                      ? 'bg-red-600 border-red-600 text-white shadow-sm'
                      : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-red-500/60'
                  }`}
                >
                  {fx.label}
                </button>
              ))}
            </div>
          )
        )}

        {/* COLOR ADJUSTMENTS */}
        {activeTool === 'adjust' && (
          !selectedClip ? (
            <NoClipHint message="Select a clip on the timeline to adjust color and lighting." />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-3.5">
              <DrawerSlider label="Brightness" value={selectedClip.color.brightness} min={50} max={150} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, brightness: v } }))} />
              <DrawerSlider label="Contrast" value={selectedClip.color.contrast} min={50} max={180} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, contrast: v } }))} />
              <DrawerSlider label="Saturation" value={selectedClip.color.saturation} min={0} max={200} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, saturation: v } }))} />
              <DrawerSlider label="Exposure" value={selectedClip.color.exposure} min={-50} max={50} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, exposure: v } }))} />
              <DrawerSlider label="Temperature" value={selectedClip.color.temperature} min={-50} max={50} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, temperature: v } }))} />
              <DrawerSlider label="Tint" value={selectedClip.color.tint} min={-50} max={50} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, tint: v } }))} />
              <DrawerSlider label="Sharpness" value={selectedClip.color.sharpness} min={0} max={100} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, sharpness: v } }))} />
              <DrawerSlider label="Blur" value={selectedClip.color.blur} min={0} max={16} unit="px" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, blur: v } }))} />
              <DrawerSlider label="Vignette" value={selectedClip.color.vignette} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, vignette: v } }))} />
              <DrawerSlider label="Film Grain" value={selectedClip.color.grain} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, grain: v } }))} />
            </div>
          )
        )}

        {/* FX & TRANSITIONS */}
        {activeTool === 'fx' && (
          !selectedClip ? (
            <NoClipHint message="Select a clip on the timeline to choose transitions." />
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Transition In</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TRANSITIONS.map((tr) => (
                    <button
                      key={tr.id}
                      onClick={() => update((c) => ({ ...c, transitionIn: tr.id }))}
                      className={`px-2 py-1.5 rounded-md text-xs border transition-colors truncate ${
                        selectedClip.transitionIn === tr.id
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-red-500/60'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Transition Out</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TRANSITIONS.map((tr) => (
                    <button
                      key={tr.id}
                      onClick={() => update((c) => ({ ...c, transitionOut: tr.id }))}
                      className={`px-2 py-1.5 rounded-md text-xs border transition-colors truncate ${
                        selectedClip.transitionOut === tr.id
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-red-500/60'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        )}

        {/* TEXT & TITLES */}
        {activeTool === 'text' && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => onAddTextOverlay('title')} className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Add Title
              </button>
              <button onClick={() => onAddTextOverlay('lower-third')} className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:border-red-500">
                + Lower Third
              </button>
              <button onClick={() => onAddTextOverlay('end-screen')} className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:border-red-500">
                + End Screen
              </button>
            </div>
            {selectedClip?.type === 'text' && selectedClip.text ? (
              <div className="space-y-3">
                <label className="block space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                  <span>Text Content</span>
                  <input
                    type="text"
                    value={selectedClip.text.content}
                    onChange={(e) => update((c) => ({ ...c, text: { ...c.text!, content: e.target.value } }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                  />
                </label>
                <label className="block space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                  <span>Animation</span>
                  <select
                    value={selectedClip.text.animation}
                    onChange={(e) => update((c) => ({ ...c, text: { ...c.text!, animation: e.target.value as TextOverlayConfig['animation'] } }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                  >
                    <option value="none">None</option>
                    <option value="fade">Fade</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="zoom">Zoom</option>
                    <option value="typewriter">Typewriter</option>
                  </select>
                </label>
                <DrawerSlider
                  label="Font Size"
                  value={selectedClip.text.fontSize}
                  min={18}
                  max={110}
                  unit="px"
                  onChange={(v) => update((c) => ({ ...c, text: { ...c.text!, fontSize: v } }))}
                />
              </div>
            ) : (
              <p className="text-[11px] text-neutral-500">Select a text clip on the timeline to edit its wording, animation, and size.</p>
            )}
          </div>
        )}

        {/* SUBTITLES */}
        {activeTool === 'subs' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() =>
                  onUpdateSubtitles([
                    ...subtitles,
                    { id: `sub-${Date.now()}`, startSec: subtitles.length ? subtitles[subtitles.length - 1].endSec + 0.2 : 0, endSec: (subtitles.length ? subtitles[subtitles.length - 1].endSec : 0) + 3.2, text: 'New subtitle line' },
                  ])
                }
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Caption
              </button>
              <button
                onClick={() => downloadBlob(new Blob([generateSrt(subtitles)], { type: 'text/plain' }), 'captions.srt')}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs inline-flex items-center gap-1 hover:border-red-500"
              >
                <Download className="w-3 h-3" /> SRT
              </button>
              <button
                onClick={() => downloadBlob(new Blob([generateVtt(subtitles)], { type: 'text/vtt' }), 'captions.vtt')}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs inline-flex items-center gap-1 hover:border-red-500"
              >
                <Download className="w-3 h-3" /> VTT
              </button>
            </div>
            <div className="space-y-2">
              {subtitles.map((cue) => (
                <div key={cue.id} className="space-y-1 p-2 rounded-lg bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-neutral-500">
                      {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                    </span>
                    <button
                      onClick={() => onUpdateSubtitles(subtitles.filter((s) => s.id !== cue.id))}
                      className="p-0.5 text-neutral-400 hover:text-red-600"
                      aria-label="Delete subtitle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cue.text}
                    onChange={(e) => onUpdateSubtitles(subtitles.map((s) => (s.id === cue.id ? { ...s, text: e.target.value } : s)))}
                    className="w-full px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SPEED */}
        {activeTool === 'speed' && (
          !selectedClip ? (
            <NoClipHint message="Select a clip on the timeline to change speed or duration." />
          ) : (
            <div className="space-y-4">
              <DrawerSlider label="Speed" value={selectedClip.speed} min={0.25} max={4} step={0.25} unit="x" onChange={(v) => update((c) => ({ ...c, speed: v }))} />
              <DrawerSlider label="Duration" value={selectedClip.duration} min={0.5} max={60} step={0.5} unit="s" onChange={(v) => update((c) => ({ ...c, duration: v }))} />
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Presets</div>
                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {[0.5, 1, 1.5, 2].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => update((c) => ({ ...c, speed: sp }))}
                      className={`px-2 py-1.5 rounded-md border font-mono ${
                        selectedClip.speed === sp ? 'bg-red-600 border-red-600 text-white' : 'border-neutral-300 dark:border-neutral-700 hover:border-red-500/60'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => update((c) => ({ ...c, stabilized: !c.stabilized }))}
                className={`w-full px-3 py-2 rounded-lg border text-xs font-medium ${
                  selectedClip.stabilized ? 'bg-red-600/10 border-red-500 text-red-600' : 'border-neutral-300 dark:border-neutral-700 hover:border-red-500/60'
                }`}
              >
                {selectedClip.stabilized ? 'Stabilization: On' : 'Enable Stabilization'}
              </button>
            </div>
          )
        )}

        {/* TRANSFORM / CROP / FADE */}
        {activeTool === 'transform' && (
          !selectedClip ? (
            <NoClipHint message="Select a clip to crop, rotate, zoom, flip, or fade." />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-3.5">
                <DrawerSlider label="Scale" value={Math.round(selectedClip.transform.scale * 100)} min={20} max={250} unit="%" onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, scale: v / 100 } }))} />
                <DrawerSlider label="Rotation" value={selectedClip.transform.rotation} min={-180} max={180} unit="°" onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, rotation: v } }))} />
                <DrawerSlider label="Opacity" value={Math.round(selectedClip.transform.opacity * 100)} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, opacity: v / 100 } }))} />
                <DrawerSlider label="Fade In" value={selectedClip.fadeIn} min={0} max={3} step={0.1} unit="s" onChange={(v) => update((c) => ({ ...c, fadeIn: v }))} />
                <DrawerSlider label="Fade Out" value={selectedClip.fadeOut} min={0} max={3} step={0.1} unit="s" onChange={(v) => update((c) => ({ ...c, fadeOut: v }))} />
                <DrawerSlider label="Crop L/R" value={selectedClip.transform.cropLeft} min={0} max={35} unit="%" onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, cropLeft: v, cropRight: v } }))} />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                <button
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 } }))}
                  className="px-2 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 inline-flex items-center justify-center gap-1 hover:border-red-500"
                >
                  <RotateCw className="w-3.5 h-3.5" /> 90°
                </button>
                <button
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, flipH: !c.transform.flipH } }))}
                  className={`px-2 py-1.5 rounded-md border inline-flex items-center justify-center gap-1 ${selectedClip.transform.flipH ? 'border-red-500 bg-red-500/10 text-red-600' : 'border-neutral-300 dark:border-neutral-700'}`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                </button>
                <button
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, flipV: !c.transform.flipV } }))}
                  className={`px-2 py-1.5 rounded-md border inline-flex items-center justify-center gap-1 ${selectedClip.transform.flipV ? 'border-red-500 bg-red-500/10 text-red-600' : 'border-neutral-300 dark:border-neutral-700'}`}
                >
                  <FlipVertical className="w-3.5 h-3.5" /> Flip V
                </button>
              </div>
            </div>
          )
        )}

        {/* MASK */}
        {activeTool === 'mask' && (
          !selectedClip ? (
            <NoClipHint message="Select a visual clip on the timeline to apply a mask." />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {(['none', 'circle', 'rounded', 'cinema'] as const).map((shape) => (
                <button
                  key={shape}
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, maskShape: shape } }))}
                  className={`px-3 py-2.5 rounded-lg border text-xs font-medium capitalize studio-btn-press ${
                    selectedClip.transform.maskShape === shape
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-red-500'
                  }`}
                >
                  {shape === 'none' ? 'No Mask' : shape}
                </button>
              ))}
            </div>
          )
        )}

        {/* AUDIO */}
        {activeTool === 'audio' && (
          !selectedClip ? (
            <NoClipHint message="Select any clip on the timeline to tune audio levels, noise reduction, and ducking." />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-3.5">
                <DrawerSlider label="Volume" value={Math.round(selectedClip.audio.volume * 100)} min={0} max={200} unit="%" onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, volume: v / 100 } }))} />
                <DrawerSlider label="Bass" value={selectedClip.audio.bass} min={-12} max={12} unit=" dB" onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, bass: v } }))} />
                <DrawerSlider label="Treble" value={selectedClip.audio.treble} min={-12} max={12} unit=" dB" onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, treble: v } }))} />
                <DrawerSlider label="Noise Reduction" value={selectedClip.audio.noiseReduction} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, noiseReduction: v } }))} />
              </div>
              <div className="space-y-2 pt-1 border-t border-neutral-200/80 dark:border-neutral-800">
                {(['ducking', 'muted', 'loop', 'normalize', 'voiceEnhance'] as const).map((flag) => {
                  const labels = {
                    ducking: 'Audio Ducking (under voice/subs)',
                    muted: 'Mute',
                    loop: 'Loop',
                    normalize: 'Normalize',
                    voiceEnhance: 'Voice Enhance',
                  };
                  return (
                    <label
                      key={flag}
                      className={`flex items-center gap-2 text-xs cursor-pointer ${
                        flag === 'ducking' ? 'font-semibold text-red-600 dark:text-red-400' : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedClip.audio[flag])}
                        onChange={(e) => update((c) => ({ ...c, audio: { ...c.audio, [flag]: e.target.checked } }))}
                        className="accent-red-600"
                      />
                      <span>{labels[flag]}</span>
                    </label>
                  );
                })}
                <p className="text-[11px] leading-relaxed text-neutral-500 pt-1">
                  Noise reduction &amp; ducking process automatically on WAV audio export.
                </p>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
