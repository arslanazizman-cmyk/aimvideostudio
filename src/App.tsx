import { Component, ErrorInfo, ReactNode, Suspense, lazy, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AiHistoryItem,
  AppPage,
  ExportHistoryItem,
  MediaAsset,
  StudioProject,
  VideoTemplate,
} from './types/studio';
import {
  SAMPLE_MEDIA,
  SAMPLE_PROJECTS,
  STUDIO_IMAGES,
  instantiateTemplateProject,
} from './data/seedData';
import { createDefaultTracks } from './lib/timelineEngine';
import { StudioHeader } from './components/common/StudioHeader';
import { StudioFooter } from './components/common/StudioFooter';
import { HomePage } from './components/pages/HomePage';

const VideoEditor = lazy(() =>
  import('./components/editor/VideoEditor').then((m) => ({ default: m.VideoEditor }))
);
const AudioStudio = lazy(() =>
  import('./components/audio/AudioStudio').then((m) => ({ default: m.AudioStudio }))
);
const AiToolsHub = lazy(() =>
  import('./components/ai/AiToolsHub').then((m) => ({ default: m.AiToolsHub }))
);
const TemplatesPage = lazy(() =>
  import('./components/pages/TemplatesPage').then((m) => ({ default: m.TemplatesPage }))
);
const PricingPage = lazy(() =>
  import('./components/pages/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const ProjectsDashboard = lazy(() =>
  import('./components/pages/ProjectsDashboard').then((m) => ({ default: m.ProjectsDashboard }))
);
const AuthPages = lazy(() =>
  import('./components/pages/AuthPages').then((m) => ({ default: m.AuthPages }))
);
const AdminDashboard = lazy(() =>
  import('./components/pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const InfoPages = lazy(() =>
  import('./components/pages/InfoPages').then((m) => ({ default: m.InfoPages }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center py-24 px-5">
      <div className="flex items-center gap-3 text-sm text-neutral-500">
        <span className="w-4 h-4 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
        <span>Loading workspace…</span>
      </div>
    </div>
  );
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AIM VIDEO STUDIO boundary caught error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#0A0A0C] text-white flex items-center justify-center p-6">
          <div className="max-w-md text-center space-y-4">
            <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
            <p className="text-sm text-neutral-400">
              {this.state.error.message || 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const STORAGE_PROJECTS = 'vs_ai_projects_v1';
const STORAGE_EXPORTS = 'vs_ai_exports_v1';
const STORAGE_AI = 'vs_ai_history_v1';
const STORAGE_SAVED_TPL = 'vs_ai_saved_tpl_v1';
const STORAGE_THEME = 'vs_ai_theme_v2';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [page, setPage] = useState<AppPage>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'editor';
    const view = params.get('page') as AppPage | null;
    return view || 'home';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_THEME);
    return saved ? saved === 'dark' : false;
  });

  const [user, setUser] = useState<User | null>(null);
  const [stripeConfigured, setStripeConfigured] = useState(false);

  const [projects, setProjects] = useState<StudioProject[]>(() =>
    loadJson<StudioProject[]>(STORAGE_PROJECTS, SAMPLE_PROJECTS)
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0]?.id || SAMPLE_PROJECTS[0].id);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(SAMPLE_MEDIA);
  const [exportHistory, setExportHistory] = useState<ExportHistoryItem[]>(() =>
    loadJson<ExportHistoryItem[]>(STORAGE_EXPORTS, [])
  );
  const [aiHistory, setAiHistory] = useState<AiHistoryItem[]>(() =>
    loadJson<AiHistoryItem[]>(STORAGE_AI, [])
  );
  const [savedTemplateIds, setSavedTemplateIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_SAVED_TPL, [])
  );

  // Sync theme class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(STORAGE_THEME, isDark ? 'dark' : 'light');
  }, [isDark]);

  // Defer Firebase SDK loading & server health check until after initial paint
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    const timer = window.setTimeout(() => {
      import('./lib/firebase')
        .then((fb) => {
          if (!active) return;
          void fb.testConnection();
          unsub = fb.subscribeToAuth((u) => {
            if (active) setUser(u);
          });
        })
        .catch(() => {});

      const isStaticGhPages = window.location.hostname.endsWith('.github.io');
      if (!isStaticGhPages) {
        fetch('/api/health')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (active && d?.integrations?.stripeConfigured) setStripeConfigured(true);
          })
          .catch(() => {});
      }
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (unsub) unsub();
    };
  }, []);

  // Autosave to localStorage
  useEffect(() => {
    try {
      const compact = projects.map((p) => ({
        ...p,
        clips: p.clips.map((c) => ({
          ...c,
          url: c.url?.startsWith('blob:') ? '' : c.url,
          thumbnailUrl: c.thumbnailUrl?.startsWith('blob:') ? '' : c.thumbnailUrl,
        })),
      }));
      localStorage.setItem(STORAGE_PROJECTS, JSON.stringify(compact));
    } catch {
      // ignore storage quota
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXPORTS, JSON.stringify(exportHistory.slice(0, 50)));
    } catch {
      // ignore
    }
  }, [exportHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AI, JSON.stringify(aiHistory.slice(0, 50)));
    } catch {
      // ignore
    }
  }, [aiHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_TPL, JSON.stringify(savedTemplateIds));
    } catch {
      // ignore
    }
  }, [savedTemplateIds]);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0] || SAMPLE_PROJECTS[0];

  const navigate = (nextPage: AppPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleProjectChange = (updated: StudioProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleSaveProject = (project: StudioProject) => {
    handleProjectChange(project);
    if (user?.emailVerified) {
      void import('./lib/firebase').then((fb) => fb.syncProjectMetadataToCloud(project)).catch(() => {});
    }
  };

  const handleCreateProject = () => {
    const now = new Date().toISOString();
    const created: StudioProject = {
      id: `proj-${Date.now()}`,
      ownerId: user?.uid || 'local-guest',
      title: `Untitled Sequence ${projects.length + 1}`,
      aspectRatio: '16:9',
      resolution: '1080p',
      fps: 30,
      duration: 15,
      thumbnailUrl: STUDIO_IMAGES.heroStudio,
      status: 'draft',
      tracks: createDefaultTracks(),
      clips: [],
      subtitles: [],
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    if (user?.emailVerified) {
      void import('./lib/firebase').then((fb) => fb.syncProjectMetadataToCloud(created)).catch(() => {});
    }
    navigate('editor');
  };

  const handleUseTemplate = (template: VideoTemplate) => {
    const project = instantiateTemplateProject(template);
    project.ownerId = user?.uid || 'local-guest';
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(project.id);
    if (user?.emailVerified) {
      void import('./lib/firebase').then((fb) => fb.syncProjectMetadataToCloud(project)).catch(() => {});
    }
    navigate('editor');
  };

  const handleExportComplete = (record: ExportHistoryItem) => {
    setExportHistory((prev) => [record, ...prev]);
    if (user?.emailVerified) {
      void import('./lib/firebase').then((fb) => fb.logExportToCloud(record)).catch(() => {});
    }
  };

  const handleLogAi = (item: AiHistoryItem) => {
    setAiHistory((prev) => [item, ...prev]);
    if (user?.emailVerified) {
      void import('./lib/firebase').then((fb) => fb.logAiHistoryToCloud(item)).catch(() => {});
    }
  };

  const isEditorPage = page === 'editor';
  const isAiPage = ['ai-tools', 'ai-video', 'ai-voice', 'ai-subtitles', 'ai-background', 'ai-enhancer'].includes(page);

  return (
    <AppErrorBoundary>
      <div className="min-h-screen flex flex-col bg-white dark:bg-[#0A0A0C] text-neutral-900 dark:text-neutral-100">
        <StudioHeader
          activePage={page}
          onNavigate={navigate}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          user={user}
        />

        <div key={page} className="flex-1 flex flex-col animate-view-enter">
          {page === 'home' && <HomePage onNavigate={navigate} onSelectTemplate={handleUseTemplate} />}

          <Suspense fallback={<RouteLoadingFallback />}>
          {page === 'editor' && (
            <VideoEditor
              project={activeProject}
              mediaAssets={mediaAssets}
              onProjectChange={handleProjectChange}
              onSaveProject={handleSaveProject}
              onAddMediaAssets={(assets) => setMediaAssets((prev) => [...assets, ...prev])}
              onRemoveMediaAsset={(id) => setMediaAssets((prev) => prev.filter((a) => a.id !== id))}
              onRenameMediaAsset={(id, name) =>
                setMediaAssets((prev) => prev.map((a) => (a.id === id ? { ...a, name } : a)))
              }
              onExportComplete={handleExportComplete}
              onBackHome={() => navigate('home')}
            />
          )}

          {page === 'audio' && (
            <AudioStudio
              onAddToTimeline={(asset) => {
                setMediaAssets((prev) => [asset, ...prev]);
                navigate('editor');
              }}
            />
          )}

          {isAiPage && (
            <AiToolsHub
              initialPage={page}
              activeProject={activeProject}
              onUpdateProject={handleProjectChange}
              onAddMediaAsset={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              onLogAiHistory={handleLogAi}
              onOpenEditor={() => navigate('editor')}
            />
          )}

          {page === 'templates' && (
            <TemplatesPage
              onUseTemplate={handleUseTemplate}
              savedTemplateIds={savedTemplateIds}
              onToggleSaveTemplate={(id) =>
                setSavedTemplateIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
              }
            />
          )}

          {(page === 'projects' || page === 'dashboard') && (
            <ProjectsDashboard
              mode={page}
              user={user}
              projects={projects}
              mediaAssets={mediaAssets}
              exportHistory={exportHistory}
              aiHistory={aiHistory}
              savedTemplateIds={savedTemplateIds}
              onOpenProject={(proj) => {
                setActiveProjectId(proj.id);
                navigate('editor');
              }}
              onCreateProject={handleCreateProject}
              onDuplicateProject={(id) => {
                const orig = projects.find((p) => p.id === id);
                if (!orig) return;
                const copy: StudioProject = {
                  ...orig,
                  id: `proj-${Date.now()}`,
                  title: `${orig.title} (Copy)`,
                  isSample: false,
                  updatedAt: new Date().toISOString(),
                };
                setProjects((prev) => [copy, ...prev]);
              }}
              onDeleteProject={(id) => {
                setProjects((prev) => {
                  const next = prev.filter((p) => p.id !== id);
                  return next.length > 0 ? next : SAMPLE_PROJECTS;
                });
                if (user?.emailVerified) {
                  void import('./lib/firebase').then((fb) => fb.deleteCloudProject(id)).catch(() => {});
                }
              }}
              onRenameProject={(id, title) =>
                setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title } : p)))
              }
              onNavigate={navigate}
            />
          )}

          {page === 'pricing' && <PricingPage onNavigate={navigate} stripeConfigured={stripeConfigured} />}

          {(page === 'login' || page === 'signup' || page === 'forgot-password') && (
            <AuthPages mode={page} onNavigate={navigate} onSuccess={() => navigate('dashboard')} />
          )}

          {page === 'admin' && <AdminDashboard user={user} onNavigate={navigate} />}

          {(page === 'settings' ||
            page === 'help' ||
            page === 'contact' ||
            page === 'about' ||
            page === 'privacy' ||
            page === 'terms') && (
            <InfoPages
              page={page}
              user={user}
              isDark={isDark}
              onToggleTheme={() => setIsDark((d) => !d)}
              onNavigate={navigate}
            />
          )}
          </Suspense>
        </div>

        {!isEditorPage && <StudioFooter onNavigate={navigate} />}
      </div>
    </AppErrorBoundary>
  );
}
