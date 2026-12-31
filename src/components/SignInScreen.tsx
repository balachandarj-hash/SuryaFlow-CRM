import { useState } from 'react';
import {
  Sun,
  ShieldCheck,
  Kanban,
  FileText,
  ShoppingCart,
  AlertCircle,
  ExternalLink,
  UserPlus,
  ArrowLeft,
  Mail,
} from 'lucide-react';

interface SignInScreenProps {
  onGoogleSignIn: () => Promise<unknown>;
  authError?: string;
  needsBrowserOpen?: boolean;
  standaloneUrl?: string;
}

export function SignInScreen({
  onGoogleSignIn,
  authError,
  needsBrowserOpen,
  standaloneUrl,
}: SignInScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [showSignUpNotice, setShowSignUpNotice] = useState(false);

  const handleClick = async () => {
    try {
      setSigningIn(true);
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col justify-between bg-gradient-to-br from-amber-50 via-white to-slate-100 px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 rounded-2xl bg-white px-5 py-3 shadow-md shadow-slate-200/70 border border-slate-100">
            <img
              src="/rgp-solar-crm-logo.png"
              alt="RGP Solar CRM — Solar Business Management Platform"
              className="h-16 w-auto object-contain"
            />
          </div>
          <p className="text-xs font-medium text-slate-500">
            Revgenpro Solutions Pvt Ltd · Indian Residential Solar EPC
          </p>
        </div>

        {/* Sign-In / Sign-Up Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
          {showSignUpNotice ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <UserPlus className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Contact Your Administrator
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Self sign-up is disabled for security. Please contact your{' '}
                  <strong>Workspace Administrator</strong> to add your Google email address and assign your role (Telecaller, Field Sales Executive, Field Supervisor, or Field Technician) in{' '}
                  <strong>User Management</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-700 space-y-2">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-amber-600" />
                  How to get access:
                </div>
                <ol className="list-decimal pl-4 space-y-1 text-slate-600">
                  <li>Share your Google / Gmail address with your Administrator.</li>
                  <li>Your Administrator will add you under <strong>Users</strong> and assign your role.</li>
                  <li>Return here and click <strong>Registered User Login (Google)</strong>.</li>
                </ol>
              </div>

              <button
                type="button"
                onClick={() => setShowSignUpNotice(false)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="text-center">
                <h2 className="text-lg font-bold text-slate-900">
                  Sign in to your workspace
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  For Workspace Administrators &amp; Registered Team Users (Telecallers, Field Sales, Supervisors, Technicians).
                </p>
              </div>

              {authError && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{authError}</span>
                  </div>
                  {needsBrowserOpen && standaloneUrl && (
                    <a
                      href={standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Open in Browser to Sign In
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={handleClick}
                  disabled={signingIn}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
                >
                  {/* Google G Icon */}
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>
                    {signingIn
                      ? 'Signing in...'
                      : 'Registered User / Admin Login with Google'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSignUpNotice(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 active:scale-[0.99]"
                >
                  <UserPlus className="h-4 w-4" />
                  New User? Sign Up
                </button>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-xs text-slate-600">
                <div className="flex items-center gap-2.5">
                  <Kanban className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>Lead pipeline, site survey calendar &amp; photo capture</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>PM Surya Ghar quotes, payment receipts &amp; tax invoices</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShoppingCart className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>Vendor purchase bills (PDF auto-fill) &amp; role access</span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Secured by Firebase Authentication &amp; Google Sign-In</span>
        </div>
      </div>
    </div>
  );
}
