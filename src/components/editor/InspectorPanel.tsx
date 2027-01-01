import { useState } from 'react';
import {
  Captions,
  Download,
  FlipHorizontal,
  FlipVertical,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import type {
  EffectPreset,
  SubtitleCue,
  TextOverlayConfig,
  TimelineClip,
  TransitionType,
} from '../../types/studio';
import { DEFAULT_COLOR, DEFAULT_TRANSFORM, generateSrt, generateVtt } from '../../lib/timelineEngine';
import { downloadBlob } from '../../lib/studioExport';

interface InspectorPanelProps {
  selectedClip: TimelineClip | null;
  subtitles: SubtitleCue[];
  onUpdateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => void;
  onUpdateSubtitles: (subs: SubtitleCue[]) => void;
  onAddTextOverlay: (preset: 'title' | 'lower-third' | 'end-screen') => void;
}

const EFFECTS: { id: EffectPreset; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'retro', label: 'Retro' },
  { id: 'bw', label: 'Black & White' },
  { id: 'vhs', label: 'VHS' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'film', label: 'Film' },
  { id: 'neon', label: 'Neon' },
  { id: 'rgb-split', label: 'RGB Split' },
  { id: 'motion-blur', label: 'Motion Blur' },
  { id: 'light-leaks', label: 'Light Leaks' },
  { id: 'camera-shake', label: 'Camera Shake' },
];

const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'blur', label: 'Blur' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'circle', label: 'Circle' },
  { id: 'glitch', label: 'Glitch' },
];

function SliderRow({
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
    <label className="block space-y-1">
      <div className="flex justify-between text-[11px] text-neutral-300">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-neutral-400">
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

export function InspectorPanel({
  selectedClip,
  subtitles,
  onUpdateClip,
  onUpdateSubtitles,
  onAddTextOverlay,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<'adjust' | 'effects' | 'text' | 'audio' | 'captions'>('adjust');

  const update = (fn: (clip: TimelineClip) => TimelineClip) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, fn);
  };

  return (
    <aside className="w-full lg:w-[300px] border-l border-neutral-800 bg-[#111114] flex flex-col shrink-0 min-h-0">
      {/* Tab Strip */}
      <div className="grid grid-cols-5 border-b border-neutral-800 bg-[#141418]" role="tablist" aria-label="Inspector tabs">
        {[
          { id: 'adjust', label: 'Edit', icon: Sliders },
          { id: 'effects', label: 'FX', icon: Sparkles },
          { id: 'text', label: 'Text', icon: Type },
          { id: 'audio', label: 'Audio', icon: Volume2 },
          { id: 'captions', label: 'Subs', icon: Captions },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id as typeof tab)}
              className={`py-2.5 flex flex-col items-center gap-1 text-[10px] font-medium border-b-2 transition-colors ${
                active
                  ? 'border-red-600 text-white bg-neutral-900/60'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs text-neutral-200">
        {tab === 'captions' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">Subtitles ({subtitles.length})</h3>
              <button
                onClick={() =>
                  onUpdateSubtitles([
                    ...subtitles,
                    {
                      id: `sub-${Date.now()}`,
                      startSec: subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec + 0.2 : 0,
                      endSec: subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec + 3.2 : 3,
                      text: 'New caption line',
                    },
                  ])
                }
                className="px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[11px] font-medium inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Cue
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => downloadBlob(new Blob([generateSrt(subtitles)], { type: 'text/plain' }), 'captions.srt')}
                className="flex-1 py-1.5 rounded border border-neutral-700 hover:border-red-600 text-[11px] inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3 h-3" /> Export SRT
              </button>
              <button
                onClick={() => downloadBlob(new Blob([generateVtt(subtitles)], { type: 'text/vtt' }), 'captions.vtt')}
                className="flex-1 py-1.5 rounded border border-neutral-700 hover:border-red-600 text-[11px] inline-flex items-center justify-center gap-1"
              >
                <Download className="w-3 h-3" /> Export VTT
              </button>
            </div>

            <div className="space-y-2.5">
              {subtitles.map((cue, idx) => (
                <div key={cue.id} className="p-2.5 rounded-lg border border-neutral-800 bg-neutral-900/70 space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[10px]">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.1"
                        value={cue.startSec}
                        aria-label={`Subtitle ${idx + 1} start seconds`}
                        onChange={(e) => {
                          const next = subtitles.slice();
                          next[idx] = { ...cue, startSec: Math.max(0, Number(e.target.value) || 0) };
                          onUpdateSubtitles(next);
                        }}
                        className="w-14 px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-700 text-neutral-200"
                      />
                      <span>→</span>
                      <input
                        type="number"
                        step="0.1"
                        value={cue.endSec}
                        aria-label={`Subtitle ${idx + 1} end seconds`}
                        onChange={(e) => {
                          const next = subtitles.slice();
                          next[idx] = { ...cue, endSec: Math.max(cue.startSec + 0.2, Number(e.target.value) || 0.2) };
                          onUpdateSubtitles(next);
                        }}
                        className="w-14 px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-700 text-neutral-200"
                      />
                    </div>
                    <button
                      onClick={() => onUpdateSubtitles(subtitles.filter((s) => s.id !== cue.id))}
                      className="text-neutral-500 hover:text-red-400"
                      aria-label={`Remove subtitle ${idx + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={cue.text}
                    onChange={(e) => {
                      const next = subtitles.slice();
                      next[idx] = { ...cue, text: e.target.value };
                      onUpdateSubtitles(next);
                    }}
                    className="w-full px-2 py-1.5 rounded bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-600"
                  />
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'text' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="font-semibold text-white">Insert Graphic / Title</h3>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  onClick={() => onAddTextOverlay('title')}
                  className="py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold text-left"
                >
                  + Add Heading / Title
                </button>
                <button
                  onClick={() => onAddTextOverlay('lower-third')}
                  className="py-2 px-3 rounded-lg border border-neutral-700 hover:border-red-600 text-neutral-200 text-xs text-left"
                >
                  + Add Lower Third Callout
                </button>
                <button
                  onClick={() => onAddTextOverlay('end-screen')}
                  className="py-2 px-3 rounded-lg border border-neutral-700 hover:border-red-600 text-neutral-200 text-xs text-left"
                >
                  + Add End Screen Card
                </button>
              </div>
            </div>

            {selectedClip?.type === 'text' && selectedClip.text ? (
              <div className="space-y-3 pt-3 border-t border-neutral-800">
                <label className="block space-y-1">
                  <span className="text-[11px] text-neutral-400">Text Content</span>
                  <textarea
                    rows={2}
                    value={selectedClip.text.content}
                    onChange={(e) =>
                      update((c) => ({ ...c, text: { ...c.text!, content: e.target.value } }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-neutral-900 border border-neutral-700 text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-neutral-400">Font</span>
                    <select
                      value={selectedClip.text.fontFamily}
                      onChange={(e) =>
                        update((c) => ({ ...c, text: { ...c.text!, fontFamily: e.target.value } }))
                      }
                      className="w-full px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-white text-[11px]"
                    >
                      <option value="Outfit">Outfit</option>
                      <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                      <option value="JetBrains Mono">JetBrains Mono</option>
                      <option value="Georgia">Georgia</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-neutral-400">Animation</span>
                    <select
                      value={selectedClip.text.animation}
                      onChange={(e) =>
                        update((c) => ({
                          ...c,
                          text: { ...c.text!, animation: e.target.value as TextOverlayConfig['animation'] },
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-white text-[11px]"
                    >
                      <option value="none">None</option>
                      <option value="fade">Fade</option>
                      <option value="slide-up">Slide Up</option>
                      <option value="typewriter">Typewriter</option>
                      <option value="zoom">Zoom</option>
                    </select>
                  </label>
                </div>

                <SliderRow
                  label="Font Size"
                  value={selectedClip.text.fontSize}
                  min={18}
                  max={110}
                  unit="px"
                  onChange={(v) => update((c) => ({ ...c, text: { ...c.text!, fontSize: v } }))}
                />
                <SliderRow
                  label="Vertical Position"
                  value={selectedClip.text.positionY}
                  min={12}
                  max={90}
                  unit="%"
                  onChange={(v) => update((c) => ({ ...c, text: { ...c.text!, positionY: v } }))}
                />
                <SliderRow
                  label="Background Opacity"
                  value={Math.round(selectedClip.text.backgroundOpacity * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update((c) => ({ ...c, text: { ...c.text!, backgroundOpacity: v / 100 } }))}
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700">
                    <span className="text-[11px]">Text Color</span>
                    <input
                      type="color"
                      value={selectedClip.text.color}
                      onChange={(e) => update((c) => ({ ...c, text: { ...c.text!, color: e.target.value } }))}
                      className="w-6 h-5 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700">
                    <span className="text-[11px]">Box Color</span>
                    <input
                      type="color"
                      value={selectedClip.text.backgroundColor}
                      onChange={(e) => update((c) => ({ ...c, text: { ...c.text!, backgroundColor: e.target.value } }))}
                      className="w-6 h-5 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-[11px] text-neutral-300">
                  <input
                    type="checkbox"
                    checked={selectedClip.text.shadow}
                    onChange={(e) => update((c) => ({ ...c, text: { ...c.text!, shadow: e.target.checked } }))}
                    className="accent-red-600"
                  />
                  Enable drop shadow
                </label>
              </div>
            ) : (
              <p className="text-[11px] text-neutral-500">Select a text clip on the timeline to edit styling.</p>
            )}
          </div>
        ) : !selectedClip ? (
          <div className="py-12 text-center space-y-2 text-neutral-500">
            <p className="text-xs font-medium text-neutral-300">No clip selected</p>
            <p className="text-[11px]">Click any clip on the timeline to inspect transforms, grading, effects, or audio controls.</p>
          </div>
        ) : tab === 'effects' ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="font-semibold text-white">Cinematic Effects</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {EFFECTS.map((fx) => (
                  <button
                    key={fx.id}
                    onClick={() => update((c) => ({ ...c, effectPreset: fx.id }))}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-medium border text-left transition-colors ${
                      selectedClip.effectPreset === fx.id
                        ? 'border-red-600 bg-red-600/15 text-white'
                        : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-600'
                    }`}
                  >
                    {fx.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-neutral-800">
              <h3 className="font-semibold text-white">Transitions</h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-neutral-400">Transition In</span>
                  <select
                    value={selectedClip.transitionIn}
                    onChange={(e) => update((c) => ({ ...c, transitionIn: e.target.value as TransitionType }))}
                    className="w-full px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-white text-[11px]"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-neutral-400">Transition Out</span>
                  <select
                    value={selectedClip.transitionOut}
                    onChange={(e) => update((c) => ({ ...c, transitionOut: e.target.value as TransitionType }))}
                    className="w-full px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-white text-[11px]"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <SliderRow
                label="Fade In"
                value={selectedClip.fadeIn}
                min={0}
                max={4}
                step={0.1}
                unit="s"
                onChange={(v) => update((c) => ({ ...c, fadeIn: v }))}
              />
              <SliderRow
                label="Fade Out"
                value={selectedClip.fadeOut}
                min={0}
                max={4}
                step={0.1}
                unit="s"
                onChange={(v) => update((c) => ({ ...c, fadeOut: v }))}
              />
            </div>
          </div>
        ) : tab === 'audio' ? (
          <div className="space-y-4">
            <h3 className="font-semibold text-white">Audio Mix & Effects</h3>
            <SliderRow
              label="Volume"
              value={Math.round(selectedClip.audio.volume * 100)}
              min={0}
              max={200}
              unit="%"
              onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, volume: v / 100 } }))}
            />
            <SliderRow
              label="Fade In"
              value={selectedClip.audio.fadeIn}
              min={0}
              max={5}
              step={0.1}
              unit="s"
              onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, fadeIn: v } }))}
            />
            <SliderRow
              label="Fade Out"
              value={selectedClip.audio.fadeOut}
              min={0}
              max={5}
              step={0.1}
              unit="s"
              onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, fadeOut: v } }))}
            />
            <SliderRow
              label="Pitch Shift"
              value={selectedClip.audio.pitch}
              min={-12}
              max={12}
              unit=" st"
              onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, pitch: v } }))}
            />
            <SliderRow
              label="Stereo Pan (L / R)"
              value={Math.round(selectedClip.audio.pan * 100)}
              min={-100}
              max={100}
              onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, pan: v / 100 } }))}
            />
            <div className="pt-2 border-t border-neutral-800 space-y-3">
              <SliderRow
                label="Noise Reduction"
                value={selectedClip.audio.noiseReduction}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, noiseReduction: v } }))}
              />
              <SliderRow
                label="Echo Removal"
                value={selectedClip.audio.echoRemoval}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, echoRemoval: v } }))}
              />
              <SliderRow
                label="Reverb"
                value={selectedClip.audio.reverb}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, reverb: v } }))}
              />
              <SliderRow
                label="Bass Boost"
                value={selectedClip.audio.bass}
                min={-12}
                max={12}
                unit=" dB"
                onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, bass: v } }))}
              />
              <SliderRow
                label="Treble"
                value={selectedClip.audio.treble}
                min={-12}
                max={12}
                unit=" dB"
                onChange={(v) => update((c) => ({ ...c, audio: { ...c.audio, treble: v } }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-800 text-[11px]">
              {[
                { key: 'voiceEnhance', label: 'Voice Enhance' },
                { key: 'compressor', label: 'Compressor' },
                { key: 'limiter', label: 'Limiter' },
                { key: 'normalize', label: 'Normalize' },
                { key: 'ducking', label: 'Auto Ducking' },
                { key: 'loop', label: 'Loop Audio' },
              ].map((opt) => (
                <label key={opt.key} className="inline-flex items-center gap-2 cursor-pointer text-neutral-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedClip.audio[opt.key as keyof typeof selectedClip.audio])}
                    onChange={(e) =>
                      update((c) => ({ ...c, audio: { ...c.audio, [opt.key]: e.target.checked } }))
                    }
                    className="accent-red-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
        ) : (
          /* ADJUST TAB */
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white truncate pr-2">{selectedClip.name}</span>
              <button
                onClick={() =>
                  update((c) => ({
                    ...c,
                    color: { ...DEFAULT_COLOR },
                    transform: { ...DEFAULT_TRANSFORM },
                    speed: 1,
                    effectPreset: 'none',
                  }))
                }
                className="text-[11px] text-neutral-400 hover:text-white inline-flex items-center gap-1 shrink-0"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Playback & Speed */}
            <div className="space-y-2.5 pb-4 border-b border-neutral-800">
              <SliderRow
                label="Speed"
                value={selectedClip.speed}
                min={0.25}
                max={4}
                step={0.25}
                unit="x"
                onChange={(v) => update((c) => ({ ...c, speed: v }))}
              />
              <SliderRow
                label="Duration"
                value={selectedClip.duration}
                min={0.5}
                max={60}
                step={0.5}
                unit="s"
                onChange={(v) => update((c) => ({ ...c, duration: v }))}
              />
              <div className="flex flex-wrap gap-3 text-[11px] pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedClip.reversed}
                    onChange={(e) => update((c) => ({ ...c, reversed: e.target.checked }))}
                    className="accent-red-600"
                  />
                  Reverse
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedClip.freezeFrame}
                    onChange={(e) => update((c) => ({ ...c, freezeFrame: e.target.checked }))}
                    className="accent-red-600"
                  />
                  Freeze
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedClip.stabilized}
                    onChange={(e) => update((c) => ({ ...c, stabilized: e.target.checked }))}
                    className="accent-red-600"
                  />
                  Stabilize
                </label>
              </div>
            </div>

            {/* Transform & Crop */}
            <div className="space-y-2.5 pb-4 border-b border-neutral-800">
              <h4 className="font-semibold text-white">Transform & Mask</h4>
              <SliderRow
                label="Zoom / Scale"
                value={Math.round(selectedClip.transform.scale * 100)}
                min={25}
                max={250}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, scale: v / 100 } }))}
              />
              <SliderRow
                label="Pan X"
                value={selectedClip.transform.x}
                min={-60}
                max={60}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, x: v } }))}
              />
              <SliderRow
                label="Pan Y"
                value={selectedClip.transform.y}
                min={-60}
                max={60}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, y: v } }))}
              />
              <SliderRow
                label="Rotation"
                value={selectedClip.transform.rotation}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, rotation: v } }))}
              />
              <SliderRow
                label="Opacity"
                value={Math.round(selectedClip.transform.opacity * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => update((c) => ({ ...c, transform: { ...c.transform, opacity: v / 100 } }))}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, flipH: !c.transform.flipH } }))}
                  className={`flex-1 py-1.5 rounded border text-[11px] flex items-center justify-center gap-1 ${
                    selectedClip.transform.flipH ? 'border-red-600 bg-red-600/15 text-white' : 'border-neutral-700 text-neutral-300'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                </button>
                <button
                  onClick={() => update((c) => ({ ...c, transform: { ...c.transform, flipV: !c.transform.flipV } }))}
                  className={`flex-1 py-1.5 rounded border text-[11px] flex items-center justify-center gap-1 ${
                    selectedClip.transform.flipV ? 'border-red-600 bg-red-600/15 text-white' : 'border-neutral-700 text-neutral-300'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" /> Flip V
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-neutral-400">Mask Shape</span>
                <select
                  value={selectedClip.transform.maskShape}
                  onChange={(e) =>
                    update((c) => ({
                      ...c,
                      transform: { ...c.transform, maskShape: e.target.value as typeof c.transform.maskShape },
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-white text-[11px]"
                >
                  <option value="none">None</option>
                  <option value="rounded">Rounded Frame</option>
                  <option value="circle">Circle Vignette</option>
                  <option value="cinema">Cinema Letterbox</option>
                </select>
              </label>
            </div>

            {/* Color Grading */}
            <div className="space-y-2.5 pb-4 border-b border-neutral-800">
              <h4 className="font-semibold text-white">Color Correction & Grading</h4>
              <SliderRow label="Brightness" value={selectedClip.color.brightness} min={20} max={180} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, brightness: v } }))} />
              <SliderRow label="Contrast" value={selectedClip.color.contrast} min={20} max={180} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, contrast: v } }))} />
              <SliderRow label="Saturation" value={selectedClip.color.saturation} min={0} max={200} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, saturation: v } }))} />
              <SliderRow label="Exposure" value={selectedClip.color.exposure} min={-100} max={100} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, exposure: v } }))} />
              <SliderRow label="Temperature" value={selectedClip.color.temperature} min={-100} max={100} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, temperature: v } }))} />
              <SliderRow label="Tint" value={selectedClip.color.tint} min={-100} max={100} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, tint: v } }))} />
              <SliderRow label="Sharpness" value={selectedClip.color.sharpness} min={0} max={100} onChange={(v) => update((c) => ({ ...c, color: { ...c.color, sharpness: v } }))} />
              <SliderRow label="Blur" value={selectedClip.color.blur} min={0} max={16} step={0.5} unit="px" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, blur: v } }))} />
              <SliderRow label="Vignette" value={selectedClip.color.vignette} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, vignette: v } }))} />
              <SliderRow label="Film Grain" value={selectedClip.color.grain} min={0} max={100} unit="%" onChange={(v) => update((c) => ({ ...c, color: { ...c.color, grain: v } }))} />
            </div>

            {/* Green Screen / Chroma Key */}
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedClip.transform.chromaKeyEnabled}
                  onChange={(e) =>
                    update((c) => ({
                      ...c,
                      transform: { ...c.transform, chromaKeyEnabled: e.target.checked },
                    }))
                  }
                  className="accent-red-600"
                />
                Green Screen / Chroma Key
              </label>
              {selectedClip.transform.chromaKeyEnabled && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-neutral-400">Key Color</span>
                    <input
                      type="color"
                      value={selectedClip.transform.chromaKeyColor}
                      onChange={(e) =>
                        update((c) => ({
                          ...c,
                          transform: { ...c.transform, chromaKeyColor: e.target.value },
                        }))
                      }
                      className="w-8 h-6 bg-transparent cursor-pointer"
                    />
                  </div>
                  <SliderRow
                    label="Threshold"
                    value={selectedClip.transform.chromaKeyThreshold}
                    min={5}
                    max={95}
                    unit="%"
                    onChange={(v) =>
                      update((c) => ({
                        ...c,
                        transform: { ...c.transform, chromaKeyThreshold: v },
                      }))
                    }
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
