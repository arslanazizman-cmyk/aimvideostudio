import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { TEMPLATE_CATEGORIES, VIDEO_TEMPLATES } from '../../data/seedData';
import type { VideoTemplate } from '../../types/studio';
import { SafeImage } from '../common/SafeImage';

interface TemplatesPageProps {
  onUseTemplate: (template: VideoTemplate) => void;
  savedTemplateIds: string[];
  onToggleSaveTemplate: (id: string) => void;
}

export function TemplatesPage({
  onUseTemplate,
  savedTemplateIds,
  onToggleSaveTemplate,
}: TemplatesPageProps) {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<VideoTemplate | null>(null);
  const [customHeadline, setCustomHeadline] = useState('');
  const [customColor, setCustomColor] = useState('#dc2626');

  const filtered = useMemo(() => {
    return VIDEO_TEMPLATES.filter((t) => {
      const matchCat = category === 'All' || t.category === category;
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [category, search]);

  const openPreview = (tpl: VideoTemplate) => {
    setPreview(tpl);
    setCustomHeadline(tpl.headline);
    setCustomColor(tpl.accentColor);
  };

  const applyCustomized = () => {
    if (!preview) return;
    onUseTemplate({
      ...preview,
      headline: customHeadline.trim() || preview.headline,
      accentColor: customColor,
    });
    setPreview(null);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Video Templates
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400 text-sm lg:text-base">
            Pick a ready-made sequence across 14 categories, customize headlines and colors, then replace media directly inside the multitrack editor.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            aria-label="Search templates"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#121216] text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Template categories">
        {TEMPLATE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            role="tab"
            aria-selected={category === cat}
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              category === cat
                ? 'bg-red-600 text-white'
                : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl space-y-2">
          <p className="text-neutral-900 dark:text-white font-semibold">No matching templates</p>
          <p className="text-sm text-neutral-500">Clear your search filter to see all 14 categories.</p>
          <button
            onClick={() => {
              setCategory('All');
              setSearch('');
            }}
            className="mt-2 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((tpl, idx) => {
            const saved = savedTemplateIds.includes(tpl.id);
            return (
              <div
                key={tpl.id}
                style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 hover:border-red-600/40 bg-white dark:bg-[#111114] overflow-hidden flex flex-col animate-hero-rise studio-card-hover"
              >
                <button
                  onClick={() => openPreview(tpl)}
                  className="relative aspect-video overflow-hidden bg-neutral-900 text-left group"
                  aria-label={`Preview ${tpl.title}`}
                >
                  <SafeImage
                    src={tpl.thumbnailUrl}
                    alt={tpl.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallbackTitle={tpl.title}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white">
                    <span className="font-mono tabular-nums">{tpl.aspectRatio} · {tpl.duration}s</span>
                    {tpl.isPro && <span className="font-semibold text-red-400">Pro</span>}
                  </div>
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">{tpl.category}</div>
                    <h2 className="font-display font-semibold text-neutral-950 dark:text-white text-base">
                      {tpl.title}
                    </h2>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">{tpl.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onUseTemplate(tpl)}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors"
                    >
                      Open in Editor
                    </button>
                    <button
                      onClick={() => openPreview(tpl)}
                      className="px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-red-600/60"
                      aria-label={`Customize ${tpl.title}`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onToggleSaveTemplate(tpl.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        saved
                          ? 'border-red-600 text-red-600 dark:text-red-400 bg-red-600/10'
                          : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customize Preview Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl border border-neutral-800 bg-[#121216] text-white overflow-hidden animate-modal-panel">
            <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
              <h2 id="tpl-modal-title" className="font-display font-semibold text-lg">
                Customize: {preview.title}
              </h2>
              <button
                onClick={() => setPreview(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
                aria-label="Close template preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              <div className="relative aspect-video rounded-lg overflow-hidden bg-black">
                <SafeImage
                  src={preview.thumbnailUrl}
                  alt={preview.title}
                  className="w-full h-full object-cover opacity-80"
                  fallbackTitle={preview.title}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-black/30">
                  <span
                    className="font-display text-3xl md:text-4xl font-bold tracking-tight drop-shadow-lg"
                    style={{ color: '#ffffff', textShadow: `0 2px 18px ${customColor}` }}
                  >
                    {customHeadline || preview.headline}
                  </span>
                  <span className="mt-2 text-sm text-neutral-200">{preview.subtitle}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 text-xs text-neutral-300">
                  <span>Opening Headline</span>
                  <input
                    type="text"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-neutral-300">
                  <span>Accent Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="h-9 w-12 rounded border border-neutral-700 bg-neutral-900 cursor-pointer"
                    />
                    <span className="font-mono text-xs text-neutral-400">{customColor}</span>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-neutral-800">
                <button
                  onClick={() => setPreview(null)}
                  className="px-4 py-2 rounded-lg border border-neutral-700 text-sm font-medium text-neutral-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={applyCustomized}
                  className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold text-white"
                >
                  Launch Customized Sequence
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
