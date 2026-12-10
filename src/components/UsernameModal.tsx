import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  sanitizeDisplayNameToUsername,
  validateUsername,
} from '../utils/storage';
import { AccountAuthBox } from './AccountAuthBox';

interface UsernameModalProps {
  currentUsername: string;
  authUser: User | null;
  requireUsername?: boolean;
  submitLabel?: string;
  onSaveUsername: (username: string) => void;
  onSignInGoogle: () => Promise<User | null>;
  onAuthChanged: (user: User | null) => void;
  onClose?: () => void;
}

export function UsernameModal({
  currentUsername,
  authUser,
  requireUsername = false,
  submitLabel = 'Save Username',
  onSaveUsername,
  onSignInGoogle,
  onAuthChanged,
  onClose,
}: UsernameModalProps) {
  const [value, setValue] = useState(
    currentUsername || sanitizeDisplayNameToUsername(authUser?.displayName)
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateUsername(value);
    if (!check.valid) {
      setError(check.error ?? 'Invalid username.');
      return;
    }
    setError(null);
    onSaveUsername(check.cleaned);
  };

  const handleAuthUpdated = (signedIn: User | null) => {
    onAuthChanged(signedIn);
    if (signedIn && !value.trim()) {
      const suggested = sanitizeDisplayNameToUsername(signedIn.displayName);
      if (suggested) setValue(suggested);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060B16]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="username-modal-heading"
    >
      <div className="w-full max-w-md bg-[#111A2E] border border-slate-700/90 rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="username-modal-heading"
              className="font-display text-xl font-bold text-slate-50"
            >
              {currentUsername ? 'Player Account & Username' : 'Welcome to ATP QUEST'}
            </h2>
            <p className="text-xs text-slate-400">
              Choose your display name and optionally link an account for cloud saves.
            </p>
          </div>
          {!requireUsername && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close username prompt"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="player-username-input"
                className="block text-xs font-semibold text-slate-200"
              >
                Player Username
              </label>
              <input
                id="player-username-input"
                type="text"
                autoFocus
                maxLength={24}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. BioExplorer_8B"
                className="w-full px-3.5 py-2.5 text-sm text-slate-100 bg-slate-900 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400 placeholder:text-slate-500"
              />
              <p className="text-[11px] text-slate-400">
                2–24 characters using letters, numbers, spaces, hyphens, or underscores.
              </p>
              {error && (
                <p className="text-xs text-red-400 font-medium" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              {!requireUsername && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-1 sm:flex-none px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer"
              >
                {submitLabel}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-800/80 space-y-2">
            <div className="text-xs font-semibold text-slate-200">
              Account Login (Save Progress &amp; Join Leaderboard)
            </div>
            <AccountAuthBox
              authUser={authUser}
              usernameHint={value}
              onSignInGoogle={onSignInGoogle}
              onAuthChanged={handleAuthUpdated}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
