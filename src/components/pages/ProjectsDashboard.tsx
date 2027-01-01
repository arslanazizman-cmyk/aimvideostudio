import { useState } from 'react';
import { Copy, FolderOpen, Plus, Trash2 } from 'lucide-react';
import type { AiHistoryItem, AppPage, ExportHistoryItem, MediaAsset, StudioProject } from '../../types/studio';
import { formatBytes } from '../../lib/timelineEngine';
import { VIDEO_TEMPLATES } from '../../data/seedData';
import { SafeImage } from '../common/SafeImage';
import type { User } from 'firebase/auth';

interface ProjectsDashboardProps {
  mode: 'projects' | 'dashboard';
  user: User | null;
  projects: StudioProject[];
  mediaAssets: MediaAsset[];
  exportHistory: ExportHistoryItem[];
  aiHistory: AiHistoryItem[];
  savedTemplateIds: string[];
  onOpenProject: (project: StudioProject) => void;
  onCreateProject: () => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRenameProject: (projectId: string, title: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function ProjectsDashboard({
  mode,
  user,
  projects,
  mediaAssets,
  exportHistory,
  aiHistory,
  savedTemplateIds,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
  onNavigate,
}: ProjectsDashboardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [tab, setTab] = useState<'projects' | 'exports' | 'ai' | 'templates'>('projects');

  const savedTemplates = VIDEO_TEMPLATES.filter((t) => savedTemplateIds.includes(t.id));

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 dark:text-white">
            {mode === 'dashboard' ? 'Studio Dashboard' : 'My Projects'}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {user
              ? `Signed in as ${user.email}. Project metadata syncs to your cloud account.`
              : 'Working locally in browser storage. Sign in with Google to sync project metadata across sessions.'}
          </p>
        </div>

        <button
          onClick={onCreateProject}
          className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" /> New Project
        </button>
      </div>

      {/* Overview Row */}
      {mode === 'dashboard' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Projects', value: String(projects.length) },
            { label: 'Media Assets', value: String(mediaAssets.length) },
            { label: 'Exported Files', value: String(exportHistory.length) },
            { label: 'Current Plan', value: 'Free' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114]"
            >
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{stat.label}</div>
              <div className="font-display text-2xl font-bold text-neutral-950 dark:text-white mt-1 tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      {mode === 'dashboard' && (
        <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2 overflow-x-auto">
          {[
            { id: 'projects', label: `Projects (${projects.length})` },
            { id: 'exports', label: `Export History (${exportHistory.length})` },
            { id: 'ai', label: `AI History (${aiHistory.length})` },
            { id: 'templates', label: `Saved Templates (${savedTemplates.length})` },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-red-600 text-white'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {(mode === 'projects' || tab === 'projects') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] overflow-hidden flex flex-col"
            >
              <button
                onClick={() => onOpenProject(proj)}
                className="relative aspect-video bg-neutral-900 overflow-hidden group text-left"
              >
                <SafeImage
                  src={proj.thumbnailUrl}
                  alt={proj.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  fallbackTitle={proj.title}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-2.5 left-3 font-mono text-[11px] text-white tabular-nums">
                  {proj.aspectRatio} · {proj.resolution} · {Math.round(proj.duration)}s
                </div>
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1">
                  {editingId === proj.id ? (
                    <input
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={() => {
                        if (editTitle.trim()) onRenameProject(proj.id, editTitle.trim());
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (editTitle.trim()) onRenameProject(proj.id, editTitle.trim());
                          setEditingId(null);
                        }
                      }}
                      className="w-full px-2 py-1 rounded bg-neutral-100 dark:bg-neutral-900 border border-red-500 text-sm font-semibold"
                    />
                  ) : (
                    <button
                      onDoubleClick={() => {
                        setEditingId(proj.id);
                        setEditTitle(proj.title);
                      }}
                      className="font-display font-semibold text-base text-neutral-950 dark:text-white text-left truncate block w-full"
                      title="Double-click to rename"
                    >
                      {proj.title}
                    </button>
                  )}
                  <div className="text-xs text-neutral-500">
                    {proj.clips.length} clips · {proj.status} {proj.isSample ? '· Sample' : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenProject(proj)}
                    className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Open
                  </button>
                  <button
                    onClick={() => onDuplicateProject(proj.id)}
                    className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-600 text-neutral-700 dark:text-neutral-300"
                    aria-label={`Duplicate ${proj.title}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteProject(proj.id)}
                    className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-600 text-neutral-500 hover:text-red-500"
                    aria-label={`Delete ${proj.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'dashboard' && tab === 'exports' && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          {exportHistory.length === 0 ? (
            <div className="p-12 text-center text-sm text-neutral-500">
              No exports recorded yet. Export a sequence from the Video Editor to see history here.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 dark:bg-[#121216] border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
                <tr>
                  <th className="py-3 px-4">Filename</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4">Resolution</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-4 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono tabular-nums text-xs">
                {exportHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4 font-sans text-neutral-900 dark:text-white">{item.filename}</td>
                    <td className="py-3 px-4 uppercase">{item.format}</td>
                    <td className="py-3 px-4">{item.resolution}</td>
                    <td className="py-3 px-4 text-right">{formatBytes(item.sizeBytes)}</td>
                    <td className="py-3 px-4 text-right text-neutral-500">{new Date(item.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {mode === 'dashboard' && tab === 'ai' && (
        <div className="space-y-3">
          {aiHistory.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl text-sm text-neutral-500 space-y-2">
              <p>No AI generation history yet.</p>
              <button onClick={() => onNavigate('ai-tools')} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold">
                Explore AI Tools
              </button>
            </div>
          ) : (
            aiHistory.map((entry) => (
              <div key={entry.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] text-xs space-y-1">
                <div className="flex justify-between">
                  <strong className="text-neutral-950 dark:text-white">{entry.tool}</strong>
                  <span className="font-mono text-neutral-500">{new Date(entry.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-neutral-600 dark:text-neutral-400">Prompt: {entry.prompt}</p>
                <p className="text-neutral-500">{entry.summary}</p>
              </div>
            ))
          )}
        </div>
      )}

      {mode === 'dashboard' && tab === 'templates' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {savedTemplates.length === 0 ? (
            <div className="col-span-full p-12 text-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-xl text-sm text-neutral-500 space-y-2">
              <p>No saved templates yet.</p>
              <button onClick={() => onNavigate('templates')} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold">
                Browse Templates
              </button>
            </div>
          ) : (
            savedTemplates.map((tpl) => (
              <div key={tpl.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] overflow-hidden">
                <SafeImage src={tpl.thumbnailUrl} alt={tpl.title} className="w-full aspect-video object-cover" fallbackTitle={tpl.title} />
                <div className="p-3">
                  <div className="font-semibold text-sm text-neutral-900 dark:text-white">{tpl.title}</div>
                  <div className="text-xs text-neutral-500">{tpl.category} · {tpl.aspectRatio}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
