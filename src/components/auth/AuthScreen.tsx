import React, { useState } from 'react';
import { Command, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';

export function AuthScreen() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, authError, clearAuthError } =
    useAuth();
  const [mode, setMode] = useState<'google' | 'email-signin' | 'email-signup'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      // error handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      if (mode === 'email-signup') {
        await signUpWithEmail(email.trim(), password, displayName.trim());
      } else {
        await signInWithEmail(email.trim(), password);
      }
    } catch {
      // error handled in context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-[#FAFAFB] dark:bg-[#0C0E12] text-zinc-900 dark:text-[#ECEEF2]">
      <div className="animate-modal-in w-full max-w-[400px] border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#14171F] rounded-2xl p-7 shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <Command className="w-3.5 h-3.5" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">
            LifeOS
          </span>
        </div>

        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-balance">
          Personal operating system
        </h1>
        <p className="mt-1.5 text-[13.5px] text-zinc-500 dark:text-[#8B92A0] leading-relaxed">
          Tasks, projects, goals, calendar, and AI planning in one quiet workspace.
        </p>

        {authError && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <div className="mt-6 space-y-3">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleGoogle}
            disabled={submitting}
            className="w-full justify-center"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            {submitting && mode === 'google' ? 'Signing in...' : 'Continue with Google'}
          </Button>

          {mode === 'google' ? (
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setMode('email-signin');
              }}
              className="w-full py-2 text-xs text-zinc-500 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] transition-colors cursor-pointer"
            >
              Or sign in with email and password
            </button>
          ) : (
            <form onSubmit={handleEmailSubmit} className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-3">
              {mode === 'email-signup' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Mercer"
                    required
                    className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  required
                  className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="md"
                disabled={submitting}
                className="w-full justify-center"
              >
                {mode === 'email-signup' ? 'Create account' : 'Sign in with email'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#8B92A0]">
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode(mode === 'email-signin' ? 'email-signup' : 'email-signin');
                  }}
                  className="hover:text-zinc-900 dark:hover:text-[#ECEEF2] cursor-pointer"
                >
                  {mode === 'email-signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode('google');
                  }}
                  className="hover:text-zinc-900 dark:hover:text-[#ECEEF2] cursor-pointer"
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
