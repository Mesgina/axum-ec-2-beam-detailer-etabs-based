import React, { useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Ban,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  AppConfig,
  UserProfile,
  auth,
  googleProvider,
  redeemAccessCode,
} from '../lib/firebase';

interface AuthGateProps {
  user: User | null;
  profile: UserProfile | null;
  appConfig: AppConfig;
  loading: boolean;
  onRefreshStatus: () => Promise<void>;
}

type EmailMode = 'signin' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing login.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in Firebase Console. Use Sign in with Google, or ask the admin to enable Email/Password under Authentication → Sign-in method.';
    default:
      return err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  profile,
  appConfig,
  loading,
  onRefreshStatus,
}) => {
  const [emailMode, setEmailMode] = useState<EmailMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  const [accessCode, setAccessCode] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [codeSuccess, setCodeSuccess] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [verifySent, setVerifySent] = useState(false);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setAuthError('Please enter your email address.');
      return;
    }

    setAuthBusy(true);
    try {
      if (emailMode === 'signin') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else if (emailMode === 'signup') {
        if (password.length < 6) {
          setAuthError('Password must be at least 6 characters.');
          setAuthBusy(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 100) });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Optional verification email send failure should not block profile creation.
        }
      } else {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setAuthNotice('Password reset link sent. Check your inbox (and spam folder).');
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCodeError('');
    setCodeSuccess('');
    setCodeBusy(true);
    const result = await redeemAccessCode(user.uid, accessCode);
    setCodeBusy(false);
    if (result.ok) {
      setCodeSuccess('Access code accepted! Unlocking the app...');
      setAccessCode('');
      await onRefreshStatus();
    } else {
      setCodeError(result.message);
    }
  };

  const handleSendVerify = async () => {
    if (!user) return;
    setCodeError('');
    try {
      await sendEmailVerification(user);
      setVerifySent(true);
    } catch (err) {
      setCodeError(mapAuthError(err));
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await onRefreshStatus();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#eaf0f6] flex items-center justify-center p-6">
        <div className="bg-white border border-[#b7c7db] rounded-lg px-8 py-6 shadow-md flex items-center gap-3 text-sm font-medium text-[#0a192f]">
          <RefreshCw className="w-4 h-4 text-[#1d4ed8] animate-spin" />
          Checking your session...
        </div>
      </div>
    );
  }

  // Case 1: Not signed in -> Sign-In Window
  if (!user) {
    return (
      <div className="min-h-screen bg-[#eaf0f6] flex flex-col">
        <header className="bg-[#0a192f] border-b border-[#1c3557] px-6 py-4 shadow-sm">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-white">
                AXUM EC2 Beam Detailer(ETABS IMPORTED)
              </h1>
              <p className="text-[11px] font-medium text-[#93b4d8]">
                Engineer Mesgina Gebreegziabiher Haftu · Lecturer at Mekelle University &amp; Structural Engineer (MSc)
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#7dd3fc] border border-[#2c4a75] bg-[#0f2544] px-2.5 py-1 rounded">
              <ShieldCheck className="w-3.5 h-3.5" />
              Authorized Access
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-5 bg-white border border-[#b7c7db] rounded-xl overflow-hidden shadow-lg">
            {/* Left info panel */}
            <div className="md:col-span-2 bg-[#0a192f] text-white p-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#38bdf8]">
                  EN 1992-1-1 Detailing Suite
                </div>
                <h2 className="font-display text-xl font-bold leading-snug">
                  {appConfig.welcomeTitle}
                </h2>
                <p className="text-xs text-[#cbd9ea] leading-relaxed whitespace-pre-line">
                  {appConfig.welcomeMessage}
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#1c3557]">
                <ul className="space-y-1.5 text-[11.5px] text-[#dce9f7]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-0.5" />
                    ETABS CSV/TSV &amp; multi-file DXF plan import
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-0.5" />
                    2-layer effective depth check &amp; uniform top-through steel
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-0.5" />
                    Per-sheet bar editing, A2 PDF print &amp; AutoCAD R12 DXF
                  </li>
                </ul>
                {appConfig.contactNote && (
                  <p className="text-[11px] text-[#93b4d8] pt-2 border-t border-[#1c3557]">
                    {appConfig.contactNote}
                  </p>
                )}
              </div>
            </div>

            {/* Right sign-in card */}
            <div className="md:col-span-3 p-7 flex flex-col justify-center space-y-5">
              <div>
                <h3 className="text-base font-bold text-[#0a192f]">
                  {emailMode === 'signin'
                    ? 'Sign in to continue'
                    : emailMode === 'signup'
                      ? 'Create your account'
                      : 'Reset your password'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Use Google for instant sign-in, or your email and password.
                </p>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#0a192f] bg-white border border-[#9db3cc] rounded-md hover:bg-[#f2f6fb] disabled:opacity-60 transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-[11px] font-medium text-slate-400">or with email</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'signup' && (
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-[#1c3557]">Full name</span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={100}
                      placeholder="e.g. Eng. Abebe Kebede"
                      className="w-full px-3 py-2 border border-[#b7c7db] rounded-md text-xs text-[#0a192f] bg-[#f8fafc] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
                    />
                  </label>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-[#1c3557]">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={254}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 border border-[#b7c7db] rounded-md text-xs text-[#0a192f] bg-[#f8fafc] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
                  />
                </label>

                {emailMode !== 'reset' && (
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-[#1c3557]">Password</span>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={6}
                      placeholder="Enter your password"
                      className="w-full px-3 py-2 border border-[#b7c7db] rounded-md text-xs text-[#0a192f] bg-[#f8fafc] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
                    />
                  </label>
                )}

                {authError && (
                  <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                    {authError}
                  </div>
                )}

                {authNotice && (
                  <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                    {authNotice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0a192f] rounded-md hover:bg-[#143058] disabled:opacity-60 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {authBusy
                    ? 'Please wait...'
                    : emailMode === 'signin'
                      ? 'Sign in with Email'
                      : emailMode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1c3557] pt-1">
                {emailMode === 'signin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('signup');
                        setAuthError('');
                        setAuthNotice('');
                      }}
                      className="hover:underline font-medium"
                    >
                      Need an account? Sign up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('reset');
                        setAuthError('');
                        setAuthNotice('');
                      }}
                      className="text-slate-500 hover:text-[#0a192f] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('signin');
                      setAuthError('');
                      setAuthNotice('');
                    }}
                    className="hover:underline font-medium"
                  >
                    Back to sign in
                  </button>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Case 2: Signed in but suspended
  if (profile?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-[#eaf0f6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-300 rounded-lg overflow-hidden shadow-md">
          <div className="bg-[#0a192f] px-5 py-4 flex items-center gap-2.5">
            <Ban className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <h1 className="text-sm font-bold text-white">Account Suspended</h1>
              <p className="text-[11px] text-[#93b4d8]">{user.email}</p>
            </div>
          </div>
          <div className="p-5 space-y-4 text-xs text-slate-700">
            <p className="leading-relaxed">
              Your access to <strong>AXUM EC2 Beam Detailer(ETABS IMPORTED)</strong> has been
              paused by the administrator.
            </p>
            {appConfig.contactNote && (
              <div className="p-3 bg-[#f4f7fb] border border-[#b7c7db] rounded text-[#1c3557]">
                {appConfig.contactNote}
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0a192f] rounded-md hover:bg-[#143058]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 3: Signed in and pending approval -> Enter Access Code / Wait for Admin
  return (
    <div className="min-h-screen bg-[#eaf0f6] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-[#b7c7db] rounded-xl overflow-hidden shadow-lg">
        <div className="bg-[#0a192f] px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="w-5 h-5 text-[#38bdf8] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-white truncate">
                Access Pending Approval
              </h1>
              <p className="text-[11px] text-[#93b4d8] truncate">
                Signed in as {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-[#1c3557] border border-[#355a8c] rounded hover:bg-[#24436e] shrink-0"
          >
            <LogOut className="w-3 h-3" />
            Sign out
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-700">
          <p className="text-sm text-[#0a192f] leading-relaxed">
            Your account is registered and waiting for approval. If Engineer Mesgina sent you an
            <strong> access code</strong>, enter it below to unlock the app immediately.
          </p>

          {!user.emailVerified && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-amber-900">
              <span>Your email is not verified yet.</span>
              <button
                type="button"
                disabled={verifySent}
                onClick={handleSendVerify}
                className="px-2.5 py-1 font-medium bg-amber-700 text-white rounded hover:bg-amber-800 disabled:opacity-60"
              >
                {verifySent ? 'Verification sent' : 'Send verification email'}
              </button>
            </div>
          )}

          <form onSubmit={handleRedeemCode} className="space-y-2.5">
            <label className="block space-y-1">
              <span className="font-semibold text-[#0a192f] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#1d4ed8]" />
                Enter Access Code
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  maxLength={64}
                  placeholder="e.g. AXUM-7K4M-9P2Q"
                  className="flex-1 px-3 py-2 font-mono uppercase border border-[#b7c7db] rounded-md text-xs text-[#0a192f] bg-[#f8fafc] focus:bg-white focus:outline-none focus:border-[#1d4ed8]"
                />
                <button
                  type="submit"
                  disabled={codeBusy || accessCode.trim().length < 6}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1d4ed8] rounded-md hover:bg-[#1e40af] disabled:opacity-50 whitespace-nowrap"
                >
                  {codeBusy ? 'Checking...' : 'Unlock App'}
                </button>
              </div>
            </label>

            {codeError && (
              <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2">
                {codeError}
              </div>
            )}
            {codeSuccess && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
                {codeSuccess}
              </div>
            )}
          </form>

          <div className="p-3.5 bg-[#f4f7fb] border border-[#b7c7db] rounded-md space-y-1.5">
            <div className="font-semibold text-[#0a192f]">Need access or guidance?</div>
            <p className="text-[#334e6f] leading-relaxed">{appConfig.welcomeMessage}</p>
            {appConfig.contactNote && (
              <p className="font-medium text-[#1c3557]">{appConfig.contactNote}</p>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-500">
              Already approved by the admin?
            </span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0a192f] bg-white border border-[#9db3cc] rounded-md hover:bg-[#f2f6fb]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Check approval status
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
