import { useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Merge,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { TimelineClip, TimelineTrack } from '../../types/studio';
import { formatTimecode, snapToGrid } from '../../lib/timelineEngine';
import { generateWaveformPeaks } from '../../lib/audioEngine';

interface EditorTimelineProps {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  duration: number;
  playheadTime: number;
  selectedClipId: string | null;
  zoom: number;
  snapping: boolean;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMerge: () => void;
  onCopyClip: () => void;
  onPasteClip: () => void;
  canPaste: boolean;
  onZoomChange: (zoom: number) => void;
  onToggleSnapping: () => void;
  onToggleTrackFlag: (trackId: string, flag: 'locked' | 'hidden' | 'muted') => void;
  onMoveClip: (clipId: string, newStartTime: number, commit?: boolean) => void;
  onTrimClip: (clipId: string, edge: 'start' | 'end', deltaSec: number) => void;
  compactHeader?: boolean;
}

const TRACK_COLORS: Record<string, string> = {
  text: 'bg-amber-600/85 border-amber-400/50',
  subtitle: 'bg-sky-700/85 border-sky-400/40',
  effect: 'bg-fuchsia-700/80 border-fuchsia-400/40',
  'video-overlay': 'bg-red-700/85 border-red-400/50',
  'video-main': 'bg-red-600/90 border-red-400/60',
  image: 'bg-rose-700/85 border-rose-400/40',
  voiceover: 'bg-emerald-700/85 border-emerald-400/40',
  music: 'bg-teal-800/85 border-teal-400/40',
  audio: 'bg-emerald-800/85 border-emerald-400/40',
};

export function EditorTimeline({
  tracks,
  clips,
  duration,
  playheadTime,
  selectedClipId,
  zoom,
  snapping,
  onSeek,
  onSelectClip,
  onSplit,
  onDuplicate,
  onDelete,
  onMerge,
  onCopyClip,
  onPasteClip,
  canPaste,
  onZoomChange,
  onToggleSnapping,
  onToggleTrackFlag,
  onMoveClip,
  onTrimClip,
  compactHeader = false,
}: EditorTimelineProps) {
  const pxPerSec = 52 * zoom;
  const totalWidth = Math.max(900, Math.ceil((duration + 6) * pxPerSec));
  const laneRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState<{
    clipId: string;
    mode: 'move' | 'trim-start' | 'trim-end';
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  const handleRulerPointer = (clientX: number) => {
    const rect = laneRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, clientX - rect.left);
    onSeek(Math.max(0, Math.min(duration + 4, x / pxPerSec)));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const deltaPx = e.clientX - dragging.startX;
    const deltaSec = deltaPx / pxPerSec;

    if (dragging.mode === 'move') {
      const rawStart = Math.max(0, dragging.origStart + deltaSec);
      const targets = [0, playheadTime, ...clips.filter((c) => c.id !== dragging.clipId).flatMap((c) => [c.startTime, c.startTime + c.duration])];
      const snapped = snapping ? snapToGrid(rawStart, targets, 0.25) : Math.round(rawStart * 100) / 100;
      onMoveClip(dragging.clipId, snapped, false);
    } else if (dragging.mode === 'trim-start') {
      onTrimClip(dragging.clipId, 'start', deltaSec);
      setDragging((prev) => (prev ? { ...prev, startX: e.clientX } : null));
    } else {
      onTrimClip(dragging.clipId, 'end', deltaSec);
      setDragging((prev) => (prev ? { ...prev, startX: e.clientX } : null));
    }
  };

  const handlePointerUp = () => {
    if (dragging) setDragging(null);
  };

  const rulerTicks: number[] = [];
  const tickStep = zoom < 0.7 ? 5 : zoom > 1.6 ? 1 : 2;
  for (let t = 0; t <= duration + 6; t += tickStep) rulerTicks.push(t);

  return (
    <section
      className="flex flex-col h-[186px] border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D0D10] select-none shrink-0"
      aria-label="Multitrack timeline"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Timeline Action Bar */}
      <div className="h-9 px-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121216] flex items-center justify-between gap-2 overflow-x-auto shrink-0">
        {compactHeader ? (
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-600 dark:text-neutral-400 shrink-0">
            <span className="font-sans font-semibold text-neutral-800 dark:text-neutral-200">Timeline</span>
            <span className="text-neutral-300 dark:text-neutral-700">|</span>
            <span>{clips.length} clips</span>
            <span className="text-neutral-300 dark:text-neutral-700">·</span>
            <span>{formatTimecode(playheadTime, true)}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onSplit}
              disabled={!selectedClipId}
              className="px-2.5 py-1 rounded text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-35 flex items-center gap-1.5 whitespace-nowrap"
              title="Split clip at playhead (S)"
            >
              <Scissors className="w-3.5 h-3.5 text-red-500" /> Split
            </button>
            <button
              onClick={onDuplicate}
              disabled={!selectedClipId}
              className="px-2 py-1 rounded text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-35 flex items-center gap-1 whitespace-nowrap"
              title="Duplicate selected clip (Ctrl+D)"
            >
              <Copy className="w-3.5 h-3.5" /> Duplicate
            </button>
            <button
              onClick={onMerge}
              disabled={!selectedClipId}
              className="px-2 py-1 rounded text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-35 flex items-center gap-1 whitespace-nowrap"
              title="Merge with next clip on same track"
            >
              <Merge className="w-3.5 h-3.5" /> Merge
            </button>
            <button
              onClick={onCopyClip}
              disabled={!selectedClipId}
              className="px-2 py-1 rounded text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-35 whitespace-nowrap"
            >
              Copy
            </button>
            <button
              onClick={onPasteClip}
              disabled={!canPaste}
              className="px-2 py-1 rounded text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 disabled:opacity-35 whitespace-nowrap"
            >
              Paste
            </button>
            <button
              onClick={onDelete}
              disabled={!selectedClipId}
              className="px-2 py-1 rounded text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-35 flex items-center gap-1 whitespace-nowrap"
              title="Delete selected clip (Delete)"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onToggleSnapping}
            className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors ${
              snapping
                ? 'bg-red-600/12 text-red-600 dark:bg-red-600/20 dark:text-red-400'
                : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
            aria-pressed={snapping}
            title="Toggle timeline snapping"
          >
            <Magnet className="w-3.5 h-3.5" /> Snap
          </button>
          <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-800" />
          <button
            onClick={() => onZoomChange(Math.max(0.4, Math.round((zoom - 0.25) * 100) / 100))}
            className="p-1 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
            aria-label="Zoom out timeline"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400 w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => onZoomChange(Math.min(3, Math.round((zoom + 0.25) * 100) / 100))}
            className="p-1 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
            aria-label="Zoom in timeline"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Track Headers + Scrollable Lanes */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Header Column */}
        <div className="w-36 sm:w-40 shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#111115] overflow-y-auto">
          <div className="h-6 border-b border-neutral-200 dark:border-neutral-800 px-3 flex items-center text-[10px] font-mono text-neutral-500">
            {formatTimecode(playheadTime, true)}
          </div>
          {tracks.map((track) => (
            <div
              key={track.id}
              className="h-8 px-2.5 border-b border-neutral-200/70 dark:border-neutral-800/70 flex items-center justify-between gap-1 text-[11px] text-neutral-700 dark:text-neutral-300"
            >
              <span className="truncate font-medium">{track.name}</span>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  onClick={() => onToggleTrackFlag(track.id, 'locked')}
                  className={`p-0.5 rounded ${track.locked ? 'text-amber-500' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
                  aria-label={`${track.locked ? 'Unlock' : 'Lock'} ${track.name}`}
                >
                  {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => onToggleTrackFlag(track.id, 'hidden')}
                  className={`p-0.5 rounded ${track.hidden ? 'text-red-500' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
                  aria-label={`${track.hidden ? 'Show' : 'Hide'} ${track.name}`}
                >
                  {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </button>
                <button
                  onClick={() => onToggleTrackFlag(track.id, 'muted')}
                  className={`p-0.5 rounded ${track.muted ? 'text-red-500' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
                  aria-label={`${track.muted ? 'Unmute' : 'Mute'} ${track.name}`}
                >
                  {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Lanes */}
        <div className="flex-1 overflow-auto relative bg-white dark:bg-[#0A0A0C]">
          <div ref={laneRef} style={{ width: `${totalWidth}px` }} className="relative min-h-full">
            {/* Ruler */}
            <div
              onPointerDown={(e) => handleRulerPointer(e.clientX)}
              className="h-6 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100/90 dark:bg-[#101014] relative cursor-ew-resize sticky top-0 z-20"
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSec}px` }}
                  className="absolute top-0 h-full border-l border-neutral-300 dark:border-neutral-700/70 pl-1 text-[10px] font-mono tabular-nums text-neutral-500 pt-0.5"
                >
                  {formatTimecode(t, false)}
                </div>
              ))}
            </div>

            {/* Track Rows */}
            {tracks.map((track) => {
              const rowClips = clips.filter((c) => c.trackId === track.id);
              return (
                <div
                  key={track.id}
                  className={`h-8 border-b border-neutral-200/70 dark:border-neutral-800/50 relative ${track.hidden ? 'opacity-40' : ''}`}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      onSelectClip(null);
                      handleRulerPointer(e.clientX);
                    }
                  }}
                >
                  {rowClips.map((clip) => {
                    const isSelected = clip.id === selectedClipId;
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(24, clip.duration * pxPerSec);
                    const isAudio = clip.type === 'audio';
                    const peaks = isAudio ? generateWaveformPeaks(clip.id + clip.name, Math.max(12, Math.floor(width / 5))) : [];

                    return (
                      <div
                        key={clip.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Clip ${clip.name} at ${clip.startTime.toFixed(1)}s`}
                        style={{ left: `${left}px`, width: `${width}px` }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') onSelectClip(clip.id);
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                          if (track.locked) return;
                          setDragging({
                            clipId: clip.id,
                            mode: 'move',
                            startX: e.clientX,
                            origStart: clip.startTime,
                            origDur: clip.duration,
                          });
                        }}
                        className={`absolute top-0.5 bottom-0.5 rounded border text-[11px] text-white flex items-center px-2 overflow-hidden cursor-grab active:cursor-grabbing transition-shadow ${
                          TRACK_COLORS[track.type] || 'bg-red-700/80 border-red-500/40'
                        } ${isSelected ? 'ring-2 ring-neutral-900 dark:ring-white shadow-lg z-10' : 'hover:brightness-110'}`}
                      >
                        {/* Audio Waveform */}
                        {isAudio && (
                          <div className="absolute inset-0 flex items-center gap-0.5 px-1 opacity-45 pointer-events-none">
                            {peaks.map((p, idx) => (
                              <span
                                key={idx}
                                className="flex-1 bg-white rounded-full min-w-[2px]"
                                style={{ height: `${Math.round(p * 82)}%` }}
                              />
                            ))}
                          </div>
                        )}

                        <span className="relative z-10 truncate font-medium drop-shadow-sm">
                          {clip.type === 'text' ? clip.text?.content || clip.name : clip.name}
                        </span>

                        {/* Left Trim Handle */}
                        {!track.locked && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                              setDragging({
                                clipId: clip.id,
                                mode: 'trim-start',
                                startX: e.clientX,
                                origStart: clip.startTime,
                                origDur: clip.duration,
                              });
                            }}
                            className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/30 hover:bg-white cursor-col-resize"
                            title="Trim start"
                          />
                        )}
                        {/* Right Trim Handle */}
                        {!track.locked && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectClip(clip.id);
                              setDragging({
                                clipId: clip.id,
                                mode: 'trim-end',
                                startX: e.clientX,
                                origStart: clip.startTime,
                                origDur: clip.duration,
                              });
                            }}
                            className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/30 hover:bg-white cursor-col-resize"
                            title="Trim end"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: `${playheadTime * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-30 pointer-events-none"
            >
              <div className="w-3 h-3 -ml-[5px] bg-red-500 rotate-45 -mt-1.5 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
