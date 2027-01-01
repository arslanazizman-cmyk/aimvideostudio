import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import type { AppPage } from '../../types/studio';
import type { User } from 'firebase/auth';

interface StudioHeaderProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: User | null;
}

const PRIMARY_LINKS: { id: AppPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'editor', label: 'Video Editor' },
  { id: 'ai-tools', label: 'AI Tools' },
  { id: 'audio', label: 'Audio' },
  { id: 'templates', label: 'Templates' },
  { id: 'projects', label: 'Projects' },
  { id: 'pricing', label: 'Pricing' },
];

export function StudioHeader({ activePage, onNavigate, isDark, onToggleTheme, user }: StudioHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: AppPage) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-neutral-200 dark:border-neutral-800/80 bg-white/90 dark:bg-[#0A0A0C]/90 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          onClick={() => go('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md"
          aria-label="AIM VIDEO STUDIO home"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="7" fill="url(#vs-grad)" />
            <path d="M11 9.2L19.4 14L11 18.8V9.2Z" fill="#FFFFFF" />
            <defs>
              <linearGradient id="vs-grad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                <stop stopColor="#EF4444" />
                <stop offset="1" stopColor="#B91C1C" />
              </linearGradient>
            </defs>
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-white">
            AIM VIDEO STUDIO
          </span>
        </button>

        {/* Zone 2: Clean typography nav links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {PRIMARY_LINKS.map((link) => {
            const active =
              activePage === link.id ||
              (link.id === 'ai-tools' &&
                ['ai-video', 'ai-voice', 'ai-subtitles', 'ai-background', 'ai-enhancer'].includes(activePage));
            return (
              <button
                key={link.id}
                onClick={() => go(link.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                  active
                    ? 'text-neutral-950 dark:text-white border-red-600'
                    : 'text-neutral-600 dark:text-neutral-400 border-transparent hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <button
              onClick={() => go('dashboard')}
              className="text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap shrink-0"
            >
              Dashboard
            </button>
          ) : (
            <button
              onClick={() => go('login')}
              className="text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Login
            </button>
          )}

          <button
            onClick={() => go('editor')}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0 shadow-sm"
          >
            Start Editing
          </button>
        </div>

        {/* Mobile controls */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-lg text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D0D10] px-5 py-4 space-y-1">
          {PRIMARY_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => go(link.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activePage === link.id
                  ? 'bg-red-600/10 text-red-600 dark:text-red-400'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {link.label}
            </button>
          ))}
          <div className="pt-3 mt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-3">
            <button
              onClick={() => go(user ? 'dashboard' : 'login')}
              className="flex-1 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-800 dark:text-neutral-200"
            >
              {user ? 'Dashboard' : 'Login / Sign Up'}
            </button>
            <button
              onClick={() => go('editor')}
              className="flex-1 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold"
            >
              Start Editing
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
