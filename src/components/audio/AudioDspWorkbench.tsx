import { useRef, useState } from 'react';
import { AudioLines, Download, Pause, Play, Upload, VolumeX, Waves } from 'lucide-react';
import {
  previewAudioBlob,
  processAudioBlobWithDucking,
  processAudioBlobWithNoiseReduction,
  renderPresetToWavBlob,
  stopAudioPreview,
} from '../../lib/audioEngine';
import { downloadBlob } from '../../lib/studioExport';

interface AudioDspWorkbenchProps {
  activePresetId: string;
  activePresetTitle: string;
  recordedBlob?: Blob | null;
}

export function AudioDspWorkbench({
  activePresetId,
  activePresetTitle,
  recordedBlob,
}: AudioDspWorkbenchProps) {
  // Noise Reduction State
  const [nrFile, setNrFile] = useState<{ name: string; blob: Blob } | null>(null);
  const [nrStrength, setNrStrength] = useState(65);
  const [nrBusy, setNrBusy] = useState(false);
  const [nrError, setNrError] = useState<string | null>(null);
  const [nrResult, setNrResult] = useState<{
    blob: Blob;
    reductionDb: number;
    floorBefore: number;
    floorAfter: number;
    durationSec: number;
  } | null>(null);
  const [nrPlaying, setNrPlaying] = useState<'none' | 'clean'>('none');

  // Audio Ducking State
  const [musicFile, setMusicFile] = useState<{ name: string; blob: Blob } | null>(null);
  const [voiceFile, setVoiceFile] = useState<{ name: string; blob: Blob } | null>(null);
  const [duckAmountDb, setDuckAmountDb] = useState(-14);
  const [duckThreshold, setDuckThreshold] = useState(0.08);
  const [duckAttackMs, setDuckAttackMs] = useState(35);
  const [duckReleaseMs, setDuckReleaseMs] = useState(220);
  const [duckBusy, setDuckBusy] = useState(false);
  const [duckError, setDuckError] = useState<string | null>(null);
  const [duckResult, setDuckResult] = useState<{
    blob: Blob;
    maxDuckDb: number;
    activeDuckRatio: number;
    envelopeBars: number[];
    durationSec: number;
  } | null>(null);
  const [duckPlaying, setDuckPlaying] = useState(false);

  const nrInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const voiceInputRef = useRef<HTMLInputElement | null>(null);

  const handleRunNoiseReduction = async () => {
    setNrError(null);
    setNrBusy(true);
    stopAudioPreview();
    setNrPlaying('none');
    try {
      const sourceBlob =
        nrFile?.blob || recordedBlob || (await renderPresetToWavBlob(activePresetId, 8));
      const res = await processAudioBlobWithNoiseReduction(sourceBlob, nrStrength);
      setNrResult({
        blob: res.blob,
        reductionDb: res.estimatedReductionDb,
        floorBefore: res.noiseFloorBefore,
        floorAfter: res.noiseFloorAfter,
        durationSec: res.durationSec,
      });
    } catch (err) {
      setNrError(err instanceof Error ? err.message : 'Unable to decode or denoise this audio file.');
    } finally {
      setNrBusy(false);
    }
  };

  const handleTogglePlayClean = async () => {
    if (!nrResult) return;
    if (nrPlaying === 'clean') {
      stopAudioPreview();
      setNrPlaying('none');
      return;
    }
    setNrPlaying('clean');
    setDuckPlaying(false);
    await previewAudioBlob(nrResult.blob, () => setNrPlaying('none'));
  };

  const handleRunDucking = async () => {
    setDuckError(null);
    setDuckBusy(true);
    stopAudioPreview();
    setDuckPlaying(false);
    try {
      const mBlob = musicFile?.blob || (await renderPresetToWavBlob(activePresetId, 10));
      const vBlob = voiceFile?.blob || recordedBlob || null;
      const res = await processAudioBlobWithDucking(
        mBlob,
        {
          amountDb: duckAmountDb,
          threshold: duckThreshold,
          attackMs: duckAttackMs,
          releaseMs: duckReleaseMs,
        },
        vBlob
      );
      setDuckResult({
        blob: res.blob,
        maxDuckDb: res.maxDuckDb,
        activeDuckRatio: res.activeDuckRatio,
        envelopeBars: res.envelopeBars,
        durationSec: res.durationSec,
      });
    } catch (err) {
      setDuckError(err instanceof Error ? err.message : 'Unable to process audio ducking on these files.');
    } finally {
      setDuckBusy(false);
    }
  };

  const handleTogglePlayDucked = async () => {
    if (!duckResult) return;
    if (duckPlaying) {
      stopAudioPreview();
      setDuckPlaying(false);
      return;
    }
    setDuckPlaying(true);
    setNrPlaying('none');
    await previewAudioBlob(duckResult.blob, () => setDuckPlaying(false));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* NOISE REDUCTION WORKBENCH */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101014] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-600">
              <Waves className="w-4 h-4" />
              <h2 className="font-display font-semibold text-base text-neutral-950 dark:text-white">
                Noise Reduction
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Remove low-end hum, background hiss, and room floor using high-pass, low-pass, and smooth envelope gating.
            </p>
          </div>
          <input
            ref={nrInputRef}
            type="file"
            accept="audio/*,video/*,.wav,.mp3,.m4a,.aac,.webm,.ogg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setNrFile({ name: f.name, blob: f });
                setNrResult(null);
              }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => nrInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-xs font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 shrink-0 studio-btn-press"
          >
            <Upload className="w-3.5 h-3.5" /> Upload Audio
          </button>
        </div>

        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <span className="truncate">
            Source:{' '}
            <strong className="text-neutral-800 dark:text-neutral-200 font-medium">
              {nrFile?.name || (recordedBlob ? 'Recorded Voiceover' : `${activePresetTitle} (Studio Track)`)}
            </strong>
          </span>
          {nrFile && (
            <button
              onClick={() => {
                setNrFile(null);
                setNrResult(null);
              }}
              className="text-red-600 hover:underline shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        <label className="block space-y-1.5">
          <div className="flex justify-between text-xs text-neutral-700 dark:text-neutral-300">
            <span>Reduction Strength</span>
            <span className="font-mono tabular-nums text-neutral-500">{nrStrength}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={nrStrength}
            onChange={(e) => setNrStrength(Number(e.target.value))}
            className="w-full studio-slider"
          />
          <div className="flex justify-between text-[10px] text-neutral-400">
            <span>Subtle (keep air)</span>
            <span>Balanced</span>
            <span>Strong (hiss & hum cut)</span>
          </div>
        </label>

        {nrError && (
          <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-50 dark:bg-red-600/10 text-red-700 dark:text-red-300 text-xs">
            {nrError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            onClick={() => void handleRunNoiseReduction()}
            disabled={nrBusy}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold studio-btn-press"
          >
            {nrBusy ? 'Cleaning Audio...' : 'Apply Noise Reduction'}
          </button>
          {nrResult && (
            <>
              <button
                onClick={() => void handleTogglePlayClean()}
                className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-xs font-medium inline-flex items-center gap-1.5"
              >
                {nrPlaying === 'clean' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {nrPlaying === 'clean' ? 'Stop' : 'Play Cleaned'}
              </button>
              <button
                onClick={() => downloadBlob(nrResult.blob, 'cleaned_audio_nr.wav')}
                className="px-3 py-2 rounded-lg border border-emerald-600/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download WAV
              </button>
            </>
          )}
        </div>

        {nrResult && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs">
            <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 px-3 py-2">
              <div className="text-[10px] text-neutral-500">Noise Reduced</div>
              <div className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                -{nrResult.reductionDb} dB
              </div>
            </div>
            <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 px-3 py-2">
              <div className="text-[10px] text-neutral-500">Floor Before</div>
              <div className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                {(nrResult.floorBefore * 100).toFixed(2)}%
              </div>
            </div>
            <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 px-3 py-2">
              <div className="text-[10px] text-neutral-500">Floor After</div>
              <div className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                {(nrResult.floorAfter * 100).toFixed(2)}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* AUTO AUDIO DUCKING WORKBENCH */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101014] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-600">
              <AudioLines className="w-4 h-4" />
              <h2 className="font-display font-semibold text-base text-neutral-950 dark:text-white">
                Auto Audio Ducking
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Automatically lower background music whenever dialogue or voiceover plays, then smoothly bring music back up.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            ref={musicInputRef}
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.aac,.webm,.ogg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setMusicFile({ name: f.name, blob: f });
                setDuckResult(null);
              }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => musicInputRef.current?.click()}
            className="px-3 py-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-left text-[11px] bg-neutral-50 dark:bg-neutral-900/60"
          >
            <div className="text-neutral-500">Background Music</div>
            <div className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
              {musicFile?.name || `${activePresetTitle} (Default)`}
            </div>
          </button>

          <input
            ref={voiceInputRef}
            type="file"
            accept="audio/*,video/*,.wav,.mp3,.m4a,.aac,.webm,.ogg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setVoiceFile({ name: f.name, blob: f });
                setDuckResult(null);
              }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => voiceInputRef.current?.click()}
            className="px-3 py-2 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-left text-[11px] bg-neutral-50 dark:bg-neutral-900/60"
          >
            <div className="text-neutral-500">Voice / Sidechain Trigger</div>
            <div className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
              {voiceFile?.name || (recordedBlob ? 'Recorded Voiceover' : 'Upload Voice (or auto demo cues)')}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <label className="space-y-1">
            <div className="flex justify-between text-neutral-700 dark:text-neutral-300">
              <span>Duck Depth</span>
              <span className="font-mono tabular-nums text-neutral-500">{duckAmountDb} dB</span>
            </div>
            <input type="range" min={-24} max={-3} value={duckAmountDb} onChange={(e) => setDuckAmountDb(Number(e.target.value))} className="w-full studio-slider" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-neutral-700 dark:text-neutral-300">
              <span>Sensitivity</span>
              <span className="font-mono tabular-nums text-neutral-500">{Math.round(duckThreshold * 100)}%</span>
            </div>
            <input type="range" min={2} max={30} value={Math.round(duckThreshold * 100)} onChange={(e) => setDuckThreshold(Number(e.target.value) / 100)} className="w-full studio-slider" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-neutral-700 dark:text-neutral-300">
              <span>Attack</span>
              <span className="font-mono tabular-nums text-neutral-500">{duckAttackMs} ms</span>
            </div>
            <input type="range" min={10} max={200} value={duckAttackMs} onChange={(e) => setDuckAttackMs(Number(e.target.value))} className="w-full studio-slider" />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-neutral-700 dark:text-neutral-300">
              <span>Release</span>
              <span className="font-mono tabular-nums text-neutral-500">{duckReleaseMs} ms</span>
            </div>
            <input type="range" min={80} max={900} value={duckReleaseMs} onChange={(e) => setDuckReleaseMs(Number(e.target.value))} className="w-full studio-slider" />
          </label>
        </div>

        {duckError && (
          <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-50 dark:bg-red-600/10 text-red-700 dark:text-red-300 text-xs">
            {duckError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            onClick={() => void handleRunDucking()}
            disabled={duckBusy}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold studio-btn-press inline-flex items-center gap-1.5"
          >
            <VolumeX className="w-3.5 h-3.5" />
            {duckBusy ? 'Ducking Audio...' : 'Apply Audio Ducking'}
          </button>
          {duckResult && (
            <>
              <button
                onClick={() => void handleTogglePlayDucked()}
                className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-xs font-medium inline-flex items-center gap-1.5"
              >
                {duckPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {duckPlaying ? 'Stop' : 'Play Ducked Mix'}
              </button>
              <button
                onClick={() => downloadBlob(duckResult.blob, 'ducked_audio_mix.wav')}
                className="px-3 py-2 rounded-lg border border-emerald-600/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download WAV
              </button>
            </>
          )}
        </div>

        {/* Ducking Gain Envelope Curve */}
        {duckResult && (
          <div className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>Ducking Gain Envelope (Max {duckResult.maxDuckDb} dB)</span>
              <span className="font-mono tabular-nums">
                Ducked {Math.round(duckResult.activeDuckRatio * 100)}% of duration
              </span>
            </div>
            <div className="h-14 rounded-lg bg-neutral-950 border border-neutral-800 px-2 flex items-end gap-[2px] overflow-hidden">
              {duckResult.envelopeBars.map((val, idx) => (
                <div
                  key={idx}
                  className={`flex-1 rounded-t-sm transition-all ${val < 0.85 ? 'bg-red-500' : 'bg-emerald-500/80'}`}
                  style={{ height: `${Math.max(12, Math.round(val * 100))}%` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
