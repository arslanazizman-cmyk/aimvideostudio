import { useState } from 'react';
import type { User } from 'firebase/auth';
import { HELP_FAQS, HELP_TUTORIALS } from '../../data/seedData';
import { signOutUser, submitSupportTicket } from '../../lib/firebase';
import type { AppPage } from '../../types/studio';

interface InfoPagesProps {
  page: 'settings' | 'help' | 'contact' | 'about' | 'privacy' | 'terms';
  user: User | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (page: AppPage) => void;
}

export function InfoPages({ page, user, isDark, onToggleTheme, onNavigate }: InfoPagesProps) {
  const [language, setLanguage] = useState('en');
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [ticketState, setTicketState] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);

  if (page === 'settings') {
    return (
      <div className="max-w-3xl mx-auto px-5 py-12 space-y-8">
        <h1 className="font-display text-3xl font-bold text-neutral-950 dark:text-white">Account Settings</h1>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-neutral-950 dark:text-white">Account</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {user ? `${user.displayName || 'Creator'} · ${user.email}` : 'Not signed in (local browser workspace)'}
              </p>
            </div>
            {user ? (
              <button onClick={() => void signOutUser()} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold">
                Sign Out
              </button>
            ) : (
              <button onClick={() => onNavigate('login')} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold">
                Sign In
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-neutral-900 dark:text-white">Appearance</h3>
              <p className="text-xs text-neutral-500">Switch between Dark Studio and Light Mode.</p>
            </div>
            <button onClick={onToggleTheme} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold">
              {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-neutral-900 dark:text-white">Interface Language</h3>
              <p className="text-xs text-neutral-500">Choose your preferred studio display language.</p>
            </div>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
              <option value="ur">اردو</option>
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (page === 'help') {
    return (
      <div className="max-w-4xl mx-auto px-5 py-12 space-y-12">
        <div className="space-y-2">
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-neutral-950 dark:text-white">Help Centre</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">Guides, keyboard shortcuts, and answers to common workflow questions.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HELP_TUTORIALS.map((tut) => (
            <div key={tut.id} className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114] space-y-1.5">
              <div className="text-xs text-red-600 dark:text-red-400 font-medium">{tut.duration}</div>
              <h2 className="font-display font-semibold text-base text-neutral-950 dark:text-white">{tut.title}</h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{tut.summary}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">Frequently Asked Questions</h2>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl">
            {HELP_FAQS.map((faq) => (
              <details key={faq.q} className="p-5 group">
                <summary className="font-semibold text-sm text-neutral-950 dark:text-white cursor-pointer list-none flex items-center justify-between gap-4">
                  {faq.q}
                  <span className="text-neutral-400 group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (page === 'contact') {
    return (
      <div className="max-w-xl mx-auto px-5 py-12 space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold text-neutral-950 dark:text-white">Contact Support</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Send a message to our team. Signed-in accounts submit verified tickets directly to the admin console.
          </p>
        </div>

        {ticketState && <div className="p-3.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-200 text-xs">{ticketState}</div>}
        {ticketError && <div className="p-3.5 rounded-lg border border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300 text-xs">{ticketError}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setTicketError(null);
            setTicketState(null);
            try {
              await submitSupportTicket({ name, email, subject, message });
              setTicketState('Support ticket submitted successfully.');
              setSubject('');
              setMessage('');
            } catch (err) {
              setTicketError(err instanceof Error ? err.message : 'Unable to send ticket.');
            }
          }}
          className="space-y-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] p-6"
        >
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
          <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm" />
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold">
            Submit Ticket
          </button>
        </form>
      </div>
    );
  }

  if (page === 'about') {
    return (
      <div className="max-w-3xl mx-auto px-5 py-14 space-y-6">
        <h1 className="font-display text-3xl lg:text-4xl font-bold text-neutral-950 dark:text-white">About AIM VIDEO STUDIO</h1>
        <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
          AIM VIDEO STUDIO brings professional multitrack video editing, audio mixing, color grading, captioning, and practical AI production tools directly into the browser. Our goal is to replace fragmented desktop installers with a clean, responsive workspace where creators, filmmakers, and marketing teams can cut, mix, and export from anywhere.
        </p>
      </div>
    );
  }

  if (page === 'privacy') {
    return (
      <div className="max-w-3xl mx-auto px-5 py-14 space-y-5">
        <h1 className="font-display text-3xl font-bold text-neutral-950 dark:text-white">Privacy Policy</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Uploaded video, image, and audio media files are processed locally inside your browser session memory unless you explicitly send an asset to an AI endpoint such as audio transcription or video generation. Account profiles, project metadata, export logs, and support tickets are stored privately per user in Cloud Firestore.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-5 py-14 space-y-5">
      <h1 className="font-display text-3xl font-bold text-neutral-950 dark:text-white">Terms and Conditions</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
        You retain ownership of original media files you upload and projects you export from AIM VIDEO STUDIO. Synthesized audio library assets provided inside the platform are licensed CC0 for commercial and personal video projects. Paid subscription billing requires live payment gateway integration before any charges are processed.
      </p>
    </div>
  );
}
