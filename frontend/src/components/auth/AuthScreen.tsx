import React, { useState } from 'react';
import {
  GraduationCap,
  Mail,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Server,
  HelpCircle,
  Compass,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const opportunitiesRedirect = () => new URL('/opportunities/', window.location.origin).href;

interface AuthScreenProps {
  onBypassDemo?: () => void;
  passwordReset?: boolean;
  recoverySession?: boolean;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBypassDemo, passwordReset, recoverySession }) => {
  const [mode, setMode] = useState<'password' | 'signup' | 'forgot'>('password');
  const isSignUp = mode === 'signup';
  const emailOnly = mode === 'forgot';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [showConfigHelp, setShowConfigHelp] = useState(false);

  function showEmailConfirmation() {
    setConfirmationEmail(email.trim());
    setPassword('');
    setShowPassword(false);
  }

  async function resendConfirmation() {
    if (!supabase || !confirmationEmail || loading) return;
    setLoading(true);
    setErrorMessage(null);
    setSuccessNotice(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: confirmationEmail,
        options: { emailRedirectTo: opportunitiesRedirect() },
      });
      if (error) throw error;
      setSuccessNotice('Check your inbox or spam folder for the latest confirmation email.');
    } catch {
      setErrorMessage('We couldn’t resend the confirmation email. Wait a minute and try again.');
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage(
        'Supabase is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.'
      );
      return;
    }

    if ((!passwordReset && !email.trim()) || (!emailOnly && !password)) {
      setErrorMessage(emailOnly ? 'Enter your email address.' : 'Enter your email and password.');
      return;
    }

    if (!emailOnly && password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      if (passwordReset) {
        if (!recoverySession) return;
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut({ scope: 'local' });
        window.location.replace(opportunitiesRedirect());
      } else if (emailOnly) {
        const redirectTo = new URL(opportunitiesRedirect());
        redirectTo.searchParams.set('reset-password', '1');
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo.href });
        if (error) throw error;
        setSuccessNotice('If the address is registered, check your inbox for a password reset link.');
      } else if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: opportunitiesRedirect(),
            data: {
              full_name: fullName.trim() || 'New Scholar',
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
        } else if (!data.session) {
          showEmailConfirmation();
        } else {
          setSuccessNotice('Account created successfully! Signing in...');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error?.code === 'email_not_confirmed') {
          showEmailConfirmation();
        } else if (error) {
          setErrorMessage(
            error.message === 'Invalid login credentials'
              ? 'Invalid email or password. Please verify your credentials or create a new account.'
              : error.message
          );
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'An unexpected authentication error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6">
      {/* Brand & Introduction */}
      <div className="w-full max-w-md text-center mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-xl shadow-indigo-950/80 mx-auto mb-3">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
          AORTA Career Hub
          <span className="text-[10px] font-semibold uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-1.5 py-0.5 rounded">
            v1.0
          </span>
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          Automatic Optimized Resume Tailoring & Addressing for students and early-career professionals in India.
        </p>
      </div>

      {/* Main Auth Card */}
      <div className="w-full max-w-md bg-slate-800/90 border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-sm">
        {/* Supabase Unconfigured Warning */}
        {!isSupabaseConfigured && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold text-amber-200">
              <Server className="w-4 h-4 text-amber-400 shrink-0" />
              Supabase Configuration Required
            </div>
            <p className="text-[11px] leading-relaxed text-amber-300/90">
              To authenticate real users and persist data, create <code className="bg-slate-900 px-1.5 py-0.5 rounded text-amber-200">frontend/.env.local</code> with your project URL and publishable key.
            </p>
            <div className="pt-1 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => setShowConfigHelp(!showConfigHelp)}
                className="text-indigo-400 hover:text-indigo-300 underline font-medium"
              >
                {showConfigHelp ? 'Hide Setup Steps' : 'View Setup Steps'}
              </button>
              {onBypassDemo && (
                <button
                  type="button"
                  onClick={onBypassDemo}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white font-medium bg-slate-700/60 px-2.5 py-1 rounded-lg"
                >
                  <Compass className="w-3 h-3" /> Explore Demo Mode
                </button>
              )}
            </div>
          </div>
        )}

        {/* Setup Help Collapse */}
        {showConfigHelp && (
          <div className="mb-6 p-4 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-300 text-xs space-y-2.5">
            <p className="font-semibold text-slate-100 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-indigo-400" />
              Quick Supabase Local Setup
            </p>
            <ol className="list-decimal pl-4 space-y-1.5 text-[11px] text-slate-400">
              <li>Open your project at <strong>supabase.com</strong> or start local Supabase.</li>
              <li>
                Create <code className="text-indigo-300">frontend/.env.local</code>:
                <pre className="bg-slate-950 p-2 rounded text-[10px] text-slate-300 mt-1 font-mono overflow-x-auto">
                  VITE_SUPABASE_URL=https://your-id.supabase.co{'\n'}
                  VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
                </pre>
              </li>
              <li>
                Execute the SQL migration from{' '}
                <code className="text-indigo-300">docs/migrations/001_initial_schema.sql</code> in the Supabase SQL Editor.
              </li>
              <li>Restart Vite: <code className="text-indigo-300">npm run dev</code>.</li>
            </ol>
          </div>
        )}

        {/* Tab Toggle: Sign In vs Sign Up */}
        {!confirmationEmail && !passwordReset && <div className="flex rounded-xl bg-slate-900/60 p-1 mb-6 border border-slate-700/60 text-xs font-medium">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMode('password');
              setErrorMessage(null);
              setSuccessNotice(null);
            }}
            className={`flex-1 py-2 rounded-lg transition-colors ${
              !isSignUp ? 'bg-indigo-600 text-white font-semibold shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMode('signup');
              setErrorMessage(null);
              setSuccessNotice(null);
            }}
            className={`flex-1 py-2 rounded-lg transition-colors ${
              isSignUp ? 'bg-indigo-600 text-white font-semibold shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>}

        {/* Feedback Notifications */}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span role="alert">{errorMessage}</span>
          </div>
        )}

        {successNotice && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span role="status">{successNotice}</span>
          </div>
        )}

        {confirmationEmail ? (
          <section className="space-y-4" aria-labelledby="confirm-email-title">
            <h2 id="confirm-email-title" className="text-base font-semibold">Check your email</h2>
            <p role="status" className="break-words text-sm text-slate-200">
              Open the AORTA confirmation link sent to <strong>{confirmationEmail}</strong> to verify your email and open Opportunities.
              If it hasn’t arrived, check your spam folder or request a new link.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm">
              <button type="button" disabled={loading} onClick={resendConfirmation} className="text-indigo-300 hover:underline">
                {loading ? 'Sending…' : 'Resend confirmation email'}
              </button>
              <button type="button" disabled={loading} onClick={() => {
                setConfirmationEmail(null);
                setMode('password');
                setErrorMessage(null);
                setSuccessNotice(null);
              }} className="text-slate-300 hover:underline">
                Back to sign in
              </button>
            </div>
          </section>
        ) : passwordReset && !recoverySession ? (
          <section className="space-y-4 text-sm">
            <h2 className="font-semibold">Request a new password reset link</h2>
            <p>This link is invalid or has expired. Open Sign In to request another link.</p>
            <a href="/opportunities/" className="text-indigo-300 hover:underline">Back to sign in</a>
          </section>
        ) : <>
        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {passwordReset && <h2 className="font-semibold">Set a new password</h2>}
          {emailOnly && <h2 className="font-semibold">Reset your password</h2>}
          {/* Full Name (Sign Up only) */}
          {isSignUp && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Iyer"
                  className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Email */}
          {!passwordReset && <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                autoComplete="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="candidate@example.ac.in"
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>}

          {/* Password */}
          {!emailOnly && <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1">{passwordReset ? 'New password' : 'Password'}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                autoComplete={isSignUp || passwordReset ? 'new-password' : 'current-password'}
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full text-xs pl-9 pr-10 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Minimum 6 characters</p>
          </div>}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 text-white transition-colors flex items-center justify-center gap-2 shadow-md shadow-indigo-950 mt-2"
          >
            {loading ? (
              <span className="inline-block animate-spin mr-1">⏳</span>
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {loading ? 'Please wait…' : passwordReset ? 'Save password' : emailOnly ? 'Send password reset link' : isSignUp ? 'Complete Registration' : 'Sign In to Workspace'}
          </button>
        </form>
        {!isSignUp && !passwordReset && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMode(emailOnly ? 'password' : 'forgot');
              setErrorMessage(null);
              setSuccessNotice(null);
            }}
            className="mt-4 text-xs text-indigo-300 hover:underline"
          >
            {emailOnly ? 'Back to sign in' : 'Forgot or need to set a password?'}
          </button>
        )}
        </>}
      </div>

      {/* Security Footer Notice */}
      <div className="mt-8 text-center text-xs text-slate-500 max-w-sm">
        <p>Protected by Supabase Auth with Row Level Security (RLS).</p>
        <p className="text-[11px] text-slate-600 mt-0.5">
          Credentials and sessions are handled securely; passwords are never logged.
        </p>
      </div>
    </div>
  );
};
