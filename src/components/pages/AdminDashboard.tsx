import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ADMIN_EMAIL, fetchAdminOverview, resolveSupportTicket } from '../../lib/firebase';
import { AUDIO_LIBRARY } from '../../lib/audioEngine';
import { VIDEO_TEMPLATES } from '../../data/seedData';
import type { AppPage } from '../../types/studio';

interface AdminDashboardProps {
  user: User | null;
  onNavigate: (page: AppPage) => void;
}

export function AdminDashboard({ user, onNavigate }: AdminDashboardProps) {
  const isAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
  const [data, setData] = useState<{
    users: Record<string, unknown>[];
    projects: Record<string, unknown>[];
    tickets: Record<string, unknown>[];
    exports: Record<string, unknown>[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminOverview();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-red-600 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
          Admin Access Required
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Sign in with your verified administrator Google account to manage users, subscriptions, templates, exports, and support tickets.
        </p>
        <button
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Admin Console
          </h1>
          <p className="text-sm text-neutral-500">Signed in as {user?.email}</p>
        </div>
        <button
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
        >
          Refresh Records
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-600/40 bg-red-600/10 text-red-600 dark:text-red-300 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Users', value: data?.users.length ?? 0 },
          { label: 'Cloud Projects', value: data?.projects.length ?? 0 },
          { label: 'Exports Logged', value: data?.exports.length ?? 0 },
          { label: 'Templates', value: VIDEO_TEMPLATES.length },
          { label: 'Audio Tracks', value: AUDIO_LIBRARY.length },
        ].map((card) => (
          <div key={card.label} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#111114]">
            <div className="text-xs text-neutral-500">{card.label}</div>
            <div className="font-display text-2xl font-bold text-neutral-950 dark:text-white tabular-nums mt-1">
              {loading ? '…' : card.value}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">Support Tickets</h2>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
          {!data || data.tickets.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">No support inquiries submitted yet.</div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 dark:bg-[#121216] border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <tr>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Sender</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {data.tickets.map((t) => {
                  const status = String(t.status || 'open');
                  const id = String(t.id);
                  return (
                    <tr key={id}>
                      <td className="py-3 px-4 font-medium text-neutral-900 dark:text-white">{String(t.subject)}</td>
                      <td className="py-3 px-4 text-neutral-500">{String(t.email)}</td>
                      <td className="py-3 px-4 capitalize">{status}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={async () => {
                            await resolveSupportTicket(id, status === 'open' ? 'resolved' : 'open');
                            await loadData();
                          }}
                          className="px-3 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:border-red-600 font-medium"
                        >
                          {status === 'open' ? 'Mark Resolved' : 'Reopen'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
