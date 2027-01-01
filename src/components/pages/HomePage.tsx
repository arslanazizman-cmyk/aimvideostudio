import { useEffect, useRef } from 'react';
import { ArrowRight, AudioWaveform, Captions, Layers, Play, Scissors, Sliders, Wand2 } from 'lucide-react';
import type { AppPage, VideoTemplate } from '../../types/studio';
import { STUDIO_IMAGES, VIDEO_TEMPLATES } from '../../data/seedData';
import { SafeImage } from '../common/SafeImage';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onSelectTemplate: (template: VideoTemplate) => void;
}

export function HomePage({ onNavigate, onSelectTemplate }: HomePageProps) {
  const featuredTemplates = VIDEO_TEMPLATES.slice(0, 4);
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll('.reveal-on-scroll'));
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    targets.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={pageRef} className="bg-white dark:bg-[#0A0A0C] text-neutral-900 dark:text-neutral-100">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-neutral-200 dark:border-neutral-800/80">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 pt-16 pb-20 lg:pt-20 lg:pb-24">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <h1
              className="font-display font-bold tracking-tight text-neutral-950 dark:text-white leading-[1.06] animate-hero-rise"
              style={{ fontSize: 'clamp(2.35rem, 4.6vw, 4.1rem)', textWrap: 'balance' }}
            >
              Create Professional Videos with the Power of AI
            </h1>
            <p className="text-base lg:text-lg text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl mx-auto animate-hero-rise delay-75">
              Edit videos, enhance audio, create stunning effects, remove backgrounds, generate subtitles and produce professional content with our all-in-one AI video editing studio.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 animate-hero-rise delay-150">
              <button
                onClick={() => onNavigate('editor')}
                className="px-6 py-3 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-semibold text-sm flex items-center gap-2 shadow-sm hover:shadow-lg hover:shadow-red-600/25 whitespace-nowrap shrink-0 studio-btn-press"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Editing
              </button>
              <button
                onClick={() => onNavigate('ai-tools')}
                className="px-6 py-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:border-red-600/60 text-neutral-900 dark:text-neutral-100 font-semibold text-sm whitespace-nowrap shrink-0 studio-btn-press"
              >
                Explore AI Tools
              </button>
              <button
                onClick={() => onNavigate('templates')}
                className="px-6 py-3 rounded-lg text-neutral-700 dark:text-neutral-300 hover:text-red-600 dark:hover:text-red-400 font-semibold text-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 group"
              >
                View Templates
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          {/* Realistic Interactive Editor Preview Showcase */}
          <div className="relative mt-14 lg:mt-16 max-w-6xl mx-auto animate-hero-rise delay-220">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-6 -top-6 bottom-6 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(220,38,38,0.22),transparent_68%)] blur-2xl animate-glow-breathe"
            />
            <div className="relative rounded-xl border border-neutral-300 dark:border-neutral-800 bg-[#101013] shadow-2xl overflow-hidden">
            {/* Mock Editor Toolbar */}
            <div className="h-11 px-4 border-b border-neutral-800 bg-[#141418] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-neutral-400 min-w-0">
                <span className="font-display font-semibold text-neutral-100 truncate">Coastal Horizon Cut</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono tabular-nums whitespace-nowrap">1920 × 1080</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-mono tabular-nums whitespace-nowrap">30 FPS</span>
              </div>
              <button
                onClick={() => onNavigate('editor')}
                className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Open Live Workspace
              </button>
            </div>

            {/* 3-pane Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="hidden lg:flex lg:col-span-3 flex-col border-r border-neutral-800 bg-[#111114] p-3 gap-2.5">
                <div className="text-xs font-medium text-neutral-400 px-1">Media Bin</div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { src: STUDIO_IMAGES.coastalDrone, label: 'Coast 01' },
                    { src: STUDIO_IMAGES.tokyoNight, label: 'Tokyo 02' },
                    { src: STUDIO_IMAGES.productHeadphones, label: 'Studio 03' },
                    { src: STUDIO_IMAGES.podcastMic, label: 'Booth 04' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <SafeImage
                        src={item.src}
                        alt={item.label}
                        className="w-full aspect-video object-cover rounded border border-neutral-800"
                        fallbackTitle={item.label}
                      />
                      <div className="text-[11px] text-neutral-400 truncate">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 p-4 flex flex-col justify-center bg-[#09090B]">
                <div className="relative rounded-lg overflow-hidden border border-neutral-800 aspect-video">
                  <SafeImage
                    src={STUDIO_IMAGES.heroStudio}
                    alt="AIM VIDEO STUDIO color grading and editing desk"
                    className="w-full h-full object-cover"
                    fallbackTitle="Studio Reference Monitor"
                    priority
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end justify-between px-4 pb-3">
                    <span className="font-mono text-xs tabular-nums text-white">00:00:04:12 / 00:00:16:00</span>
                    <span className="text-xs font-medium text-neutral-200">Cinematic LUT</span>
                  </div>
                </div>
              </div>

              <div className="hidden lg:flex lg:col-span-3 flex-col border-l border-neutral-800 bg-[#111114] p-4 space-y-4">
                <div className="text-xs font-medium text-neutral-400">Color & Grading</div>
                {[
                  { label: 'Brightness', val: '104%', pct: 54 },
                  { label: 'Contrast', val: '112%', pct: 62 },
                  { label: 'Saturation', val: '108%', pct: 58 },
                  { label: 'Vignette', val: '24%', pct: 24 },
                ].map((ctrl) => (
                  <div key={ctrl.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs text-neutral-300">
                      <span>{ctrl.label}</span>
                      <span className="font-mono tabular-nums text-neutral-400">{ctrl.val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-red-600 to-red-500 rounded-full" style={{ width: `${ctrl.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Multitrack visual timeline */}
            <div className="border-t border-neutral-800 bg-[#0E0E11] px-4 py-3 space-y-2 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-[108px] right-4 overflow-hidden z-10"
              >
                <div className="h-full w-full animate-playhead-scan">
                  <div className="w-[2px] h-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-neutral-500">
                <span className="w-20 shrink-0 font-sans text-neutral-400">Title</span>
                <div className="flex-1 h-5 bg-neutral-900/90 rounded relative overflow-hidden">
                  <div className="absolute left-[6%] w-[26%] h-full bg-amber-600/80 rounded flex items-center px-2 text-white font-sans truncate">
                    BUILT FOR CINEMA
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-neutral-500">
                <span className="w-20 shrink-0 font-sans text-neutral-400">Video V1</span>
                <div className="flex-1 h-7 bg-neutral-900/90 rounded relative flex gap-0.5 overflow-hidden">
                  <div className="w-[38%] h-full bg-red-700/85 rounded-l flex items-center px-2 text-white font-sans truncate">
                    Coastal Highway Dusk
                  </div>
                  <div className="w-[32%] h-full bg-neutral-700 flex items-center px-2 text-neutral-100 font-sans truncate">
                    Tokyo Rain Alley
                  </div>
                  <div className="w-[30%] h-full bg-red-800/80 rounded-r flex items-center px-2 text-white font-sans truncate">
                    Headphones Reveal
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-neutral-500">
                <span className="w-20 shrink-0 font-sans text-neutral-400">Music</span>
                <div className="flex-1 h-6 bg-neutral-900/90 rounded relative overflow-hidden">
                  <div className="w-full h-full bg-emerald-800/60 border border-emerald-700/40 rounded flex items-center px-2 text-emerald-100 font-sans">
                    Horizon Pulse Score · 92 BPM
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento */}
      <section className="max-w-[1440px] mx-auto px-5 lg:px-8 py-20 lg:py-24 reveal-on-scroll">
        <div className="max-w-2xl mb-12 space-y-3">
          <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
            One workspace from rough cut to final master
          </h2>
          <p className="text-neutral-600 dark:text-neutral-400">
            Built directly on browser Canvas, Web Audio, and MediaRecorder engines paired with live server-side AI models.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 p-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114] hover:border-red-600/40 flex flex-col justify-between gap-6 studio-card-hover">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-500">
                <Scissors className="w-5 h-5" />
                <span className="text-sm font-semibold">01. Multitrack Timeline Editing</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
                Split, trim, merge, snap, and undo across nine dedicated tracks
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-xl leading-relaxed">
                Work across main video, overlay picture-in-picture, images, voiceover, music, SFX, text, subtitles, and effects tracks with keyboard shortcuts, track locking, muting, and instant history recovery.
              </p>
            </div>
            <div>
              <button
                onClick={() => onNavigate('editor')}
                className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1.5"
              >
                Launch Video Editor <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114] hover:border-red-600/40 flex flex-col justify-between gap-6 studio-card-hover">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-500">
                <Sliders className="w-5 h-5" />
                <span className="text-sm font-semibold">02. Color & Transitions</span>
              </div>
              <h3 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                Real-time grading and film effects
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Adjust exposure, contrast, temperature, tint, vignette, film grain, chroma key, masking, speed ramps, and twelve transition presets with live canvas rendering.
              </p>
            </div>
            <button
              onClick={() => onNavigate('editor')}
              className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1.5 self-start"
            >
              Try grading tools <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114] hover:border-red-600/40 flex flex-col justify-between gap-6 studio-card-hover">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-500">
                <AudioWaveform className="w-5 h-5" />
                <span className="text-sm font-semibold">03. Audio Editing Studio</span>
              </div>
              <h3 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
                Voiceover recording & licensed sound library
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Inspect waveforms, record microphone narration, apply EQ, bass boost, compression, normalization, and ducking, or add procedural royalty-free music and SFX.
              </p>
            </div>
            <button
              onClick={() => onNavigate('audio')}
              className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1.5 self-start"
            >
              Open Audio Studio <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-2 p-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114] hover:border-red-600/40 flex flex-col justify-between gap-6 studio-card-hover">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-500">
                <Wand2 className="w-5 h-5" />
                <span className="text-sm font-semibold">04. AI Post-Production Suite</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
                Smart editing commands, voice synthesis, transcription & summaries
              </h3>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-xl leading-relaxed">
                Issue plain-English commands to trim intros, crop vertical reels, or insert titles. Generate natural speech WAV files, transcribe uploaded audio, export SRT/VTT captions, remove backgrounds, and write shootable scripts.
              </p>
            </div>
            <div className="flex flex-wrap gap-5 text-sm">
              <button onClick={() => onNavigate('ai-subtitles')} className="font-semibold text-neutral-900 dark:text-neutral-200 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5">
                <Captions className="w-4 h-4" /> Auto Captions
              </button>
              <button onClick={() => onNavigate('ai-background')} className="font-semibold text-neutral-900 dark:text-neutral-200 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5">
                <Layers className="w-4 h-4" /> Background Remover
              </button>
              <button onClick={() => onNavigate('ai-tools')} className="font-semibold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1.5">
                Explore all 14 free tools <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Template Preview Strip */}
      <section className="border-t border-neutral-200 dark:border-neutral-800/80 bg-neutral-50/70 dark:bg-[#0D0D10] reveal-on-scroll">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
                Start fast with customizable templates
              </h2>
              <p className="text-neutral-600 dark:text-neutral-400 text-sm">
                Pre-built sequences across YouTube, Shorts, Reels, TikTok, podcasts, product launches, and documentaries.
              </p>
            </div>
            <button
              onClick={() => onNavigate('templates')}
              className="text-sm font-semibold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap shrink-0"
            >
              Browse all 14 categories →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="group rounded-xl border border-neutral-200 dark:border-neutral-800 hover:border-red-600/40 bg-white dark:bg-[#121216] overflow-hidden flex flex-col studio-card-hover"
              >
                <div className="relative aspect-video overflow-hidden bg-neutral-900">
                  <SafeImage
                    src={tpl.thumbnailUrl}
                    alt={tpl.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallbackTitle={tpl.title}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute bottom-2.5 left-3 font-mono text-[11px] text-white tabular-nums">
                    {tpl.aspectRatio} · {tpl.duration}s
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">{tpl.category}</div>
                    <h3 className="font-display font-semibold text-neutral-950 dark:text-white text-base">
                      {tpl.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => onSelectTemplate(tpl)}
                    className="w-full py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 hover:bg-red-600 dark:hover:bg-red-600 text-white text-xs font-semibold transition-colors"
                  >
                    Use Template
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-neutral-200 dark:border-neutral-800 reveal-on-scroll">
        <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-20 text-center space-y-5">
          <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white max-w-2xl mx-auto" style={{ textWrap: 'balance' }}>
            Bring your next edit directly into the browser
          </h2>
          <p className="text-neutral-600 dark:text-neutral-400 max-w-xl mx-auto text-sm lg:text-base">
            Upload your own footage, audio, or images and export clean WebM, WAV, SRT, or VTT files with no software install.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => onNavigate('editor')}
              className="px-7 py-3 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-sm font-semibold shadow-sm hover:shadow-lg hover:shadow-red-600/25 studio-btn-press"
            >
              Start Editing Free
            </button>
            <button
              onClick={() => onNavigate('signup')}
              className="px-7 py-3 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-600/60 text-neutral-900 dark:text-white text-sm font-semibold studio-btn-press"
            >
              Create Account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
