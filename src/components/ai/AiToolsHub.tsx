import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Captions,
  Download,
  Eraser,
  FileText,
  Film,
  Hash,
  ImagePlus,
  Languages,
  Layers,
  Mic,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type { AiHistoryItem, AppPage, MediaAsset, SmartEditAction, StudioProject, SubtitleCue } from '../../types/studio';
import { applySmartEditActions, generateSrt, generateVtt } from '../../lib/timelineEngine';
import { downloadBlob } from '../../lib/studioExport';
import {
  normalizeMotionVideoPlan,
  recordMotionVideoWebm,
  type MotionEffectType,
  type MotionVideoPlan,
} from '../../lib/motionVideoEngine';
import { FreeObjectRemover } from './FreeObjectRemover';
import { SeoPackTool, SubtitleTranslatorTool } from './FreeCreatorAiTools';

type ToolId =
  | 'bg-remover'
  | 'auto-captions'
  | 'translator'
  | 'seo-pack'
  | 'voice-enhancer'
  | 'tts'
  | 'stt'
  | 'video-gen'
  | 'script-gen'
  | 'smart-edit'
  | 'object-remover'
  | 'face-enhance'
  | 'upscaler'
  | 'summarizer';

interface AiToolsHubProps {
  initialPage: AppPage;
  activeProject: StudioProject;
  onUpdateProject: (next: StudioProject) => void;
  onAddMediaAsset: (asset: MediaAsset) => void;
  onLogAiHistory: (item: AiHistoryItem) => void;
  onOpenEditor: () => void;
}

const TOOL_LIST: { id: ToolId; label: string; desc: string; icon: typeof Sparkles }[] = [
  { id: 'script-gen', label: 'AI Script Generator', desc: 'YouTube, Shorts, TikTok, Reels & promo scripts', icon: FileText },
  { id: 'seo-pack', label: 'AI Titles, Tags & Hooks', desc: 'Free viral titles, hooks, hashtags & SEO copy', icon: Hash },
  { id: 'smart-edit', label: 'AI Smart Video Editor', desc: 'Edit timeline using natural-language commands', icon: Wand2 },
  { id: 'tts', label: 'AI Text to Speech', desc: 'Natural studio voice WAV generation', icon: AudioLines },
  { id: 'auto-captions', label: 'AI Auto Captions', desc: 'Synchronized subtitles with SRT & VTT export', icon: Captions },
  { id: 'translator', label: 'AI Subtitle Translator', desc: 'Free 10-language subtitle translation', icon: Languages },
  { id: 'stt', label: 'AI Speech to Text', desc: 'Transcribe uploaded audio files', icon: Mic },
  { id: 'summarizer', label: 'AI Video Summarizer', desc: 'Chapters, takeaways & short-clip suggestions', icon: Sparkles },
  { id: 'bg-remover', label: 'AI Background Remover', desc: 'Chroma & color-key cutout with PNG export', icon: Layers },
  { id: 'object-remover', label: 'AI Object Remover', desc: 'Free brush mask & in-browser object removal', icon: Eraser },
  { id: 'video-gen', label: 'AI Video Generator', desc: 'Free AI motion videos rendered to WebM', icon: Film },
  { id: 'voice-enhancer', label: 'AI Voice Enhancer', desc: 'Browser speech clarity & noise reduction EQ', icon: AudioLines },
  { id: 'face-enhance', label: 'AI Face Enhancement', desc: 'Lighting, clarity & denoise canvas filter', icon: Sparkles },
  { id: 'upscaler', label: 'AI Video Upscaler', desc: 'High-contrast sharpening & export scaling', icon: ImagePlus },
];

function pageToTool(page: AppPage): ToolId {
  switch (page) {
    case 'ai-video':
      return 'video-gen';
    case 'ai-voice':
      return 'tts';
    case 'ai-subtitles':
      return 'auto-captions';
    case 'ai-background':
      return 'bg-remover';
    case 'ai-enhancer':
      return 'upscaler';
    default:
      return 'script-gen';
  }
}

export function AiToolsHub({
  initialPage,
  activeProject,
  onUpdateProject,
  onAddMediaAsset,
  onLogAiHistory,
  onOpenEditor,
}: AiToolsHubProps) {
  const [tool, setTool] = useState<ToolId>(() => pageToTool(initialPage));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    setTool(pageToTool(initialPage));
  }, [initialPage]);

  // Script Generator state
  const [scriptTopic, setScriptTopic] = useState('');
  const [scriptFormat, setScriptFormat] = useState('YouTube Video');
  const [scriptTone, setScriptTone] = useState('Clear and engaging');
  const [scriptDuration, setScriptDuration] = useState(60);
  const [scriptResult, setScriptResult] = useState<any>(null);

  // Smart Edit state
  const [smartPrompt, setSmartPrompt] = useState('');
  const [smartNotes, setSmartNotes] = useState<string[]>([]);

  // TTS state
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('Kore');
  const [ttsLang, setTtsLang] = useState('en-US');
  const [ttsStyle, setTtsStyle] = useState('Warm, professional documentary narrator');
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);

  // Captions / STT state
  const [captionInput, setCaptionInput] = useState('');
  const [captionDur, setCaptionDur] = useState(20);
  const [generatedCues, setGeneratedCues] = useState<SubtitleCue[]>([]);
  const [transcriptResult, setTranscriptResult] = useState('');

  // Summarizer state
  const [summaryTitle, setSummaryTitle] = useState(activeProject.title);
  const [summaryInput, setSummaryInput] = useState('');
  const [summaryResult, setSummaryResult] = useState<any>(null);

  // Free AI Motion Video Generator state
  const [vidPrompt, setVidPrompt] = useState('');
  const [vidAspect, setVidAspect] = useState<'16:9' | '9:16'>('16:9');
  const [vidDuration, setVidDuration] = useState('8s');
  const [vidStyle, setVidStyle] = useState('Cinematic');
  const [vidIncludeVoice, setVidIncludeVoice] = useState(true);
  const [vidPlan, setVidPlan] = useState<MotionVideoPlan | null>(null);
  const [vidVoiceBase64, setVidVoiceBase64] = useState<string | undefined>(undefined);
  const [vidProgress, setVidProgress] = useState(0);
  const [vidProgressLabel, setVidProgressLabel] = useState('');
  const [vidUrl, setVidUrl] = useState<string | null>(null);
  const [vidSizeBytes, setVidSizeBytes] = useState(0);

  // Background Remover (Real Client-Side Canvas Keying)
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bgImgSrc, setBgImgSrc] = useState<string | null>(null);
  const [bgKeyColor, setBgKeyColor] = useState('#00b140');
  const [bgThreshold, setBgThreshold] = useState(68);
  const [bgReplaceColor, setBgReplaceColor] = useState('transparent');

  // Enhancer / Face Enhance sliders (Real Canvas Output)
  const [enhanceBright, setEnhanceBright] = useState(110);
  const [enhanceContrast, setEnhanceContrast] = useState(118);
  const [enhanceSharp, setEnhanceSharp] = useState(112);

  useEffect(() => {
    if (!bgImgSrc || !bgCanvasRef.current) return;
    const canvas = bgCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const maxW = 720;
      const scale = img.width > maxW ? maxW / img.width : 1;
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const rKey = parseInt(bgKeyColor.slice(1, 3), 16);
      const gKey = parseInt(bgKeyColor.slice(3, 5), 16);
      const bKey = parseInt(bgKeyColor.slice(5, 7), 16);

      const rRep = bgReplaceColor === 'transparent' ? 0 : parseInt(bgReplaceColor.slice(1, 3), 16);
      const gRep = bgReplaceColor === 'transparent' ? 0 : parseInt(bgReplaceColor.slice(3, 5), 16);
      const bRep = bgReplaceColor === 'transparent' ? 0 : parseInt(bgReplaceColor.slice(5, 7), 16);

      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - rKey;
        const dg = data[i + 1] - gKey;
        const db = data[i + 2] - bKey;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < bgThreshold * 2.2) {
          if (bgReplaceColor === 'transparent') {
            data[i + 3] = 0;
          } else {
            data[i] = rRep;
            data[i + 1] = gRep;
            data[i + 2] = bRep;
          }
        }
      }
      ctx.putImageData(imageData, 0, 0);
    };
    img.src = bgImgSrc;
  }, [bgImgSrc, bgKeyColor, bgThreshold, bgReplaceColor]);

  const logEntry = (toolName: string, prompt: string, summary: string) => {
    onLogAiHistory({
      id: `ai-${Date.now()}`,
      tool: toolName,
      prompt: prompt.slice(0, 400),
      summary: summary.slice(0, 600),
      createdAt: new Date().toISOString(),
    });
  };

  const runScriptGen = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: scriptTopic,
          format: scriptFormat,
          tone: scriptTone,
          durationSec: scriptDuration,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to generate script.');
      setScriptResult(data);
      logEntry('AI Script Generator', scriptTopic, data.title || 'Script generated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const runSmartEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/smart-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: smartPrompt,
          context: {
            aspectRatio: activeProject.aspectRatio,
            duration: activeProject.duration,
            clipCount: activeProject.clips.length,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Smart edit command failed.');
      const actions: SmartEditAction[] = Array.isArray(data.actions) ? data.actions : [];
      const applied = applySmartEditActions(activeProject, actions);
      onUpdateProject(applied.project);
      setSmartNotes(applied.appliedNotes.length ? applied.appliedNotes : [data.summary]);
      logEntry('AI Smart Editor', smartPrompt, applied.appliedNotes.join('; ') || data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Smart edit failed.');
    } finally {
      setBusy(false);
    }
  };

  const runTts = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTtsAudioUrl(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ttsText,
          voice: ttsVoice,
          language: ttsLang,
          style: ttsStyle,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Voice generation failed.');
      const url = `data:${data.mimeType || 'audio/wav'};base64,${data.base64}`;
      setTtsAudioUrl(url);
      logEntry('AI Text to Speech', ttsText, `Generated ${ttsVoice} (${ttsLang}) WAV audio`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const runCaptions = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/captions-from-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: captionInput, durationSec: captionDur }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Caption generation failed.');
      const cues: SubtitleCue[] = (data.cues || []).map((c: any, idx: number) => ({
        id: `ai-cue-${Date.now()}-${idx}`,
        startSec: Number(c.startSec) || idx * 3,
        endSec: Number(c.endSec) || idx * 3 + 2.8,
        text: String(c.text || ''),
      }));
      setGeneratedCues(cues);
      onUpdateProject({ ...activeProject, subtitles: cues });
      setStatusNote(`Added ${cues.length} synchronized subtitle cues to "${activeProject.title}".`);
      logEntry('AI Auto Captions', captionInput, `Generated ${cues.length} subtitle cues`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Caption generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTranscribeFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    setTranscriptResult('');
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i += 1) binary += String.fromCharCode(bytes[i]);
      const base64 = btoa(binary);

      const resp = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: base64, mimeType: file.type || 'audio/webm' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Transcription failed.');
      setTranscriptResult(data.transcript || '');
      logEntry('AI Speech to Text', file.name, (data.transcript || '').slice(0, 180));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setBusy(false);
    }
  };

  const runSummarizer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: summaryTitle,
          transcript: summaryInput,
          durationSec: activeProject.duration,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Summarization failed.');
      setSummaryResult(data);
      logEntry('AI Video Summarizer', summaryTitle, data.executiveSummary || 'Generated summary');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summarizer failed.');
    } finally {
      setBusy(false);
    }
  };

  const renderPlanToVideo = async (plan: MotionVideoPlan, voiceBase64?: string) => {
    setVidUrl(null);
    setVidProgress(5);
    setVidProgressLabel('Preparing browser canvas renderer…');
    const result = await recordMotionVideoWebm(plan, {
      fps: 30,
      voiceoverBase64: voiceBase64,
      onProgress: (pct, label) => {
        setVidProgress(pct);
        setVidProgressLabel(label);
      },
    });
    setVidUrl(result.url);
    setVidSizeBytes(result.blob.size);
    return result;
  };

  const runVideoGen = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusNote(null);
    setVidUrl(null);
    setVidPlan(null);
    setVidVoiceBase64(undefined);
    setVidProgress(8);
    setVidProgressLabel('Directing multi-scene storyboard with AI…');
    setBusy(true);
    try {
      const durationSec = parseInt(vidDuration, 10) || 8;
      const resp = await fetch('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: vidPrompt,
          aspectRatio: vidAspect,
          duration: vidDuration,
          style: vidStyle,
          includeVoiceover: vidIncludeVoice,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || `Video generation returned HTTP ${resp.status}.`);
      }

      const plan = normalizeMotionVideoPlan(data.plan, vidPrompt, durationSec, vidAspect);
      setVidPlan(plan);
      setVidVoiceBase64(data.voiceoverBase64);

      await renderPlanToVideo(plan, data.voiceoverBase64);
      setStatusNote(`Generated "${plan.title}" (${plan.scenes.length} animated scenes${data.voiceoverBase64 ? ' + AI voiceover' : ''}) free of cost.`);
      logEntry('AI Video Generator', vidPrompt, `Rendered ${plan.aspectRatio} ${plan.totalDurationSec}s WebM (${plan.scenes.length} scenes)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video generation failed.');
      setVidProgress(0);
      setVidProgressLabel('');
    } finally {
      setBusy(false);
    }
  };

  const handleRerenderVideo = async () => {
    if (!vidPlan) return;
    setError(null);
    setBusy(true);
    try {
      await renderPlanToVideo(vidPlan, vidVoiceBase64);
      setStatusNote(`Re-rendered "${vidPlan.title}" with your updated scene edits.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-render failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-10">
      <div className="mb-8 space-y-2 max-w-2xl">
        <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
          AI Tools Studio
        </h1>
        <p className="text-sm lg:text-base text-neutral-600 dark:text-neutral-400">
          Fourteen free post-production workflows powered by free-tier Gemini models and real browser Canvas/Audio processing — zero billing required.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Tool Selector */}
        <aside className="lg:col-span-3 space-y-1">
          {TOOL_LIST.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTool(item.id);
                  setError(null);
                  setStatusNote(null);
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg text-left transition-colors flex items-start gap-3 border ${
                  active
                    ? 'bg-red-600/10 border-red-600/40 text-red-700 dark:text-red-400'
                    : 'border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className={`text-xs font-semibold ${active ? 'text-neutral-950 dark:text-white' : ''}`}>
                    {item.label}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Tool Panel */}
        <section key={tool} className="lg:col-span-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101014] p-6 space-y-5 animate-view-enter">
          {error && (
            <div role="alert" className="p-3.5 rounded-lg border border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300 text-xs">
              {error}
            </div>
          )}
          {statusNote && (
            <div role="status" className="p-3.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-3">
              <span>{statusNote}</span>
              <button onClick={onOpenEditor} className="font-semibold underline shrink-0">Open in Editor</button>
            </div>
          )}

          {tool === 'script-gen' && (
            <form onSubmit={runScriptGen} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Script Generator</h2>
                <p className="text-xs text-neutral-500 mt-1">Generate timed scenes, B-roll cues, hooks, and voiceover narration.</p>
              </div>
              <textarea
                rows={3}
                required
                value={scriptTopic}
                onChange={(e) => setScriptTopic(e.target.value)}
                placeholder="Describe your video topic (e.g. A 60-second product launch video introducing noise-canceling studio headphones)..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={scriptFormat} onChange={(e) => setScriptFormat(e.target.value)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  <option>YouTube Video</option>
                  <option>YouTube Shorts</option>
                  <option>TikTok Script</option>
                  <option>Instagram Reels</option>
                  <option>Educational Video</option>
                  <option>Promotional Video</option>
                  <option>Documentary</option>
                  <option>Storytelling</option>
                </select>
                <input type="text" value={scriptTone} onChange={(e) => setScriptTone(e.target.value)} placeholder="Tone" className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs" />
                <input type="number" min={15} max={600} value={scriptDuration} onChange={(e) => setScriptDuration(Number(e.target.value) || 60)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs font-mono tabular-nums" />
              </div>
              <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold">
                {busy ? 'Generating Script…' : 'Generate Script'}
              </button>

              {scriptResult && (
                <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">{scriptResult.title}</h3>
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">Hook: {scriptResult.hook}</p>
                  </div>
                  <div className="space-y-2.5">
                    {(scriptResult.scenes || []).map((sc: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 text-xs space-y-1">
                        <div className="font-mono text-red-500">{sc.timecode}</div>
                        <div><strong className="text-neutral-900 dark:text-white">Visual:</strong> {sc.visual}</div>
                        <div><strong className="text-neutral-900 dark:text-white">VO:</strong> {sc.narration}</div>
                        {sc.onScreenText && <div className="text-neutral-500">On-screen: {sc.onScreenText}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}

          {tool === 'smart-edit' && (
            <form onSubmit={runSmartEdit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Smart Video Editor</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Active project: <span className="font-medium text-neutral-800 dark:text-neutral-200">{activeProject.title}</span> ({activeProject.aspectRatio}, {activeProject.duration}s)
                </p>
              </div>
              <input
                type="text"
                required
                value={smartPrompt}
                onChange={(e) => setSmartPrompt(e.target.value)}
                placeholder='Example: "Remove the first 3 seconds, make it vertical, and add a title Launch Day"'
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
              />
              <div className="flex flex-wrap gap-2 text-xs">
                {['Remove the first 2 seconds', 'Make the video vertical', 'Add background music', 'Improve voice quality', 'Add a title Director Cut'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSmartPrompt(preset)}
                    className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:border-red-600 text-neutral-700 dark:text-neutral-300"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold">
                  {busy ? 'Applying Edit…' : 'Execute Command'}
                </button>
                <button type="button" onClick={onOpenEditor} className="px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium">
                  View on Timeline
                </button>
              </div>
              {smartNotes.length > 0 && (
                <ul className="space-y-1.5 text-xs text-emerald-700 dark:text-emerald-300 pt-2">
                  {smartNotes.map((n, i) => <li key={i}>• {n}</li>)}
                </ul>
              )}
            </form>
          )}

          {tool === 'tts' && (
            <form onSubmit={runTts} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Text to Speech</h2>
                <p className="text-xs text-neutral-500 mt-1">Synthesize natural voiceover WAV audio with Gemini TTS and import directly into your timeline.</p>
              </div>
              <textarea
                rows={4}
                required
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
                placeholder="Enter the voiceover narration script..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={ttsVoice} onChange={(e) => setTtsVoice(e.target.value)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  <option value="Kore">Kore (Female · Clear)</option>
                  <option value="Zephyr">Zephyr (Female · Warm)</option>
                  <option value="Puck">Puck (Male · Upbeat)</option>
                  <option value="Charon">Charon (Male · Deep)</option>
                  <option value="Fenrir">Fenrir (Male · Bold)</option>
                </select>
                <select value={ttsLang} onChange={(e) => setTtsLang(e.target.value)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="es-ES">Spanish</option>
                  <option value="fr-FR">French</option>
                  <option value="de-DE">German</option>
                  <option value="ur-PK">Urdu</option>
                </select>
                <input type="text" value={ttsStyle} onChange={(e) => setTtsStyle(e.target.value)} placeholder="Speaking style" className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs" />
              </div>
              <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold">
                {busy ? 'Synthesizing WAV…' : 'Generate Voiceover'}
              </button>
              {ttsAudioUrl && (
                <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-3">
                  <audio src={ttsAudioUrl} controls className="w-full" />
                  <div className="flex flex-wrap gap-2">
                    <a href={ttsAudioUrl} download={`voiceover_${ttsVoice.toLowerCase()}.wav`} className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Download WAV
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onAddMediaAsset({
                          id: `tts-${Date.now()}`,
                          name: `AI Voice (${ttsVoice})`,
                          type: 'audio',
                          folder: 'Uploads',
                          mimeType: 'audio/wav',
                          format: 'WAV',
                          duration: Math.max(3, Math.round(ttsText.split(/\s+/).length / 2.4)),
                          sizeBytes: Math.round(ttsAudioUrl.length * 0.75),
                          url: ttsAudioUrl,
                          isSample: false,
                          createdAt: new Date().toISOString(),
                        });
                        setStatusNote('Added AI voiceover to Media Library.');
                      }}
                      className="px-4 py-2 rounded-lg border border-red-600 text-red-600 dark:text-red-400 text-xs font-semibold"
                    >
                      Save to Media Library
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {tool === 'auto-captions' && (
            <form onSubmit={runCaptions} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Auto Captions</h2>
                <p className="text-xs text-neutral-500 mt-1">Generate synchronized timestamped subtitles, push them onto the timeline, and export SRT/VTT.</p>
              </div>
              <textarea
                rows={4}
                required
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                placeholder="Paste your narration or dialogue to time across the video..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs text-neutral-500 flex items-center gap-2">
                  Target duration (sec)
                  <input type="number" min={5} max={600} value={captionDur} onChange={(e) => setCaptionDur(Number(e.target.value) || 20)} className="w-20 px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-mono tabular-nums" />
                </label>
                <button disabled={busy} className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold">
                  {busy ? 'Generating Cues…' : 'Generate Synchronized Captions'}
                </button>
              </div>
              {generatedCues.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => downloadBlob(new Blob([generateSrt(generatedCues)], { type: 'text/plain' }), 'captions.srt')} className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium">Download SRT</button>
                    <button type="button" onClick={() => downloadBlob(new Blob([generateVtt(generatedCues)], { type: 'text/vtt' }), 'captions.vtt')} className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium">Download VTT</button>
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {generatedCues.map((c) => (
                      <div key={c.id} className="p-2.5 rounded bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs flex gap-3">
                        <span className="font-mono tabular-nums text-red-500 shrink-0">{c.startSec.toFixed(1)}s–{c.endSec.toFixed(1)}s</span>
                        <span>{c.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}

          {tool === 'stt' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Speech to Text</h2>
                <p className="text-xs text-neutral-500 mt-1">Upload an audio file (MP3, WAV, M4A, WebM) for accurate server-side transcription via Gemini Transcribe.</p>
              </div>
              <label className="block p-8 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center cursor-pointer hover:border-red-600 transition-colors">
                <Upload className="w-6 h-6 mx-auto text-red-500 mb-2" />
                <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                  {busy ? 'Transcribing audio…' : 'Choose audio file to transcribe'}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => void handleTranscribeFile(e.target.files?.[0] || null)}
                />
              </label>
              {transcriptResult && (
                <div className="space-y-3">
                  <textarea readOnly rows={7} value={transcriptResult} className="w-full p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs" />
                  <button onClick={() => downloadBlob(new Blob([transcriptResult], { type: 'text/plain' }), 'transcript.txt')} className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-semibold">
                    Export TXT
                  </button>
                </div>
              )}
            </div>
          )}

          {tool === 'summarizer' && (
            <form onSubmit={runSummarizer} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Video Summarizer</h2>
                <p className="text-xs text-neutral-500 mt-1">Extract executive summaries, timestamped chapters, and high-retention short clip ideas.</p>
              </div>
              <input type="text" value={summaryTitle} onChange={(e) => setSummaryTitle(e.target.value)} placeholder="Video title" className="w-full px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
              <textarea rows={5} required value={summaryInput} onChange={(e) => setSummaryInput(e.target.value)} placeholder="Paste your video transcript or scene breakdown..." className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
              <button disabled={busy} className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold">
                {busy ? 'Analyzing…' : 'Analyze & Summarize'}
              </button>
              {summaryResult && (
                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">{summaryResult.executiveSummary}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-neutral-950 dark:text-white">Chapters</h3>
                      {(summaryResult.chapters || []).map((ch: any, i: number) => (
                        <div key={i} className="p-2.5 rounded bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                          <span className="font-mono text-red-500 mr-2">{ch.timecode}</span>
                          <strong>{ch.title}</strong>
                          <p className="text-neutral-500 mt-0.5">{ch.description}</p>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-neutral-950 dark:text-white">Suggested Short Clips</h3>
                      {(summaryResult.shortClipIdeas || []).map((s: any, i: number) => (
                        <div key={i} className="p-2.5 rounded bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                          <strong>{s.label}</strong> <span className="font-mono text-neutral-500">({s.startSec}s–{s.endSec}s)</span>
                          <p className="text-neutral-500 mt-0.5">{s.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </form>
          )}

          {tool === 'bg-remover' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">AI Background Remover (Chroma & Keying)</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Real client-side Canvas keying with transparent PNG export and solid background replacement. Connect REMOVE_BG_API_KEY on the server for automated neural portrait segmentation.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setBgImgSrc(URL.createObjectURL(f));
                  }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700">
                  <span>Key Color</span>
                  <input type="color" value={bgKeyColor} onChange={(e) => setBgKeyColor(e.target.value)} />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between"><span>Tolerance</span><span className="font-mono">{bgThreshold}</span></div>
                  <input type="range" min={10} max={130} value={bgThreshold} onChange={(e) => setBgThreshold(Number(e.target.value))} className="w-full studio-slider" />
                </label>
                <select value={bgReplaceColor} onChange={(e) => setBgReplaceColor(e.target.value)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
                  <option value="transparent">Transparent PNG</option>
                  <option value="#0a0a0c">Studio Black</option>
                  <option value="#dc2626">Crimson Red</option>
                  <option value="#ffffff">Pure White</option>
                </select>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[repeating-conic-gradient(#26262a_0%_25%,#1a1a1d_0%_50%)] bg-[length:20px_20px] min-h-[240px] flex items-center justify-center p-4 overflow-hidden">
                {bgImgSrc ? (
                  <canvas ref={bgCanvasRef} className="max-w-full max-h-[380px] rounded" />
                ) : (
                  <span className="text-xs text-neutral-400">Upload a PNG or JPG to preview live chroma-key cutout</span>
                )}
              </div>

              {bgImgSrc && (
                <button
                  onClick={() => {
                    bgCanvasRef.current?.toBlob((blob) => {
                      if (blob) downloadBlob(blob, 'background_removed.png');
                    }, 'image/png');
                  }}
                  className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Cutout PNG
                </button>
              )}
            </div>
          )}

          {tool === 'video-gen' && (
            <div className="space-y-5">
              <form onSubmit={runVideoGen} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-[240px]">
                    <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                      AI Video Generator
                    </h2>
                    <p className="text-xs text-neutral-500 mt-1">
                      Free of cost — AI directs a multi-scene animated storyboard with optional voiceover narration, then renders a real downloadable WebM video right in your browser. No paid API key required.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
                    Free Tier · Zero Billing
                  </span>
                </div>

                <textarea
                  rows={3}
                  required
                  value={vidPrompt}
                  onChange={(e) => setVidPrompt(e.target.value)}
                  placeholder="Describe your video (e.g. A sleek product launch intro for wireless studio headphones with neon energy and bold headlines)..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl text-xs">
                  <label className="space-y-1 text-neutral-600 dark:text-neutral-400">
                    <span>Aspect Ratio</span>
                    <select value={vidAspect} onChange={(e) => setVidAspect(e.target.value as '16:9' | '9:16')} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white">
                      <option value="16:9">16:9 Landscape</option>
                      <option value="9:16">9:16 Vertical</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-neutral-600 dark:text-neutral-400">
                    <span>Duration</span>
                    <select value={vidDuration} onChange={(e) => setVidDuration(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white">
                      <option value="5s">5 seconds</option>
                      <option value="8s">8 seconds</option>
                      <option value="12s">12 seconds</option>
                      <option value="15s">15 seconds</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-neutral-600 dark:text-neutral-400">
                    <span>Visual Style</span>
                    <select value={vidStyle} onChange={(e) => setVidStyle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white">
                      <option value="Cinematic">Cinematic</option>
                      <option value="Neon Cyber">Neon Cyber</option>
                      <option value="Minimalist">Minimalist</option>
                      <option value="Editorial">Editorial</option>
                      <option value="Nature">Nature</option>
                      <option value="Auto">Auto</option>
                    </select>
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidIncludeVoice}
                    onChange={(e) => setVidIncludeVoice(e.target.checked)}
                    className="accent-red-600"
                  />
                  <span>Include AI voiceover narration (free tier studio voice)</span>
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    disabled={busy}
                    className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold studio-btn-press"
                  >
                    {busy ? 'Generating Video…' : 'Generate Free Video'}
                  </button>
                  {vidPlan && !busy && (
                    <button
                      type="button"
                      onClick={() => void handleRerenderVideo()}
                      className="px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-500 text-xs font-semibold text-neutral-800 dark:text-neutral-200"
                    >
                      Re-render Edited Scenes
                    </button>
                  )}
                </div>

                {busy && vidProgressLabel && (
                  <div className="space-y-1.5 max-w-xl">
                    <div className="flex justify-between text-xs text-neutral-600 dark:text-neutral-400">
                      <span>{vidProgressLabel}</span>
                      <span className="font-mono tabular-nums">{vidProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-red-600 rounded-full transition-all duration-150 animate-progress-sheen"
                        style={{ width: `${Math.max(6, vidProgress)}%` }}
                      />
                    </div>
                  </div>
                )}
              </form>

              {vidUrl && vidPlan && (
                <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <video
                    src={vidUrl}
                    controls
                    className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-black shadow-md ${
                      vidPlan.aspectRatio === '9:16' ? 'w-full max-w-[300px]' : 'w-full max-w-2xl'
                    }`}
                  />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={vidUrl}
                      download={`${vidPlan.title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'ai_motion_video'}.webm`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-semibold hover:bg-red-600 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Download WebM
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onAddMediaAsset({
                          id: `ai-vid-${Date.now()}`,
                          name: `${vidPlan.title} (AI)`,
                          type: 'video',
                          folder: 'Uploads',
                          mimeType: 'video/webm',
                          format: 'WEBM',
                          duration: vidPlan.totalDurationSec,
                          sizeBytes: vidSizeBytes || 250_000,
                          url: vidUrl,
                          isSample: false,
                          createdAt: new Date().toISOString(),
                        });
                        setStatusNote(`Saved "${vidPlan.title}" to your Media Library.`);
                      }}
                      className="px-4 py-2 rounded-lg border border-red-600 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-600/10"
                    >
                      Save to Media Library
                    </button>
                  </div>
                </div>
              )}

              {vidPlan && (
                <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                      AI Storyboard Scenes ({vidPlan.scenes.length}) — edit &amp; re-render anytime
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {vidPlan.scenes.map((sc, idx) => (
                      <div
                        key={sc.id}
                        className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-red-600">
                            Scene {idx + 1} · {sc.durationSec.toFixed(1)}s
                          </span>
                          <select
                            value={sc.effect}
                            aria-label={`Scene ${idx + 1} effect`}
                            onChange={(e) => {
                              const effect = e.target.value as MotionEffectType;
                              setVidPlan((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      scenes: prev.scenes.map((s) => (s.id === sc.id ? { ...s, effect } : s)),
                                    }
                                  : prev
                              );
                            }}
                            className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[11px]"
                          >
                            <option value="aurora">Aurora</option>
                            <option value="particles">Particles</option>
                            <option value="bokeh">Bokeh</option>
                            <option value="rain">Rain</option>
                            <option value="starfield">Starfield</option>
                            <option value="grid">Grid</option>
                            <option value="waves">Waves</option>
                            <option value="sunburst">Sunburst</option>
                            <option value="minimal">Minimal</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          value={sc.headline}
                          aria-label={`Scene ${idx + 1} headline`}
                          onChange={(e) => {
                            const headline = e.target.value;
                            setVidPlan((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    scenes: prev.scenes.map((s) => (s.id === sc.id ? { ...s, headline } : s)),
                                  }
                                : prev
                            );
                          }}
                          className="w-full px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold text-neutral-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={sc.subtitle}
                          aria-label={`Scene ${idx + 1} subtitle`}
                          onChange={(e) => {
                            const subtitle = e.target.value;
                            setVidPlan((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    scenes: prev.scenes.map((s) => (s.id === sc.id ? { ...s, subtitle } : s)),
                                  }
                                : prev
                            );
                          }}
                          placeholder="Subtitle line"
                          className="w-full px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tool === 'object-remover' && (
            <FreeObjectRemover
              onAddMediaAsset={onAddMediaAsset}
              onStatus={(msg) => setStatusNote(msg)}
            />
          )}

          {tool === 'seo-pack' && (
            <SeoPackTool
              onStatus={(msg) => setStatusNote(msg)}
              onError={setError}
              onLog={logEntry}
            />
          )}

          {tool === 'translator' && (
            <SubtitleTranslatorTool
              activeProject={activeProject}
              onUpdateProject={onUpdateProject}
              onStatus={(msg) => setStatusNote(msg)}
              onError={setError}
              onLog={logEntry}
            />
          )}

          {(tool === 'voice-enhancer' || tool === 'face-enhance' || tool === 'upscaler') && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                  {TOOL_LIST.find((t) => t.id === tool)?.label}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  {tool === 'voice-enhancer'
                    ? 'One-click dialogue clarity preset that applies high-pass filtering, noise reduction, compression, and loudness normalization across active timeline audio clips.'
                    : 'Apply clarity, lighting balance, contrast, and sharpening directly to the selected clips in your active project.'}
                </p>
              </div>

              {tool === 'face-enhance' || tool === 'upscaler' ? (
                <div className="space-y-4 max-w-md text-xs">
                  <label className="block space-y-1">
                    <div className="flex justify-between"><span>Lighting / Brightness</span><span className="font-mono">{enhanceBright}%</span></div>
                    <input type="range" min={80} max={140} value={enhanceBright} onChange={(e) => setEnhanceBright(Number(e.target.value))} className="w-full studio-slider" />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between"><span>Contrast / Detail</span><span className="font-mono">{enhanceContrast}%</span></div>
                    <input type="range" min={90} max={160} value={enhanceContrast} onChange={(e) => setEnhanceContrast(Number(e.target.value))} className="w-full studio-slider" />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between"><span>Sharpness</span><span className="font-mono">{enhanceSharp}%</span></div>
                    <input type="range" min={100} max={160} value={enhanceSharp} onChange={(e) => setEnhanceSharp(Number(e.target.value))} className="w-full studio-slider" />
                  </label>
                  <button
                    onClick={() => {
                      onUpdateProject({
                        ...activeProject,
                        resolution: tool === 'upscaler' ? '2160p' : activeProject.resolution,
                        clips: activeProject.clips.map((c) =>
                          c.type === 'video' || c.type === 'image'
                            ? {
                                ...c,
                                color: {
                                  ...c.color,
                                  brightness: enhanceBright,
                                  contrast: enhanceContrast,
                                  sharpness: enhanceSharp - 100,
                                },
                              }
                            : c
                        ),
                      });
                      setStatusNote(
                        tool === 'upscaler'
                          ? 'Updated export preset to 2160p 4K and applied detail sharpening across clips.'
                          : 'Applied facial clarity and balanced lighting preset across clips.'
                      );
                    }}
                    className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold"
                  >
                    Apply to Active Project
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    onUpdateProject({
                      ...activeProject,
                      clips: activeProject.clips.map((c) => ({
                        ...c,
                        audio: { ...c.audio, noiseReduction: 75, echoRemoval: 50, voiceEnhance: true, compressor: true, normalize: true },
                      })),
                    });
                    setStatusNote('Applied voice clarity, noise reduction, compressor, and normalization across all clips.');
                  }}
                  className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold"
                >
                  Enhance Timeline Audio Now
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
