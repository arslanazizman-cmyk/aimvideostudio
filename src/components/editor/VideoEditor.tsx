import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Crop,
  Download,
  FlipHorizontal,
  FolderOpen,
  Gauge,
  Maximize2,
  Merge,
  Pause,
  Play,
  Redo2,
  Rewind,
  RotateCw,
  Save,
  Scissors,
  Shapes,
  SkipBack,
  SkipForward,
  Sliders,
  Snowflake,
  Sparkles,
  Square,
  StepBack,
  StepForward,
  Trash2,
  Type,
  Undo2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  ExportHistoryItem,
  MediaAsset,
  SmartEditAction,
  StudioProject,
  SubtitleCue,
  TimelineClip,
} from '../../types/studio';
import {
  DEFAULT_AUDIO,
  DEFAULT_COLOR,
  DEFAULT_TEXT_STYLE,
  DEFAULT_TRANSFORM,
  applySmartEditActions,
  computeTimelineDuration,
  deleteClip,
  duplicateClip,
  formatTimecode,
  mergeWithNextClip,
  roundTime,
  splitClipAtTime,
  trimClip,
} from '../../lib/timelineEngine';
import { drawClipFrame, drawSubtitleCue } from '../../lib/studioExport';
import { EditorTimeline } from './EditorTimeline';
import { ExportModal } from './ExportModal';
import { VnToolDrawer, type VnDrawerTab } from './VnToolDrawer';

interface VideoEditorProps {
  project: StudioProject;
  mediaAssets: MediaAsset[];
  onProjectChange: (next: StudioProject) => void;
  onSaveProject: (project: StudioProject) => void;
  onAddMediaAssets: (assets: MediaAsset[]) => void;
  onRemoveMediaAsset: (id: string) => void;
  onRenameMediaAsset: (id: string, name: string) => void;
  onExportComplete: (record: ExportHistoryItem) => void;
  onBackHome: () => void;
}

export function VideoEditor({
  project,
  mediaAssets,
  onProjectChange,
  onSaveProject,
  onAddMediaAssets,
  onRemoveMediaAsset,
  onRenameMediaAsset,
  onExportComplete,
  onBackHome,
}: VideoEditorProps) {
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(project.clips[0]?.id || null);
  const [copiedClip, setCopiedClip] = useState<TimelineClip | null>(null);

  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [snapping, setSnapping] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // VN Bottom Tool Drawer state
  const [activeTool, setActiveTool] = useState<VnDrawerTab>(null);

  // Media Library states
  const [mediaSearch, setMediaSearch] = useState('');
  const [activeFolder, setActiveFolder] = useState('All');
  const [folders, setFolders] = useState<string[]>(['All', 'Uploads', 'Sample Media', 'Sample Audio']);
  const [dragOver, setDragOver] = useState(false);

  // AI Smart Command bar
  const [aiCommand, setAiCommand] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [mediaVersion, setMediaVersion] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const mediaCacheRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const projectRef = useRef(project);
  projectRef.current = project;

  const commitChange = (next: StudioProject) => {
    setUndoStack((s) => [...s.slice(-24), projectRef.current]);
    setRedoStack([]);
    onProjectChange({
      ...next,
      duration: computeTimelineDuration(next.clips),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, projectRef.current]);
    onProjectChange(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, projectRef.current]);
    onProjectChange(next);
  };

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2400);
  };

  const handleSave = () => {
    onSaveProject(project);
    showToast('Project saved');
  };

  const toggleDrawer = (tool: Exclude<VnDrawerTab, null>) => {
    setActiveTool((curr) => (curr === tool ? null : tool));
  };

  // Preload media URLs into cache
  useEffect(() => {
    const cache = mediaCacheRef.current;
    project.clips.forEach((clip) => {
      if (!clip.url || cache.has(clip.url)) return;
      if (clip.type === 'video') {
        const vid = document.createElement('video');
        vid.src = clip.url;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadeddata = () => setMediaVersion((v) => v + 1);
        cache.set(clip.url, vid);
      } else if (clip.type === 'image') {
        const img = new Image();
        img.onload = () => setMediaVersion((v) => v + 1);
        img.onerror = () => setMediaVersion((v) => v + 1);
        img.src = clip.url;
        cache.set(clip.url, img);
        if (img.complete && img.naturalWidth > 0) {
          setMediaVersion((v) => v + 1);
        }
      }
    });
  }, [project.clips]);

  const canvasDims = useMemo(() => {
    const map: Record<AspectRatio, { w: number; h: number }> = {
      '16:9': { w: 1280, h: 720 },
      '9:16': { w: 720, h: 1280 },
      '1:1': { w: 960, h: 960 },
      '4:5': { w: 864, h: 1080 },
      '3:4': { w: 810, h: 1080 },
      '21:9': { w: 1280, h: 548 },
    };
    return map[project.aspectRatio] || map['16:9'];
  }, [project.aspectRatio]);

  const renderFrame = (timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0B0B0F';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const hiddenTracks = new Set(project.tracks.filter((t) => t.hidden).map((t) => t.id));
    const active = project.clips
      .filter((c) => !hiddenTracks.has(c.trackId) && timeSec >= c.startTime && timeSec <= c.startTime + c.duration)
      .sort((a, b) => {
        const order: Record<string, number> = { image: 1, video: 2, effect: 3, text: 4 };
        return (order[a.type] || 2) - (order[b.type] || 2);
      });

    if (active.length === 0) {
      ctx.fillStyle = '#71717a';
      ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No active clip at playhead', canvas.width / 2, canvas.height / 2);
    }

    for (const clip of active) {
      drawClipFrame(ctx, clip, canvas.width, canvas.height, mediaCacheRef.current, timeSec - clip.startTime);
    }

    const subHidden = project.tracks.some((t) => t.type === 'subtitle' && t.hidden);
    if (!subHidden) {
      const cue = project.subtitles.find((s) => timeSec >= s.startSec && timeSec <= s.endSec);
      if (cue) drawSubtitleCue(ctx, cue.text, canvas.width, canvas.height);
    }
  };

  useEffect(() => {
    renderFrame(playhead);
  }, [playhead, project, canvasDims, mediaVersion]);

  // Playback loop
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * playbackSpeed;
      last = now;
      setPlayhead((prev) => {
        const next = prev + dt;
        if (next >= project.duration) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, playbackSpeed, project.duration]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 's' && selectedClipId) {
        e.preventDefault();
        commitChange({ ...projectRef.current, clips: splitClipAtTime(projectRef.current.clips, selectedClipId, playhead) });
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedClipId) {
        e.preventDefault();
        commitChange({ ...projectRef.current, clips: duplicateClip(projectRef.current.clips, selectedClipId) });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        commitChange({ ...projectRef.current, clips: deleteClip(projectRef.current.clips, selectedClipId) });
        setSelectedClipId(null);
      } else if (e.key === 'ArrowLeft') {
        setPlayhead((p) => Math.max(0, roundTime(p - 1 / project.fps)));
      } else if (e.key === 'ArrowRight') {
        setPlayhead((p) => Math.min(project.duration, roundTime(p + 1 / project.fps)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedClipId, playhead, project.duration, project.fps, undoStack, redoStack]);

  // Handle real local file uploads
  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: MediaAsset[] = [];

    for (const file of Array.from(fileList)) {
      const ext = (file.name.split('.').pop() || '').toUpperCase();
      const url = URL.createObjectURL(file);
      let type: MediaAsset['type'] = 'image';
      let duration = 5;

      if (file.type.startsWith('video/') || ['MP4', 'MOV', 'AVI', 'MKV', 'WEBM'].includes(ext)) {
        type = 'video';
        duration = await new Promise<number>((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.src = url;
          v.onloadedmetadata = () => resolve(Math.max(1, Math.round(v.duration * 10) / 10));
          v.onerror = () => resolve(8);
          setTimeout(() => resolve(8), 2000);
        });
      } else if (file.type.startsWith('audio/') || ['MP3', 'WAV', 'AAC', 'M4A'].includes(ext)) {
        type = 'audio';
        duration = await new Promise<number>((resolve) => {
          const a = document.createElement('audio');
          a.preload = 'metadata';
          a.src = url;
          a.onloadedmetadata = () => resolve(Math.max(1, Math.round(a.duration * 10) / 10));
          a.onerror = () => resolve(10);
          setTimeout(() => resolve(10), 2000);
        });
      }

      added.push({
        id: `upload-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        name: file.name,
        type,
        folder: 'Uploads',
        mimeType: file.type || 'application/octet-stream',
        format: ext || type.toUpperCase(),
        duration,
        sizeBytes: file.size,
        url,
        thumbnailUrl: type === 'image' ? url : undefined,
        isSample: false,
        createdAt: new Date().toISOString(),
      });
    }

    onAddMediaAssets(added);
    showToast(`Imported ${added.length} file${added.length > 1 ? 's' : ''}`);
  };

  const addAssetToTimeline = (asset: MediaAsset) => {
    const targetTrack = asset.type === 'audio' ? 'track-music' : 'track-v1';
    const existingEnd = project.clips
      .filter((c) => c.trackId === targetTrack)
      .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);

    const newClip: TimelineClip = {
      id: `clip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      trackId: targetTrack,
      mediaId: asset.id,
      name: asset.name.replace(/\s*\(Sample\)/i, ''),
      type: asset.type,
      startTime: roundTime(existingEnd),
      duration: Math.max(2, asset.duration || 5),
      sourceOffset: 0,
      speed: 1,
      reversed: false,
      freezeFrame: false,
      stabilized: false,
      fadeIn: 0.25,
      fadeOut: 0.25,
      transitionIn: 'fade',
      transitionOut: 'none',
      effectPreset: 'none',
      color: { ...DEFAULT_COLOR },
      transform: { ...DEFAULT_TRANSFORM },
      audio: { ...DEFAULT_AUDIO },
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl,
      audioPresetId: asset.audioPresetId,
    };

    commitChange({ ...project, clips: [...project.clips, newClip] });
    setSelectedClipId(newClip.id);
    showToast(`Added "${newClip.name}" to timeline`);
  };

  const handleAddTextOverlay = (preset: 'title' | 'lower-third' | 'end-screen') => {
    const configs = {
      title: { name: 'Main Title', content: 'CINEMATIC STORY', fontSize: 56, positionY: 45, bgOpacity: 0.25 },
      'lower-third': { name: 'Lower Third', content: 'Alex Rivera · Director', fontSize: 30, positionY: 80, bgOpacity: 0.65 },
      'end-screen': { name: 'End Screen', content: 'Subscribe for More', fontSize: 44, positionY: 50, bgOpacity: 0.55 },
    }[preset];

    const clip: TimelineClip = {
      id: `clip-text-${Date.now()}`,
      trackId: 'track-text',
      name: configs.name,
      type: 'text',
      startTime: roundTime(playhead),
      duration: 4,
      sourceOffset: 0,
      speed: 1,
      reversed: false,
      freezeFrame: false,
      stabilized: false,
      fadeIn: 0.3,
      fadeOut: 0.3,
      transitionIn: 'fade',
      transitionOut: 'fade',
      effectPreset: 'none',
      color: { ...DEFAULT_COLOR },
      transform: { ...DEFAULT_TRANSFORM },
      audio: { ...DEFAULT_AUDIO },
      text: {
        ...DEFAULT_TEXT_STYLE,
        content: configs.content,
        fontSize: configs.fontSize,
        positionY: configs.positionY,
        backgroundOpacity: configs.bgOpacity,
      },
    };

    commitChange({ ...project, clips: [...project.clips, clip] });
    setSelectedClipId(clip.id);
  };

  const handleRunSmartEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = aiCommand.trim();
    if (!cmd) return;
    setAiBusy(true);
    setAiMessage(null);
    try {
      const resp = await fetch('/api/ai/smart-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: cmd,
          context: {
            aspectRatio: project.aspectRatio,
            duration: project.duration,
            clipCount: project.clips.length,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Smart edit request failed.');

      const actions: SmartEditAction[] = Array.isArray(data.actions) ? data.actions : [];
      if (actions.length === 0) {
        setAiMessage(data.summary || 'No direct timeline changes were matched for that instruction.');
      } else {
        const applied = applySmartEditActions(project, actions);
        commitChange(applied.project);
        setAiMessage(applied.appliedNotes.join(' ') || data.summary);
        setAiCommand('');
      }
    } catch (err) {
      setAiMessage(err instanceof Error ? err.message : 'Unable to process smart edit command.');
    } finally {
      setAiBusy(false);
    }
  };

  const selectedClip = project.clips.find((c) => c.id === selectedClipId) || null;

  const updateSelectedClip = (fn: (clip: TimelineClip) => TimelineClip) => {
    if (!selectedClipId) return;
    const nextClips = project.clips.map((c) => (c.id === selectedClipId ? fn(c) : c));
    commitChange({ ...project, clips: nextClips });
  };

  const dockTools: {
    id: string;
    label: string;
    icon: typeof FolderOpen;
    active?: boolean;
    disabled?: boolean;
    danger?: boolean;
    onClick: () => void;
  }[] = [
    { id: 'media', label: 'Media', icon: FolderOpen, active: activeTool === 'media', onClick: () => toggleDrawer('media') },
    { id: 'ai', label: 'AI Edit', icon: Wand2, active: activeTool === 'ai', onClick: () => toggleDrawer('ai') },
    { id: 'filter', label: 'Filter', icon: Sparkles, active: activeTool === 'filter', onClick: () => toggleDrawer('filter') },
    { id: 'adjust', label: 'Adjust', icon: Sliders, active: activeTool === 'adjust', onClick: () => toggleDrawer('adjust') },
    { id: 'fx', label: 'FX', icon: Sparkles, active: activeTool === 'fx', onClick: () => toggleDrawer('fx') },
    { id: 'text', label: 'Text', icon: Type, active: activeTool === 'text', onClick: () => toggleDrawer('text') },
    { id: 'subs', label: 'Subs', icon: Captions, active: activeTool === 'subs', onClick: () => toggleDrawer('subs') },
    { id: 'audio', label: 'Audio', icon: Volume2, active: activeTool === 'audio', onClick: () => toggleDrawer('audio') },
    { id: 'speed', label: 'Speed', icon: Gauge, active: activeTool === 'speed', onClick: () => toggleDrawer('speed') },
    {
      id: 'split',
      label: 'Split',
      icon: Scissors,
      disabled: !selectedClipId,
      onClick: () => {
        if (!selectedClipId) return;
        const next = splitClipAtTime(project.clips, selectedClipId, playhead);
        if (next.length === project.clips.length) {
          showToast('Move playhead inside the clip to split');
          return;
        }
        commitChange({ ...project, clips: next });
        showToast('Clip split');
      },
    },
    { id: 'transform', label: 'Crop', icon: Crop, active: activeTool === 'transform', onClick: () => toggleDrawer('transform') },
    { id: 'mask', label: 'Mask', icon: Shapes, active: activeTool === 'mask', onClick: () => toggleDrawer('mask') },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: Copy,
      disabled: !selectedClipId,
      onClick: () => {
        if (!selectedClipId) return;
        commitChange({ ...project, clips: duplicateClip(project.clips, selectedClipId) });
        showToast('Clip duplicated');
      },
    },
    {
      id: 'merge',
      label: 'Merge',
      icon: Merge,
      disabled: !selectedClipId,
      onClick: () => {
        if (!selectedClipId) return;
        commitChange({ ...project, clips: mergeWithNextClip(project.clips, selectedClipId) });
        showToast('Merged with next clip');
      },
    },
    {
      id: 'copy',
      label: 'Copy',
      icon: ClipboardCopy,
      disabled: !selectedClipId,
      onClick: () => {
        if (selectedClip) setCopiedClip(selectedClip);
        showToast('Clip copied');
      },
    },
    {
      id: 'paste',
      label: 'Paste',
      icon: ClipboardPaste,
      disabled: !copiedClip,
      onClick: () => {
        if (!copiedClip) return;
        const pasted: TimelineClip = {
          ...copiedClip,
          id: `clip-paste-${Date.now()}`,
          startTime: roundTime(playhead),
          name: `${copiedClip.name} (Paste)`,
        };
        commitChange({ ...project, clips: [...project.clips, pasted] });
        setSelectedClipId(pasted.id);
        showToast('Clip pasted');
      },
    },
    {
      id: 'rotate',
      label: 'Rotate',
      icon: RotateCw,
      disabled: !selectedClipId,
      onClick: () => {
        updateSelectedClip((c) => ({ ...c, transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 } }));
        showToast('Rotated 90°');
      },
    },
    {
      id: 'flip',
      label: 'Mirror',
      icon: FlipHorizontal,
      disabled: !selectedClipId,
      onClick: () => {
        updateSelectedClip((c) => ({ ...c, transform: { ...c.transform, flipH: !c.transform.flipH } }));
        showToast('Flipped horizontally');
      },
    },
    {
      id: 'reverse',
      label: 'Reverse',
      icon: Rewind,
      disabled: !selectedClipId,
      active: Boolean(selectedClip?.reversed),
      onClick: () => {
        updateSelectedClip((c) => ({ ...c, reversed: !c.reversed }));
        showToast(selectedClip?.reversed ? 'Reverse off' : 'Reverse on');
      },
    },
    {
      id: 'freeze',
      label: 'Freeze',
      icon: Snowflake,
      disabled: !selectedClipId,
      active: Boolean(selectedClip?.freezeFrame),
      onClick: () => {
        updateSelectedClip((c) => ({ ...c, freezeFrame: !c.freezeFrame }));
        showToast(selectedClip?.freezeFrame ? 'Freeze off' : 'Freeze frame on');
      },
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: Trash2,
      disabled: !selectedClipId,
      danger: true,
      onClick: () => {
        if (!selectedClipId) return;
        commitChange({ ...project, clips: deleteClip(project.clips, selectedClipId) });
        setSelectedClipId(null);
        showToast('Clip deleted');
      },
    },
  ];

  return (
    <div
      className={`flex flex-col h-[calc(100vh-64px)] min-h-[680px] bg-white dark:bg-[#0A0A0C] text-neutral-900 dark:text-neutral-100 overflow-hidden ${
        dragOver ? 'ring-2 ring-inset ring-red-500' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handleFiles(e.dataTransfer.files);
      }}
    >
      {/* Clean VN-Style Top Editor Bar */}
      <div className="h-12 px-3 sm:px-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBackHome}
            className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
          >
            ← Back
          </button>
          <input
            type="text"
            value={project.title}
            aria-label="Project title"
            onChange={(e) => onProjectChange({ ...project, title: e.target.value })}
            className="bg-transparent border border-transparent hover:border-neutral-300 dark:hover:border-neutral-700 focus:border-red-600 rounded-md px-2 py-1 text-sm font-display font-semibold text-neutral-950 dark:text-white w-44 sm:w-64 min-w-0 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 disabled:opacity-30"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 disabled:opacity-30"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleSave}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 text-xs font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap studio-btn-press"
          >
            <Save className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Save</span>
          </button>
          <button
            onClick={() => setExportOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap studio-btn-press shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        </div>
      </div>

      {/* Inline AI / Save feedback banner */}
      {(aiMessage || saveToast) && (
        <div className="px-4 py-1.5 bg-red-50 dark:bg-red-600/15 border-b border-red-200 dark:border-red-600/30 flex items-center justify-between text-xs text-red-700 dark:text-red-200 shrink-0 animate-toast-drop">
          <span>{aiMessage || saveToast}</span>
          <button
            onClick={() => {
              setAiMessage(null);
              setSaveToast(null);
            }}
            aria-label="Dismiss notification"
            className="hover:text-red-900 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Center Stage: Tool Options on Left + Large Live Canvas Preview */}
      <main className="flex-1 flex flex-col bg-neutral-50/90 dark:bg-[#08080A] min-w-0 min-h-[300px]">
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {activeTool && (
            <aside
              data-testid="left-tool-panel"
              className="w-full md:w-[320px] lg:w-[356px] shrink-0 max-h-[200px] md:max-h-none md:h-full border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] overflow-hidden flex flex-col shadow-[8px_0_24px_-16px_rgba(0,0,0,0.12)] animate-panel-slide-left"
            >
              <VnToolDrawer
                activeTool={activeTool}
                selectedClip={selectedClip}
                subtitles={project.subtitles}
                mediaAssets={mediaAssets}
                folders={folders}
                activeFolder={activeFolder}
                mediaSearch={mediaSearch}
                aiCommand={aiCommand}
                aiBusy={aiBusy}
                onClose={() => setActiveTool(null)}
                onUpdateClip={(clipId, updater) => {
                  const nextClips = project.clips.map((c) => (c.id === clipId ? updater(c) : c));
                  onProjectChange({
                    ...project,
                    clips: nextClips,
                    duration: computeTimelineDuration(nextClips),
                  });
                }}
                onUpdateSubtitles={(subs: SubtitleCue[]) => commitChange({ ...project, subtitles: subs })}
                onAddTextOverlay={handleAddTextOverlay}
                onAddAssetToTimeline={addAssetToTimeline}
                onRemoveMediaAsset={onRemoveMediaAsset}
                onRenameMediaAsset={onRenameMediaAsset}
                onImportFiles={(files) => void handleFiles(files)}
                onCreateFolder={() => {
                  const nextName = `Folder ${folders.length}`;
                  setFolders((f) => [...f, nextName]);
                  setActiveFolder(nextName);
                }}
                onFolderChange={setActiveFolder}
                onMediaSearchChange={setMediaSearch}
                onAiCommandChange={setAiCommand}
                onRunSmartEdit={handleRunSmartEdit}
              />
            </aside>
          )}

          <div ref={previewWrapRef} className="flex-1 flex items-center justify-center p-2 sm:p-2.5 min-w-0 min-h-[150px] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={canvasDims.w}
              height={canvasDims.h}
              data-testid="preview-canvas"
              className="max-w-full max-h-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-black shadow-xl shadow-neutral-900/10 dark:shadow-black/50 object-contain"
              style={{ aspectRatio: `${canvasDims.w} / ${canvasDims.h}` }}
            />
          </div>
        </div>

        {/* Transport Bar */}
        <div className="h-10 px-3 sm:px-5 border-t border-neutral-200 dark:border-neutral-800/80 bg-white dark:bg-[#101014] flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
          <div className="font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
            <span className="text-neutral-950 dark:text-white font-semibold">{formatTimecode(playhead, true, project.fps)}</span>
            <span className="text-neutral-300 dark:text-neutral-600 mx-1.5">/</span>
            <span>{formatTimecode(project.duration, true, project.fps)}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setPlayhead(0)}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Jump to start"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPlayhead((p) => Math.max(0, roundTime(p - 1 / project.fps)))}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Previous frame"
            >
              <StepBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPlaying((p) => !p)}
              className="w-8 h-8 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center mx-1 studio-btn-press shadow-md shadow-red-600/25"
              aria-label={playing ? 'Pause preview' : 'Play preview'}
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
            </button>
            <button
              onClick={() => {
                setPlaying(false);
                setPlayhead(0);
              }}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Stop preview"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setPlayhead((p) => Math.min(project.duration, roundTime(p + 1 / project.fps)))}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Next frame"
            >
              <StepForward className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPlayhead(project.duration)}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Jump to end"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={playbackSpeed}
              aria-label="Playback speed"
              onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
              className="bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md px-2 py-1 text-[11px] font-mono text-neutral-800 dark:text-neutral-200"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2x</option>
            </select>

            <select
              value={project.aspectRatio}
              aria-label="Aspect ratio"
              onChange={(e) => commitChange({ ...project, aspectRatio: e.target.value as AspectRatio })}
              className="bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md px-2 py-1 text-[11px] font-mono text-neutral-800 dark:text-neutral-200"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
              <option value="4:5">4:5</option>
              <option value="3:4">3:4</option>
              <option value="21:9">21:9</option>
            </select>

            <button
              onClick={() => previewWrapRef.current?.requestFullscreen?.().catch(() => {})}
              className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
              aria-label="Toggle fullscreen preview"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </main>

      {/* Full-Width Multitrack Timeline */}
      <EditorTimeline
        compactHeader
        tracks={project.tracks}
        clips={project.clips}
        duration={project.duration}
        playheadTime={playhead}
        selectedClipId={selectedClipId}
        zoom={zoom}
        snapping={snapping}
        onSeek={(t) => setPlayhead(roundTime(t))}
        onSelectClip={setSelectedClipId}
        onSplit={() => {
          if (!selectedClipId) return;
          commitChange({ ...project, clips: splitClipAtTime(project.clips, selectedClipId, playhead) });
        }}
        onDuplicate={() => {
          if (!selectedClipId) return;
          commitChange({ ...project, clips: duplicateClip(project.clips, selectedClipId) });
        }}
        onDelete={() => {
          if (!selectedClipId) return;
          commitChange({ ...project, clips: deleteClip(project.clips, selectedClipId) });
          setSelectedClipId(null);
        }}
        onMerge={() => {
          if (!selectedClipId) return;
          commitChange({ ...project, clips: mergeWithNextClip(project.clips, selectedClipId) });
        }}
        onCopyClip={() => {
          if (selectedClip) setCopiedClip(selectedClip);
          showToast('Clip copied');
        }}
        onPasteClip={() => {
          if (!copiedClip) return;
          const pasted: TimelineClip = {
            ...copiedClip,
            id: `clip-paste-${Date.now()}`,
            startTime: roundTime(playhead),
            name: `${copiedClip.name} (Paste)`,
          };
          commitChange({ ...project, clips: [...project.clips, pasted] });
          setSelectedClipId(pasted.id);
        }}
        canPaste={Boolean(copiedClip)}
        onZoomChange={setZoom}
        onToggleSnapping={() => setSnapping((s) => !s)}
        onToggleTrackFlag={(trackId, flag) => {
          onProjectChange({
            ...project,
            tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, [flag]: !t[flag] } : t)),
          });
        }}
        onMoveClip={(clipId, newStart) => {
          const nextClips = project.clips.map((c) => (c.id === clipId ? { ...c, startTime: newStart } : c));
          onProjectChange({
            ...project,
            clips: nextClips,
            duration: computeTimelineDuration(nextClips),
          });
        }}
        onTrimClip={(clipId, edge, deltaSec) => {
          const nextClips = trimClip(project.clips, clipId, edge, deltaSec);
          onProjectChange({
            ...project,
            clips: nextClips,
            duration: computeTimelineDuration(nextClips),
          });
        }}
      />

      {/* VN-Style Bottom Tool Dock directly under the timeline */}
      <nav
        aria-label="Video editing tools"
        className="h-[62px] px-2 sm:px-3 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] flex items-center gap-1 overflow-x-auto shrink-0"
      >
        {dockTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              onClick={tool.onClick}
              disabled={tool.disabled}
              aria-pressed={tool.active || undefined}
              className={`min-w-[66px] h-[54px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 shrink-0 transition-all studio-btn-press disabled:opacity-30 ${
                tool.active
                  ? 'bg-red-50 dark:bg-red-600/20 text-red-600 dark:text-red-400 font-semibold'
                  : tool.danger
                    ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-600/15'
                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={tool.active ? 2.2 : 1.8} />
              <span className="text-xs leading-tight font-medium whitespace-nowrap">{tool.label}</span>
            </button>
          );
        })}
      </nav>

      {exportOpen && (
        <ExportModal
          project={project}
          onClose={() => setExportOpen(false)}
          onExportComplete={(rec) => {
            onExportComplete(rec);
            showToast(`Exported ${rec.filename}`);
          }}
        />
      )}
    </div>
  );
}
