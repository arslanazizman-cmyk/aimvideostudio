import type { AppPage } from '../../types/studio';

interface StudioFooterProps {
  onNavigate: (page: AppPage) => void;
}

export function StudioFooter({ onNavigate }: StudioFooterProps) {
  return (
    <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#08080A] text-neutral-600 dark:text-neutral-400">
      <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <span className="font-display text-lg font-bold text-neutral-950 dark:text-white tracking-tight">
              AIM VIDEO STUDIO
            </span>
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              All-in-one browser video editor, audio studio, template library, and AI post-production suite.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Workspace</h3>
            <ul className="space-y-2 text-sm">
              <li><button onClick={() => onNavigate('editor')} className="hover:text-red-600 dark:hover:text-red-400">Video Editor</button></li>
              <li><button onClick={() => onNavigate('audio')} className="hover:text-red-600 dark:hover:text-red-400">Audio Studio</button></li>
              <li><button onClick={() => onNavigate('templates')} className="hover:text-red-600 dark:hover:text-red-400">Templates</button></li>
              <li><button onClick={() => onNavigate('projects')} className="hover:text-red-600 dark:hover:text-red-400">My Projects</button></li>
              <li><button onClick={() => onNavigate('pricing')} className="hover:text-red-600 dark:hover:text-red-400">Pricing</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">AI Suite</h3>
            <ul className="space-y-2 text-sm">
              <li><button onClick={() => onNavigate('ai-tools')} className="hover:text-red-600 dark:hover:text-red-400">All AI Tools</button></li>
              <li><button onClick={() => onNavigate('ai-video')} className="hover:text-red-600 dark:hover:text-red-400">AI Video Generator</button></li>
              <li><button onClick={() => onNavigate('ai-voice')} className="hover:text-red-600 dark:hover:text-red-400">AI Voice Generator</button></li>
              <li><button onClick={() => onNavigate('ai-subtitles')} className="hover:text-red-600 dark:hover:text-red-400">AI Subtitle Generator</button></li>
              <li><button onClick={() => onNavigate('ai-background')} className="hover:text-red-600 dark:hover:text-red-400">AI Background Remover</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Company & Support</h3>
            <ul className="space-y-2 text-sm">
              <li><button onClick={() => onNavigate('help')} className="hover:text-red-600 dark:hover:text-red-400">Help Centre</button></li>
              <li><button onClick={() => onNavigate('contact')} className="hover:text-red-600 dark:hover:text-red-400">Contact Us</button></li>
              <li><button onClick={() => onNavigate('about')} className="hover:text-red-600 dark:hover:text-red-400">About Us</button></li>
              <li><button onClick={() => onNavigate('privacy')} className="hover:text-red-600 dark:hover:text-red-400">Privacy Policy</button></li>
              <li><button onClick={() => onNavigate('terms')} className="hover:text-red-600 dark:hover:text-red-400">Terms & Conditions</button></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <span>© 2026 AIM VIDEO STUDIO. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <button onClick={() => onNavigate('dashboard')} className="hover:text-neutral-900 dark:hover:text-white">User Dashboard</button>
            <button onClick={() => onNavigate('settings')} className="hover:text-neutral-900 dark:hover:text-white">Account Settings</button>
            <button onClick={() => onNavigate('admin')} className="hover:text-neutral-900 dark:hover:text-white">Admin Console</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
