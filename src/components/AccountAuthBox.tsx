import { FormEvent, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, KeyRound, LogIn, Mail, RefreshCw } from 'lucide-react';
import {
  loginWithEmailPassword,
  refreshAuthUser,
  registerWithEmailPassword,
  resendVerificationEmail,
  sendResetPassword,
} from '../firebase';
import { AuthErrorNotice } from './AuthErrorNotice';

interface AccountAuthBoxProps {
  authUser: User | null;
  usernameHint?: string;
  onSignInGoogle: () => Promise<User | null>;
  onAuthChanged?: (user: User | null) => void;
}

export function AccountAuthBox({
  authUser,
  usernameHint,
  onSignInGoogle,
  onAuthChanged,
}: AccountAuthBoxProps) {
  const [method, setMethod] = useState<'google' | 'password'>('google');
  const [passwordMode, setPasswordMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const user = await onSignInGoogle();
      onAuthChanged?.(user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google sign-in could not complete.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const user =
        passwordMode === 'signup'
          ? await registerWithEmailPassword(email, password, usernameHint)
          : await loginWithEmailPassword(email, password);
      onAuthChanged?.(user);
      if (passwordMode === 'signup' && !user.emailVerified) {
        setNotice(
          `Account created! Check ${user.email} for the verification link, then tap "I Verified — Sync Now" below.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Account sign-in could not complete.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCheck = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await refreshAuthUser();
      if (updated?.emailVerified) {
        onAuthChanged?.(updated);
        setNotice('Email verified! Your cloud account sync is now active.');
      } else {
        setError(
          'Email is not verified yet. Open the verification email in your inbox and click the link first.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not check verification status.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setBusy(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice('Verification email sent! Please check your inbox and spam folder.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not send verification email.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Enter your email address first so we can send a password reset link.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await sendResetPassword(email);
      setNotice(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not send password reset email.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (authUser && authUser.emailVerified) {
    return (
      <div className="bg-slate-900/75 border border-emerald-500/35 rounded-xl p-3.5 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Cloud Account Connected</span>
        </div>
        <p className="text-xs text-slate-300 truncate">
          {`Signed in as ${authUser.email ?? authUser.displayName ?? 'Player Account'}. Your levels, quizzes, personal games, and leaderboard rank save automatically.`}
        </p>
      </div>
    );
  }

  if (authUser && !authUser.emailVerified) {
    return (
      <div className="bg-slate-900/80 border border-amber-400/40 rounded-xl p-3.5 space-y-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-amber-300">
            Verify Your Email to Enable Cloud Sync
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {`Signed in as ${authUser.email}. Click the verification link sent to your inbox, then press "I Verified — Sync Now".`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleVerifyCheck}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>I Verified — Sync Now</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleResendVerification}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Resend Email</span>
          </button>
        </div>
        {notice && <p className="text-xs text-emerald-300">{notice}</p>}
        {error && <AuthErrorNotice message={error} />}
      </div>
    );
  }

  return (
    <div className="bg-slate-900/75 border border-slate-800 rounded-xl p-3.5 space-y-3">
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950/80 border border-slate-800 rounded-lg">
        <button
          type="button"
          onClick={() => {
            setMethod('google');
            setError(null);
            setNotice(null);
          }}
          className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            method === 'google'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Google (Gmail)
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod('password');
            setError(null);
            setNotice(null);
          }}
          className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            method === 'password'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Email &amp; Password
        </button>
      </div>

      {method === 'google' ? (
        <div className="space-y-2.5">
          <p className="text-xs text-slate-400 leading-relaxed">
            Sign in with Gmail to save your levels, quizzes, personal games, and leaderboard
            rank across tabs and devices.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-sky-200 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{busy ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              {passwordMode === 'signup' ? 'Create Friend Account' : 'Log In to Account'}
            </span>
            <button
              type="button"
              onClick={() => {
                setPasswordMode((m) => (m === 'signup' ? 'login' : 'signup'));
                setError(null);
                setNotice(null);
              }}
              className="text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
            >
              {passwordMode === 'signup'
                ? 'Already have an account? Log In'
                : 'New player? Create Account'}
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-2.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address (e.g. friend@gmail.com)"
              className="w-full px-3 py-2 text-xs text-slate-100 bg-slate-950 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400 placeholder:text-slate-500"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (at least 6 characters)"
              className="w-full px-3 py-2 text-xs text-slate-100 bg-slate-950 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400 placeholder:text-slate-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {busy
                    ? 'Please wait...'
                    : passwordMode === 'signup'
                    ? 'Create Account'
                    : 'Log In'}
                </span>
              </button>

              {passwordMode === 'login' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleForgotPassword}
                  className="text-[11px] text-slate-400 hover:text-slate-200 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {notice && <p className="text-xs text-emerald-300 leading-relaxed">{notice}</p>}
      {error && <AuthErrorNotice message={error} />}
    </div>
  );
}
