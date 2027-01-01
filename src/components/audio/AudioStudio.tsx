import { useMemo, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Plus, Search, Square, Volume2 } from 'lucide-react';
import {
  AUDIO_CATEGORIES,
  AUDIO_LIBRARY,
  generateWaveformPeaks,
  previewAudioPreset,
  renderPresetToWavBlob,
  stopAudioPreview,
} from '../../lib/audioEngine';
import { downloadBlob } from '../../lib/studioExport';
import type { AudioLibraryTrack, MediaAsset } from '../../types/studio';
import { AudioDspWorkbench } from './AudioDspWorkbench';

interface AudioStudioProps {
  onAddToTimeline: (asset: MediaAsset) => void;
}

export function AudioStudio({ onAddToTimeline }: AudioStudioProps) {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<AudioLibraryTrack>(AUDIO_LIBRARY[0]);

  // Voice Recorder state
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  // Effects Rack State
  const [fx, setFx] = useState({
    volume: 100,
    bass: 2,
    treble: 1,
    reverb: 18,
    noiseReduction: 40,
    echoRemoval: 25,
    pan: 0,
    pitch: 0,
    speed: 1,
    fadeIn: 0.5,
    fadeOut: 1.0,
    compressor: true,
    limiter: true,
    normalize: true,
    ducking: false,
    voiceEnhance: true,
  });

  const [trimRange, setTrimRange] = useState<[number, number]>([0, 100]);

  const filtered = useMemo(() => {
    return AUDIO_LIBRARY.filter((t) => {
      const catOk = category === 'All' || t.category === category;
      const q = search.trim().toLowerCase();
      const qOk = !q || t.title.toLowerCase().includes(q) || t.mood.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, search]);

  const peaks = useMemo(() => generateWaveformPeaks(selectedTrack.id, 72), [selectedTrack.id]);

  const togglePlay = async (track: AudioLibraryTrack) => {
    setSelectedTrack(track);
    if (playingId === track.id) {
      stopAudioPreview();
      setPlayingId(null);
      return;
    }
    setPlayingId(track.id);
    try {
      await previewAudioPreset(track.id, () => setPlayingId(null));
    } catch {
      setPlayingId(null);
    }
  };

  const handleDownloadWav = async (track: AudioLibraryTrack) => {
    const blob = await renderPresetToWavBlob(track.id, Math.min(16, Math.max(2, track.duration)));
    downloadBlob(blob, `${track.title.toLowerCase().replace(/\s+/g, '_')}.wav`);
  };

  const handleSendToEditor = (track: AudioLibraryTrack) => {
    onAddToTimeline({
      id: `lib-${track.id}-${Date.now()}`,
      name: track.title,
      type: 'audio',
      folder: 'Sample Audio',
      mimeType: 'audio/wav',
      format: 'WAV',
      duration: track.duration,
      sizeBytes: Math.round(track.duration * 176_400),
      url: '',
      audioPresetId: track.id,
      isSample: true,
      createdAt: new Date().toISOString(),
    });
  };

  const startRecording = async () => {
    setRecError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        stream.getTracks().forEach((tr) => tr.stop());
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      setRecError('Microphone permission is required to record voiceovers directly in the browser.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Audio Editing Studio
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400 text-sm lg:text-base">
            Record voiceovers, inspect waveforms, tune mastering effects, and browse original royalty-free synthesized tracks and sound effects.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {recording ? (
            <button
              onClick={stopRecording}
              className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Square className="w-4 h-4 fill-current" /> Stop Recording
            </button>
          ) : (
            <button
              onClick={startRecording}
              className="px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-red-600 hover:bg-red-600 dark:hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Mic className="w-4 h-4" /> Record Voiceover
            </button>
          )}
        </div>
      </div>

      {recError && (
        <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs">
          {recError}
        </div>
      )}

      {recordedUrl && (
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121216] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-semibold text-sm text-neutral-900 dark:text-white">Recorded Voiceover Ready</h2>
            <audio src={recordedUrl} controls className="h-9" />
          </div>
          <button
            onClick={() =>
              onAddToTimeline({
                id: `vo-${Date.now()}`,
                name: 'Recorded Voiceover',
                type: 'audio',
                folder: 'Uploads',
                mimeType: 'audio/webm',
                format: 'WEBM',
                duration: 8,
                sizeBytes: 320_000,
                url: recordedUrl,
                isSample: false,
                createdAt: new Date().toISOString(),
              })
            }
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add to Timeline
          </button>
        </div>
      )}

      {/* Interactive Waveform Deck & Effects Rack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101014] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{selectedTrack.category} · {selectedTrack.license}</div>
              <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">{selectedTrack.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => void togglePlay(selectedTrack)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {playingId === selectedTrack.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {playingId === selectedTrack.id ? 'Pause' : 'Preview'}
              </button>
              <button
                onClick={() => void handleDownloadWav(selectedTrack)}
                className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> WAV
              </button>
              <button
                onClick={() => handleSendToEditor(selectedTrack)}
                className="px-3 py-2 rounded-lg border border-red-600/50 text-red-600 dark:text-red-400 hover:bg-red-600/10 text-xs font-semibold"
              >
                Use in Editor
              </button>
            </div>
          </div>

          {/* Waveform Bars */}
          <div className="relative h-36 rounded-lg bg-neutral-950 border border-neutral-800 px-3 flex items-center gap-[3px] overflow-hidden">
            {peaks.map((p, idx) => {
              const pct = (idx / peaks.length) * 100;
              const inSelection = pct >= trimRange[0] && pct <= trimRange[1];
              const isPlayingTrack = playingId === selectedTrack.id;
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-full transition-all duration-200 ${inSelection ? 'bg-red-500' : 'bg-neutral-700'} ${isPlayingTrack && inSelection ? 'animate-wave-live' : ''}`}
                  style={{
                    height: `${Math.round(p * (fx.volume / 100) * 88)}%`,
                    maxHeight: '94%',
                    animationDelay: isPlayingTrack ? `${(idx % 12) * 55}ms` : undefined,
                  }}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-neutral-500 dark:text-neutral-400">
                <span>Trim Start</span>
                <span className="font-mono tabular-nums">{trimRange[0]}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, trimRange[1] - 10)}
                value={trimRange[0]}
                onChange={(e) => setTrimRange([Number(e.target.value), trimRange[1]])}
                className="w-full studio-slider"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-neutral-500 dark:text-neutral-400">
                <span>Trim End</span>
                <span className="font-mono tabular-nums">{trimRange[1]}%</span>
              </div>
              <input
                type="range"
                min={Math.min(100, trimRange[0] + 10)}
                max={100}
                value={trimRange[1]}
                onChange={(e) => setTrimRange([trimRange[0], Number(e.target.value)])}
                className="w-full studio-slider"
              />
            </label>
          </div>
        </div>

        {/* Audio Processing Rack */}
        <div className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101014] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-red-600" />
            <h2 className="font-display font-semibold text-base text-neutral-950 dark:text-white">
              Effects & Mastering Rack
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs">
            {[
              { key: 'volume', label: 'Gain / Volume', min: 0, max: 160, unit: '%' },
              { key: 'noiseReduction', label: 'Noise Reduction', min: 0, max: 100, unit: '%' },
              { key: 'echoRemoval', label: 'Echo Removal', min: 0, max: 100, unit: '%' },
              { key: 'reverb', label: 'Reverb', min: 0, max: 100, unit: '%' },
              { key: 'bass', label: 'Bass Boost', min: -12, max: 12, unit: ' dB' },
              { key: 'treble', label: 'Treble', min: -12, max: 12, unit: ' dB' },
              { key: 'pan', label: 'Stereo Pan', min: -100, max: 100, unit: '' },
              { key: 'pitch', label: 'Pitch Shift', min: -12, max: 12, unit: ' st' },
            ].map((s) => (
              <label key={s.key} className="space-y-1">
                <div className="flex justify-between text-neutral-600 dark:text-neutral-300">
                  <span>{s.label}</span>
                  <span className="font-mono tabular-nums text-neutral-400">
                    {fx[s.key as keyof typeof fx]}
                    {s.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={Number(fx[s.key as keyof typeof fx])}
                  onChange={(e) => setFx((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs">
            {[
              { key: 'compressor', label: 'Compressor' },
              { key: 'limiter', label: 'Limiter' },
              { key: 'normalize', label: 'Normalize' },
              { key: 'voiceEnhance', label: 'Voice Enhance' },
              { key: 'ducking', label: 'Audio Ducking' },
            ].map((opt) => (
              <label key={opt.key} className="inline-flex items-center gap-1.5 cursor-pointer text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={Boolean(fx[opt.key as keyof typeof fx])}
                  onChange={(e) => setFx((prev) => ({ ...prev, [opt.key]: e.target.checked }))}
                  className="accent-red-600"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Real Noise Reduction & Auto Audio Ducking Workbench */}
      <AudioDspWorkbench
        activePresetId={selectedTrack.id}
        activePresetTitle={selectedTrack.title}
        recordedBlob={recordedBlob}
      />

      {/* Licensed Audio Library */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
            Royalty-Free Audio Library
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search music or SFX..."
              aria-label="Search audio library"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#121216] text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {AUDIO_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                category === cat
                  ? 'bg-red-600 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 dark:bg-[#121216] border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
              <tr>
                <th className="py-3 px-4 font-semibold">Track</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Mood</th>
                <th className="py-3 px-4 font-semibold text-right">Duration</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {filtered.map((track) => (
                <tr key={track.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-neutral-950 dark:text-white">{track.title}</div>
                    <div className="text-[11px] text-neutral-500">{track.license}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-neutral-600 dark:text-neutral-400">{track.category}</td>
                  <td className="py-3 px-4 text-xs text-neutral-600 dark:text-neutral-400">{track.mood}</td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-right text-neutral-600 dark:text-neutral-400">
                    {track.duration}s
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => void togglePlay(track)}
                        className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:border-red-600 text-neutral-800 dark:text-neutral-200"
                      >
                        {playingId === track.id ? 'Stop' : 'Play'}
                      </button>
                      <button
                        onClick={() => handleSendToEditor(track)}
                        className="px-2.5 py-1.5 rounded bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
                      >
                        Add
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
