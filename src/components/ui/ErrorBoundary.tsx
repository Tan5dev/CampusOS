import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import firebaseConfig from '../../../firebase-applet-config.json';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let parsedMessage = raw;
    try {
      const json = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (json && typeof json === 'object' && json.error) {
        parsedMessage = `${json.error}${json.path ? ` (${json.operationType ?? 'op'} on ${json.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }

    const lower = parsedMessage.toLowerCase();
    return {
      hasError: true,
      message: parsedMessage,
      isQuotaError: lower.includes('quota exceeded'),
      isPermissionError:
        lower.includes('missing or insufficient permissions') ||
        lower.includes('permission-denied'),
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#17161F] text-[#F5F3FF] flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-3xl border border-rose-400/30 bg-[#201E2C] p-6 sm:p-8 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-400/15 text-rose-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#F5F3FF]">
                {this.state.isQuotaError
                  ? 'Cloud Firestore Daily Quota Exceeded'
                  : this.state.isPermissionError
                  ? 'Access Restricted by Firestore Rules'
                  : 'CampusOS Workspace Error'}
              </h1>
              <p className="text-xs text-[#A6A1B5]">
                CampusOS · Firebase Security &amp; Runtime Guard
              </p>
            </div>
          </div>

          <p className="rounded-xl border border-white/[0.08] bg-[#17161F] p-3.5 text-xs font-mono text-rose-200 break-words">
            {this.state.message}
          </p>

          {this.state.isQuotaError && (
            <p className="text-xs text-[#A6A1B5] leading-relaxed">
              Free-tier Cloud Firestore daily quota resets at midnight Pacific Time. You can also
              inspect or upgrade your database plan in{' '}
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#67E8F9] underline"
              >
                Firebase Console
              </a>
              .
            </p>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload CampusOS</span>
          </button>
        </div>
      </div>
    );
  }
}
