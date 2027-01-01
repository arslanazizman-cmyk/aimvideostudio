import { useState } from 'react';
import { Download, Film, X } from 'lucide-react';
import type {
  AspectRatio,
  ExportFormat,
  ExportHistoryItem,
  ExportSettings,
  ResolutionPreset,
  StudioProject,
} from '../../types/studio';
import { estimateExportSizeBytes, formatBytes } from '../../lib/timelineEngine';
import { downloadBlob, exportProjectMedia } from '../../lib/studioExport';

interface ExportModalProps {
  project: StudioProject;
  onClose: () => void;
  onExportComplete: (record: ExportHistoryItem) => void;
}

export function ExportModal({ project, onClose, onExportComplete }: ExportModalProps) {
  const [settings, setSettings] = useState<ExportSettings>({
    filename: project.title.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase() || 'video_studio_export',
    format: 'webm',
    resolution: project.resolution,
    fps: (project.fps as ExportSettings['fps']) || 30,
    aspectRatio: project.aspectRatio,
    videoBitrateMbps: 8,
    audioBitrateKbps: 192,
    codec: 'vp9',
    quality: 'high',
    audioOnly: false,
    includeSubtitles: project.subtitles.length > 0,
  });

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null);

  const estimatedBytes =
    settings.format === 'srt' || settings.format === 'vtt'
      ? Math.max(256, project.subtitles.reduce((acc, s) => acc + s.text.length + 34, 64))
      : estimateExportSizeBytes(
          project.duration,
          settings.videoBitrateMbps,
          settings.audioBitrateKbps,
          settings.audioOnly || settings.format === 'wav' || settings.format === 'mp3'
        );

  const handleStart = async () => {
    setError(null);
    setResult(null);
    setExporting(true);
    setProgress(2);
    setStage('Initializing export engine...');
    try {
      const output = await exportProjectMedia(project, settings, (pct, text) => {
        setProgress(pct);
        setStage(text);
      });
      setResult({ blob: output.blob, filename: output.filename });
      const record: ExportHistoryItem = {
        id: `exp-${Date.now()}`,
        projectId: project.id,
        filename: output.filename,
        format: settings.format,
        resolution: settings.audioOnly ? 'Audio' : settings.resolution,
        fps: settings.fps,
        sizeBytes: output.blob.size,
        createdAt: new Date().toISOString(),
      };
      onExportComplete(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-neutral-800 bg-[#121216] text-neutral-100 overflow-hidden shadow-2xl animate-modal-panel">
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4 text-red-500" />
            <h2 id="export-modal-title" className="font-display font-semibold text-base text-white">
              Export Project
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <label className="block space-y-1.5">
            <span className="text-xs text-neutral-400">File Name</span>
            <input
              type="text"
              value={settings.filename}
              onChange={(e) => setSettings((s) => ({ ...s, filename: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Format</span>
              <select
                value={settings.format}
                onChange={(e) => setSettings((s) => ({ ...s, format: e.target.value as ExportFormat }))}
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs"
              >
                <option value="webm">WEBM (Native Video)</option>
                <option value="mp4">MP4 (WebM container)</option>
                <option value="gif">GIF (Animated WebM)</option>
                <option value="wav">WAV (Audio Only)</option>
                <option value="mp3">MP3 (WAV Audio)</option>
                <option value="srt">SRT (Subtitles)</option>
                <option value="vtt">VTT (Subtitles)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Resolution</span>
              <select
                value={settings.resolution}
                onChange={(e) => setSettings((s) => ({ ...s, resolution: e.target.value as ResolutionPreset }))}
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs"
              >
                <option value="360p">360p</option>
                <option value="480p">480p</option>
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
                <option value="1440p">1440p 2K</option>
                <option value="2160p">2160p 4K</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Frame Rate</span>
              <select
                value={settings.fps}
                onChange={(e) => setSettings((s) => ({ ...s, fps: Number(e.target.value) as ExportSettings['fps'] }))}
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs"
              >
                <option value={24}>24 FPS</option>
                <option value={25}>25 FPS</option>
                <option value={30}>30 FPS</option>
                <option value={50}>50 FPS</option>
                <option value={60}>60 FPS</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Aspect Ratio</span>
              <select
                value={settings.aspectRatio}
                onChange={(e) => setSettings((s) => ({ ...s, aspectRatio: e.target.value as AspectRatio }))}
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs"
              >
                <option value="16:9">16:9 Landscape</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Square</option>
                <option value="4:5">4:5 Social</option>
                <option value="3:4">3:4 Portrait</option>
                <option value="21:9">21:9 Cinema</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Codec</span>
              <select
                value={settings.codec}
                onChange={(e) => setSettings((s) => ({ ...s, codec: e.target.value as ExportSettings['codec'] }))}
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs"
              >
                <option value="vp9">VP9 (High Eff.)</option>
                <option value="vp8">VP8 (Wide Compat.)</option>
                <option value="h264">H.264 (Fallback VP9)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-neutral-400">Bitrate (Mbps)</span>
              <input
                type="number"
                min={1}
                max={40}
                value={settings.videoBitrateMbps}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, videoBitrateMbps: Math.max(1, Math.min(40, Number(e.target.value) || 8)) }))
                }
                className="w-full px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-white text-xs font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-neutral-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.includeSubtitles}
                onChange={(e) => setSettings((s) => ({ ...s, includeSubtitles: e.target.checked }))}
                className="accent-red-600"
              />
              Burn in subtitles
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.audioOnly}
                onChange={(e) => setSettings((s) => ({ ...s, audioOnly: e.target.checked }))}
                className="accent-red-600"
              />
              Audio-only WAV export
            </label>
            <span className="ml-auto font-mono tabular-nums text-neutral-400">
              Est. size: ~{formatBytes(estimatedBytes)}
            </span>
          </div>

          {(exporting || progress > 0) && (
            <div className="space-y-1.5 pt-2">
              <div className="flex justify-between text-xs">
                <span className="text-neutral-300">{stage}</span>
                <span className="font-mono tabular-nums text-white">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r from-red-600 to-red-500 transition-all duration-150 ${exporting ? 'animate-progress-sheen' : ''}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg border border-red-600/50 bg-red-600/10 text-red-300 text-xs">
              {error}
            </div>
          )}

          {result && (
            <div className="p-3.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 flex items-center justify-between gap-3">
              <div className="text-xs text-emerald-200 min-w-0">
                <p className="font-semibold truncate">{result.filename}</p>
                <p className="font-mono tabular-nums opacity-80">{formatBytes(result.blob.size)} ready</p>
              </div>
              <button
                onClick={() => downloadBlob(result.blob, result.filename)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          )}

          <p className="text-[11px] text-neutral-500 leading-relaxed">
            Video exports render in real time directly inside your browser via Canvas + MediaRecorder as standard WebM. Audio-only exports render WAV via Web Audio API.
          </p>
        </div>

        <div className="px-5 py-3.5 border-t border-neutral-800 bg-[#0F0F12] flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-700 text-xs font-medium text-neutral-300 hover:text-white"
          >
            Close
          </button>
          <button
            disabled={exporting}
            onClick={handleStart}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {exporting ? 'Rendering...' : 'Render Export'}
          </button>
        </div>
      </div>
    </div>
  );
}
