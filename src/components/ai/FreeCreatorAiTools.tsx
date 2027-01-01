import { useState } from 'react';
import { Check, Copy, Download, Languages, Sparkles } from 'lucide-react';
import type { StudioProject, SubtitleCue } from '../../types/studio';
import { generateSrt, generateVtt } from '../../lib/timelineEngine';
import { downloadBlob } from '../../lib/studioExport';

interface SeoResult {
  titles: string[];
  hooks: string[];
  description: string;
  hashtags: string[];
  thumbnailIdeas: string[];
}

interface SeoPackToolProps {
  onStatus: (msg: string) => void;
  onError: (msg: string | null) => void;
  onLog: (toolName: string, prompt: string, summary: string) => void;
}

export function SeoPackTool({ onStatus, onError, onLog }: SeoPackToolProps) {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState('YouTube');
  const [audience, setAudience] = useState('Creators & editors');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SeoResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/seo-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, platform, audience }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Failed to generate titles & tags.');
      setResult(data);
      onStatus('Generated titles, hooks, description, hashtags & thumbnail ideas free of cost.');
      onLog('AI Titles, Tags & Hooks', topic, `${(data.titles || []).length} titles for ${platform}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to generate SEO pack.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[240px]">
          <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
            AI Titles, Tags &amp; Hooks
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Generate viral video titles, opening hooks, SEO descriptions, hashtags, and thumbnail text ideas tailored to your platform.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
          Free Tier · Zero Billing
        </span>
      </div>

      <textarea
        rows={3}
        required
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="Describe your video (e.g. How to color grade moody night footage in 5 minutes inside the browser)..."
        className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg text-xs">
        <label className="space-y-1 text-neutral-600 dark:text-neutral-400">
          <span>Platform</span>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white"
          >
            <option>YouTube</option>
            <option>YouTube Shorts</option>
            <option>Instagram Reels</option>
            <option>TikTok</option>
            <option>LinkedIn Video</option>
          </select>
        </label>
        <label className="space-y-1 text-neutral-600 dark:text-neutral-400">
          <span>Target Audience</span>
          <input
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white"
          />
        </label>
      </div>

      <button
        disabled={busy}
        className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 studio-btn-press"
      >
        <Sparkles className="w-4 h-4" />
        {busy ? 'Generating Pack…' : 'Generate Titles & Hooks'}
      </button>

      {result && (
        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="font-semibold text-neutral-950 dark:text-white">Viral Titles</h3>
              {(result.titles || []).map((t, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-2">
                  <span className="text-neutral-900 dark:text-neutral-100 font-medium">{t}</span>
                  <button
                    type="button"
                    onClick={() => copyText(`title-${i}`, t)}
                    className="p-1 text-neutral-500 hover:text-red-600 shrink-0"
                    aria-label="Copy title"
                  >
                    {copiedKey === `title-${i}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-neutral-950 dark:text-white">Opening Hooks (First 3 Seconds)</h3>
              {(result.hooks || []).map((h, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-2">
                  <span className="text-neutral-700 dark:text-neutral-300">{h}</span>
                  <button
                    type="button"
                    onClick={() => copyText(`hook-${i}`, h)}
                    className="p-1 text-neutral-500 hover:text-red-600 shrink-0"
                    aria-label="Copy hook"
                  >
                    {copiedKey === `hook-${i}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}

              <h3 className="font-semibold text-neutral-950 dark:text-white pt-2">Thumbnail Text Ideas</h3>
              <div className="flex flex-wrap gap-2">
                {(result.thumbnailIdeas || []).map((idea, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => copyText(`thumb-${i}`, idea)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold hover:border-red-500 inline-flex items-center gap-1.5"
                  >
                    <span>{idea}</span>
                    {copiedKey === `thumb-${i}` && <Check className="w-3 h-3 text-emerald-600" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-neutral-950 dark:text-white">SEO Description</h3>
              <button
                type="button"
                onClick={() => copyText('desc', result.description)}
                className="text-[11px] font-semibold text-red-600 hover:underline inline-flex items-center gap-1"
              >
                {copiedKey === 'desc' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedKey === 'desc' ? 'Copied' : 'Copy description'}
              </button>
            </div>
            <p className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
              {result.description}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-neutral-950 dark:text-white">Hashtags</h3>
              <button
                type="button"
                onClick={() => copyText('tags', (result.hashtags || []).join(' '))}
                className="text-[11px] font-semibold text-red-600 hover:underline inline-flex items-center gap-1"
              >
                {copiedKey === 'tags' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedKey === 'tags' ? 'Copied' : 'Copy all tags'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(result.hashtags || []).map((tag, i) => (
                <span key={i} className="px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-mono text-[11px]">
                  {tag.startsWith('#') ? tag : `#${tag}`}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

interface SubtitleTranslatorToolProps {
  activeProject: StudioProject;
  onUpdateProject: (next: StudioProject) => void;
  onStatus: (msg: string) => void;
  onError: (msg: string | null) => void;
  onLog: (toolName: string, prompt: string, summary: string) => void;
}

const LANGUAGES = [
  'Spanish',
  'Urdu',
  'Arabic',
  'Hindi',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Chinese (Simplified)',
  'English',
];

export function SubtitleTranslatorTool({
  activeProject,
  onUpdateProject,
  onStatus,
  onError,
  onLog,
}: SubtitleTranslatorToolProps) {
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [sourceText, setSourceText] = useState(() =>
    activeProject.subtitles.length > 0
      ? activeProject.subtitles.map((c) => c.text).join('\n')
      : 'Welcome back to the studio.\nToday we are crafting a cinematic color grade.\nWatch the highlights bloom in real time.'
  );
  const [busy, setBusy] = useState(false);
  const [translatedCues, setTranslatedCues] = useState<SubtitleCue[]>([]);

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    onError(null);
    setBusy(true);
    try {
      const cuesToTranslate: SubtitleCue[] =
        activeProject.subtitles.length > 0 &&
        sourceText.trim() === activeProject.subtitles.map((c) => c.text).join('\n').trim()
          ? activeProject.subtitles
          : sourceText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .map((text, idx) => ({
                id: `tr-${idx + 1}`,
                startSec: idx * 3,
                endSec: idx * 3 + 2.8,
                text,
              }));

      const resp = await fetch('/api/ai/translate-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLanguage, cues: cuesToTranslate }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Subtitle translation failed.');

      const outCues: SubtitleCue[] = (data.cues || []).map((c: any, idx: number) => ({
        id: String(c?.id || `tr-${idx + 1}`),
        startSec: Number(c?.startSec) || idx * 3,
        endSec: Number(c?.endSec) || idx * 3 + 2.8,
        text: String(c?.text || ''),
      }));
      setTranslatedCues(outCues);
      onStatus(`Translated ${outCues.length} subtitle lines to ${targetLanguage} free of cost.`);
      onLog('AI Subtitle Translator', `${targetLanguage}`, `Translated ${outCues.length} cues`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to translate subtitles.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleTranslate} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[240px]">
          <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
            AI Subtitle Translator
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Translate your project captions or narration lines into 10 languages while preserving exact timestamps for SRT/VTT export.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
          Free Tier · Zero Billing
        </span>
      </div>

      <textarea
        rows={5}
        required
        value={sourceText}
        onChange={(e) => setSourceText(e.target.value)}
        placeholder="One caption line per row..."
        className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
      />

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
          <span>Translate to</span>
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        </label>
        <button
          disabled={busy}
          className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-2 studio-btn-press"
        >
          <Languages className="w-4 h-4" />
          {busy ? 'Translating…' : 'Translate Subtitles'}
        </button>
      </div>

      {translatedCues.length > 0 && (
        <div className="space-y-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateProject({ ...activeProject, subtitles: translatedCues });
                onStatus(`Applied ${translatedCues.length} ${targetLanguage} subtitles to "${activeProject.title}".`);
              }}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
            >
              Apply to Active Project
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([generateSrt(translatedCues)], { type: 'text/plain' }), `captions_${targetLanguage.toLowerCase()}.srt`)}
              className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 hover:border-red-500"
            >
              <Download className="w-3.5 h-3.5" /> Download SRT
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([generateVtt(translatedCues)], { type: 'text/vtt' }), `captions_${targetLanguage.toLowerCase()}.vtt`)}
              className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium inline-flex items-center gap-1 hover:border-red-500"
            >
              <Download className="w-3.5 h-3.5" /> Download VTT
            </button>
          </div>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {translatedCues.map((c) => (
              <div key={c.id} className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs flex gap-3">
                <span className="font-mono tabular-nums text-red-500 shrink-0">{c.startSec.toFixed(1)}s–{c.endSec.toFixed(1)}s</span>
                <span className="text-neutral-900 dark:text-neutral-100">{c.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
