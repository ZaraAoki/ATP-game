import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
} from '../firebase';

interface AuthErrorNoticeProps {
  message: string;
}

export function AuthErrorNotice({ message }: AuthErrorNoticeProps) {
  const [copied, setCopied] = useState(false);

  const isUnauthorizedDomain =
    message.includes('auth/unauthorized-domain') ||
    message.includes('Authorized domains');

  const isOperationNotAllowed =
    message.includes('auth/operation-not-allowed') ||
    message.includes('Sign-in method');

  const hostname =
    typeof window !== 'undefined' ? window.location.hostname : '';

  const handleCopyHost = () => {
    if (!hostname || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    void navigator.clipboard.writeText(hostname).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-xs text-red-200 space-y-2.5"
      role="alert"
    >
      <p className="font-medium leading-relaxed">{message}</p>

      {isUnauthorizedDomain && hostname && (
        <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-2 text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-amber-300 break-all">{hostname}</span>
            <button
              type="button"
              onClick={handleCopyHost}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy Domain</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Your progress still saves locally in this browser. To enable Google Sign-In on
            this site, paste this domain under{' '}
            <a
              href={FIREBASE_AUTH_SETTINGS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline underline-offset-2"
            >
              <span>Firebase Console → Authorized domains</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            .
          </p>
        </div>
      )}

      {isOperationNotAllowed && (
        <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 space-y-1.5 text-slate-300">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Open{' '}
            <a
              href={FIREBASE_AUTH_PROVIDERS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline underline-offset-2"
            >
              <span>Firebase Console → Sign-in method</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            , click <strong>Add new provider</strong>, choose{' '}
            <strong>Email/Password</strong>, toggle <strong>Enable</strong>, and save.
          </p>
        </div>
      )}
    </div>
  );
}
