import { useState } from 'react';
import { signInWithGoogle } from '../../lib/firebase';
import type { AppPage } from '../../types/studio';

interface AuthPagesProps {
  mode: 'login' | 'signup' | 'forgot-password';
  onNavigate: (page: AppPage) => void;
  onSuccess: () => void;
}

export function AuthPages({ mode, onNavigate, onSuccess }: AuthPagesProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailForm = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(
      'Google Sign-In is enabled for this workspace. To enable Email/Password login and recovery emails, activate the Email/Password provider inside Firebase Console > Authentication > Sign-in method.'
    );
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111114] p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-2xl font-bold text-neutral-950 dark:text-white">
            {mode === 'signup'
              ? 'Create your studio account'
              : mode === 'forgot-password'
                ? 'Reset password'
                : 'Sign in to AIM VIDEO STUDIO'}
          </h1>
          <p className="text-xs text-neutral-500">
            Save project metadata, export logs, and AI history across devices.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg border border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300 text-xs">
            {error}
          </div>
        )}
        {info && (
          <div role="status" className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs">
            {info}
          </div>
        )}

        <button
          onClick={() => void handleGoogle()}
          disabled={busy}
          className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
        >
          {busy ? 'Opening Google Sign-In…' : 'Continue with Google'}
        </button>

        <div className="relative text-center">
          <div className="absolute inset-x-0 top-1/2 border-t border-neutral-200 dark:border-neutral-800" />
          <span className="relative bg-white dark:bg-[#111114] px-3 text-[11px] text-neutral-500">or with email</span>
        </div>

        <form onSubmit={handleEmailForm} className="space-y-3">
          <label className="block space-y-1 text-xs">
            <span className="text-neutral-600 dark:text-neutral-400">Email Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="creator@example.com"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
            />
          </label>
          {mode !== 'forgot-password' && (
            <label className="block space-y-1 text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-white"
              />
            </label>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-red-600 text-sm font-semibold text-neutral-900 dark:text-white"
          >
            {mode === 'signup'
              ? 'Create Account'
              : mode === 'forgot-password'
                ? 'Send Recovery Link'
                : 'Sign In'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-neutral-500 pt-2">
          {mode === 'login' ? (
            <>
              <button onClick={() => onNavigate('forgot-password')} className="hover:text-red-500">Forgot password?</button>
              <button onClick={() => onNavigate('signup')} className="hover:text-red-500">Create account</button>
            </>
          ) : (
            <button onClick={() => onNavigate('login')} className="hover:text-red-500 mx-auto">Back to sign in</button>
          )}
        </div>
      </div>
    </div>
  );
}
