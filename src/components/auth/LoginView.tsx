import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { authService } from '../../services/authService';
import {
  authenticateDemoCredentials,
  DEMO_CREDENTIALS,
  DemoCredential,
} from '../../services/demoService';

interface LoginViewProps {
  externalError?: string | null;
  sessionExpiredNotice?: boolean;
  onLoginSuccess: () => Promise<void>;
  onDemoLogin: (userId: string) => void;
}

export function LoginView({
  externalError,
  sessionExpiredNotice,
  onLoginSuccess,
  onDemoLogin,
}: LoginViewProps) {
  const [rememberSession, setRememberSession] = useState<boolean>(() =>
    authService.getRememberPreference()
  );
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [demoEmail, setDemoEmail] = useState(DEMO_CREDENTIALS[2].email);
  const [demoPasscode, setDemoPasscode] = useState(DEMO_CREDENTIALS[2].passcode);
  const [showPasscode, setShowPasscode] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const displayedError = errorMessage ?? externalError ?? null;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      await authService.signInWithGoogle(rememberSession);
      await onLoginSuccess();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to authenticate with Google Sign-In.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('Sign-in popup was closed before completing authentication.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMessage(
          'Popup was blocked by your browser. Allow popups for this site and try again.'
        );
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDemoError(null);
    try {
      const matched = authenticateDemoCredentials(demoEmail, demoPasscode);
      onDemoLogin(matched.id);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Invalid demo credentials.');
    }
  };

  const handleSelectDemoCard = (cred: DemoCredential, autoLaunch: boolean) => {
    setDemoEmail(cred.email);
    setDemoPasscode(cred.passcode);
    setDemoError(null);
    if (autoLaunch) {
      onDemoLogin(cred.id);
    }
  };

  const handleCopyCred = async (cred: DemoCredential) => {
    try {
      await navigator.clipboard.writeText(`${cred.email} / ${cred.passcode}`);
      setCopiedId(cred.id);
      setTimeout(() => setCopiedId((prev) => (prev === cred.id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="min-h-screen bg-[#17161F] text-[#F5F3FF] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient Purple & Cyan Gradients */}
      <div
        className="pointer-events-none absolute -top-40 -left-24 h-[460px] w-[460px] rounded-full bg-[#8B5CF6]/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -right-24 h-[420px] w-[420px] rounded-full bg-[#67E8F9]/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-5xl space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6] via-[#A78BFA] to-[#67E8F9] text-[#12121A] font-display font-extrabold text-2xl shadow-xl shadow-[#8B5CF6]/30">
            C
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            CampusOS
          </h1>
          <p className="text-xs text-[#A6A1B5]">
            One Campus. Connected People. Smarter Decisions.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Live Firebase Cloud Authentication */}
          <div className="lg:col-span-5 rounded-3xl border border-white/[0.08] bg-[#201E2C]/85 backdrop-blur-xl p-6 sm:p-7 shadow-2xl shadow-black/50 space-y-5">
            {sessionExpiredNotice && !displayedError && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Your previous session ended. Please sign in again to continue.</span>
              </div>
            )}

            {displayedError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{displayedError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#67E8F9] uppercase tracking-wider">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Production Cloud Auth</span>
                </span>
                <h2 className="text-lg font-semibold text-[#F5F3FF] mt-1">
                  Sign in with Google
                </h2>
                <p className="text-xs text-[#A6A1B5] mt-1 leading-relaxed">
                  Authenticate with your verified Google account. Your role (
                  <code className="text-[#C4B5FD]">student</code>,{' '}
                  <code className="text-[#C4B5FD]">faculty</code>, or{' '}
                  <code className="text-[#C4B5FD]">admin</code>) and data scope are enforced by
                  Cloud Firestore Security Rules.
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#A6A1B5] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#17161F] accent-[#8B5CF6]"
                />
                <span>Remember session on this device</span>
              </label>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-3 text-sm font-semibold text-[#12121A] hover:brightness-110 disabled:opacity-60 transition-all shadow-lg shadow-[#8B5CF6]/25"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1H12v2.92h5.35c-.23 1.47-1.72 4.31-5.35 4.31-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.84 0 3.07.78 3.77 1.45l2.57-2.48C16.71 3.88 14.56 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.2 0 8.64-3.65 8.64-8.8 0-.59-.07-1.05-.29-1.1z"
                    />
                  </svg>
                )}
                <span>{loading ? 'Authenticating with Google...' : 'Continue with Google'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-start gap-2 text-[11px] text-[#A6A1B5]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#67E8F9] shrink-0 mt-0.5" />
              <span>
                Protected by Firebase Authentication &amp; Cloud Firestore Security Rules. New
                Google accounts start as Student; Faculty and Admin roles are assigned by
                administrators only.
              </span>
            </div>
          </div>

          {/* Right: Interactive Sample Demo Credentials (Local Sandbox) */}
          <div className="lg:col-span-7 rounded-3xl border border-[#A78BFA]/25 bg-[#201E2C]/85 backdrop-blur-xl p-6 sm:p-7 shadow-2xl shadow-black/50 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C4B5FD] uppercase tracking-wider">
                  <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Presentation &amp; Walkthrough</span>
                </span>
                <h2 className="text-lg font-semibold text-[#F5F3FF] mt-0.5">
                  Sample Demo Credentials (Local Sandbox)
                </h2>
              </div>
              <span className="text-[11px] text-[#A6A1B5] font-mono">
                20 Students · 6 Subjects · 14 Tickets
              </span>
            </div>

            <p className="text-xs text-[#A6A1B5] leading-relaxed">
              Use any of the sample role accounts below to demonstrate Student, Faculty, and Admin
              workflows immediately using pre-seeded local data (isolated from Cloud Firestore).
            </p>

            {/* Sample Credential Form */}
            <form
              onSubmit={handleDemoFormSubmit}
              className="rounded-2xl border border-white/[0.08] bg-[#17161F]/90 p-4 space-y-3"
            >
              {demoError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{demoError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#A6A1B5] mb-1">
                    Demo Email
                  </label>
                  <input
                    type="email"
                    required
                    value={demoEmail}
                    onChange={(e) => setDemoEmail(e.target.value)}
                    placeholder="dean.operations@campusos.edu.in"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#201E2C] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#A6A1B5] mb-1">
                    Demo Passcode
                  </label>
                  <div className="relative">
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      required
                      value={demoPasscode}
                      onChange={(e) => setDemoPasscode(e.target.value)}
                      placeholder="Enter demo passcode"
                      className="w-full rounded-xl border border-white/[0.08] bg-[#201E2C] pl-3 pr-9 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((s) => !s)}
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A6A1B5] hover:text-[#F5F3FF]"
                    >
                      {showPasscode ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#A6A1B5] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Click any card below to fill or launch directly.</span>
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#A78BFA]/40 bg-[#8B5CF6]/20 px-4 py-2 text-xs font-semibold text-[#F5F3FF] hover:bg-[#8B5CF6]/35 transition-colors whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 text-[#67E8F9]" />
                  <span>Enter Demo Sandbox</span>
                </button>
              </div>
            </form>

            {/* Quick Role Credential Cards */}
            <div className="grid grid-cols-1 gap-2.5">
              {DEMO_CREDENTIALS.map((cred) => (
                <div
                  key={cred.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#17161F]/70 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:border-[#A78BFA]/35 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#F5F3FF]">{cred.label}</span>
                      <span className="text-[11px] text-[#C4B5FD]">· {cred.name}</span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#292638] text-[#67E8F9] border border-white/[0.08]">
                        {cred.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A6A1B5] truncate">{cred.highlights}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#A6A1B5]">
                      <span>
                        Email: <strong className="text-[#F5F3FF]">{cred.email}</strong>
                      </span>
                      <span>
                        Passcode: <strong className="text-[#C4B5FD]">{cred.passcode}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyCred(cred)}
                      title="Copy demo email & passcode"
                      className="rounded-xl border border-white/[0.08] bg-[#201E2C] p-2 text-[#A6A1B5] hover:text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors"
                    >
                      {copiedId === cred.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDemoCard(cred, false)}
                      className="rounded-xl border border-white/[0.08] bg-[#201E2C] px-2.5 py-1.5 text-[11px] font-medium text-[#A6A1B5] hover:text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDemoCard(cred, true)}
                      className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-3 py-1.5 text-[11px] font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap"
                    >
                      Launch {cred.role}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
