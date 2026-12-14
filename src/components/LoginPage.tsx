import React, { useEffect, useState } from 'react';
import { AppUser, ShopConfig } from '../types';
import { StorageService } from '../services/storage';
import { useLanguage, LangToggleButton } from '../contexts/LanguageContext';
import {
  User,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  LogIn,
  Building2,
  ArrowRight,
} from 'lucide-react';

interface LoginPageProps {
  shop: ShopConfig;
  users?: AppUser[];
  onLoginSuccess: (user: AppUser) => void;
}

const REMEMBER_USER_KEY = 'emon_tiles_remembered_username_v1';

export const LoginPage: React.FC<LoginPageProps> = ({ shop, users: propUsers, onLoginSuccess }) => {
  const { tr } = useLanguage();
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_USER_KEY));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(true);
  const [isSplashFading, setIsSplashFading] = useState(false);
  const [splashProgress, setSplashProgress] = useState(false);

  const shopName = shop.name || 'ইমন টাইলস এন্ড স্যানিটারি';

  const dismissSplash = () => {
    setIsSplashFading(true);
    setTimeout(() => {
      setShowWelcomeSplash(false);
    }, 320);
  };

  useEffect(() => {
    const startRaf = requestAnimationFrame(() => setSplashProgress(true));
    const fadeTimer = setTimeout(() => {
      setIsSplashFading(true);
    }, 2100);
    const doneTimer = setTimeout(() => {
      setShowWelcomeSplash(false);
    }, 2450);

    return () => {
      cancelAnimationFrame(startRaf);
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsLoading(true);

    const trimmedUser = username.trim().toLowerCase();
    const trimmedPass = password.trim();
    const latestUsers = propUsers && propUsers.length > 0 ? propUsers : StorageService.getUsers();
    const foundUser = latestUsers.find(
      (u) =>
        u.username.trim().toLowerCase() === trimmedUser &&
        (u.password === password || u.password.trim() === trimmedPass)
    );

    setTimeout(() => {
      setIsLoading(false);
      if (!foundUser) {
        setErrorMsg(
          tr(
            'ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়। পুনরায় চেষ্টা করুন।',
            'Invalid username or password. Please try again.'
          )
        );
        return;
      }

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_USER_KEY, username.trim());
        } else {
          localStorage.removeItem(REMEMBER_USER_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      StorageService.setCurrentUser(foundUser);
      StorageService.setAuthSession(true);
      setSuccessMsg(
        tr(
          `স্বাগতম, ${foundUser.name}! ড্যাশবোর্ডে প্রবেশ করা হচ্ছে...`,
          `Welcome, ${foundUser.name}! Redirecting to dashboard...`
        )
      );
      setTimeout(() => {
        onLoginSuccess(foundUser);
      }, 350);
    }, 220);
  };

  if (showWelcomeSplash) {
    return (
      <div
        onClick={dismissSplash}
        className={`min-h-screen bg-[#111322] text-white flex flex-col items-center justify-center p-4 sm:p-8 select-none relative overflow-hidden cursor-pointer transition-opacity duration-300 ${
          isSplashFading ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Subtle Architectural Teal & Slate Grid Backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 35%, rgba(77, 149, 147, 0.24) 0%, rgba(17, 19, 34, 0) 62%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 44px 44px, 44px 44px',
          }}
        />

        {/* Language Toggle in Top Corner */}
        <div
          className="absolute top-4 right-5 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <LangToggleButton variant="dark" />
        </div>

        {/* Center Executive Welcome Card */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative z-10 max-w-lg w-full bg-[#171A2E]/95 border border-white/12 rounded-2xl p-8 sm:p-11 text-center shadow-2xl"
        >
          {/* Geometric OS Technology Emblem */}
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#5CA4A2] via-[#458D8B] to-[#2F6E6C] border border-white/25 shadow-lg flex items-center justify-center mb-6">
            <span className="font-mono font-black text-2xl tracking-tight text-white">OS</span>
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-300/90 mb-2">
            {shopName}
          </p>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance leading-snug">
            WELCOME TO OS TECHNOLOGY
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-sm mx-auto">
            {tr(
              'স্মার্ট ইনভয়েস, ডেলিভারি চালান ও স্টক ম্যানেজমেন্ট পোর্টালে আপনাকে স্বাগতম।',
              'Welcome to your smart invoice, challan & inventory management portal.'
            )}
          </p>

          {/* Smooth Progress Bar */}
          <div className="mt-7 space-y-2.5">
            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#5CA4A2] to-teal-300 rounded-full transition-transform duration-[2000ms] ease-out origin-left motion-reduce:transition-none"
                style={{ transform: splashProgress ? 'scaleX(1)' : 'scaleX(0.08)' }}
              />
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              {tr('লগিন প্যানেল চালু হচ্ছে...', 'Opening login panel...')}
            </p>
          </div>

          <button
            type="button"
            onClick={dismissSplash}
            className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#357A78] hover:bg-[#2B6664] text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>{tr('লগিন প্যানেলে প্রবেশ করুন', 'Continue to Login')}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative flex flex-col justify-between bg-white text-slate-800 select-none overflow-x-hidden">
      {/* Split Teal Left Backdrop matching reference */}
      <div
        className="hidden md:block fixed inset-y-0 left-0 w-1/2 bg-gradient-to-br from-[#5CA4A2] via-[#4C9492] to-[#3B817F] pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Subtle Utility Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-4 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900/90 md:bg-white/15 border border-slate-200 md:border-white/25 flex items-center justify-center shrink-0">
            {shop.logoUrl ? (
              <img src={shop.logoUrl} alt={shopName} className="w-full h-full rounded-lg object-cover" />
            ) : (
              <Building2 className="w-4 h-4 text-white" />
            )}
          </div>
          <span className="font-bold text-sm text-slate-900 md:text-white truncate whitespace-nowrap">
            {shopName}
          </span>
        </div>

        <LangToggleButton variant="light" />
      </header>

      {/* Main Split Portal Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="max-w-4xl w-full bg-white rounded-2xl shadow-2xl shadow-slate-900/15 border border-slate-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-2">
          {/* Left Teal Brand & Feature Panel */}
          <div className="bg-gradient-to-br from-[#5CA4A2] via-[#4D9593] to-[#387D7B] text-white p-8 sm:p-10 lg:p-12 flex flex-col justify-center relative overflow-hidden">
            <div
              className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -left-10 -bottom-14 w-36 h-36 rounded-full bg-black/5 pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 text-center md:text-left">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 border border-white/25 mb-5">
                <LogIn className="w-6 h-6 text-white" />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                {tr('স্টোর পোর্টাল', 'Member Portal')}
              </h1>
              <p className="mt-2.5 text-sm text-white/90 leading-relaxed max-w-sm mx-auto md:mx-0">
                {tr(
                  `${shopName}-এর বিল, চালান, স্টক ও বকেয়া হিসাব এক জায়গায় পরিচালনা করতে সাইন ইন করুন।`,
                  `Sign in to manage ${shopName} invoices, stock, challans, and accounts in one place.`
                )}
              </p>

              <ul className="mt-7 space-y-3 text-xs sm:text-sm text-white/95 text-left inline-block md:block">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                  <span>{tr('সুরক্ষিত ও ভূমিকা-ভিত্তিক লগিন', 'Secure sign-in & role access')}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                  <span>{tr('বিক্রয় চালান ও ডেলিভারি মনিটরিং', 'Orders, invoices & challans')}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                  <span>{tr('তাৎক্ষণিক স্টক ও বাকি লেজার', 'Real-time stock & customer ledger')}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right White Login Form Panel */}
          <div className="bg-white p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <div className="mb-6 text-center">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                {tr('লগিন করুন', 'Log in')}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {tr('আপনার অ্যাকাউন্টের তথ্য দিয়ে প্রবেশ করুন', 'Enter your credentials to continue')}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-center gap-2.5 text-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="font-medium">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2.5 text-xs"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="font-medium">{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-slate-700 font-semibold mb-1.5 text-xs"
                >
                  {tr('ইউজারনেম', 'Username')}
                </label>
                <div className="relative">
                  <input
                    id="login-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={tr('ইউজারনেম লিখুন', 'Enter your username')}
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 font-medium text-sm focus:border-[#387D7B] focus:outline-hidden focus:ring-2 focus:ring-[#387D7B]/20 transition"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-slate-700 font-semibold mb-1.5 text-xs"
                >
                  {tr('পাসওয়ার্ড', 'Password')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tr('পাসওয়ার্ড লিখুন', 'Enter your password')}
                    autoComplete="current-password"
                    className="w-full pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 font-medium font-mono text-sm focus:border-[#387D7B] focus:outline-hidden focus:ring-2 focus:ring-[#387D7B]/20 transition"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <button
                    type="button"
                    aria-label={
                      showPassword
                        ? tr('পাসওয়ার্ড লুকান', 'Hide password')
                        : tr('পাসওয়ার্ড দেখুন', 'Show password')
                    }
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2 p-1.5 text-slate-400 hover:text-[#387D7B] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#387D7B] rounded-md transition cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#387D7B] focus:ring-[#387D7B] cursor-pointer"
                  />
                  <span>{tr('মনে রাখুন', 'Remember me')}</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotHint((prev) => !prev)}
                  className="text-[#357A78] hover:text-[#285E5C] font-semibold cursor-pointer transition-colors"
                >
                  {tr('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?')}
                </button>
              </div>

              {showForgotHint && (
                <div className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-200 text-[11px] text-teal-900 leading-relaxed">
                  {tr(
                    `পাসওয়ার্ড রিসেট করতে প্রধান এডমিনের সাথে যোগাযোগ করুন (${shop.phones || 'Admin Panel'})।`,
                    `Please contact your store Admin to reset your password (${shop.phones || 'Admin Panel'}).`
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-6 bg-[#357A78] hover:bg-[#2B6664] active:bg-[#235452] disabled:opacity-50 text-white font-bold rounded-lg shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#357A78] focus-visible:ring-offset-2 cursor-pointer transition-colors flex items-center justify-center gap-2 mt-2 text-sm min-h-[44px] whitespace-nowrap"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>{tr('লগিন', 'Login')}</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-[11px] text-slate-500">
              {tr(
                'ব্রাউজার বন্ধ করলে নিরাপত্তার স্বার্থে পুনরায় লগিন করতে হবে।',
                'For security, sign-in is required whenever you reopen your browser.'
              )}
            </p>
          </div>
        </div>
      </main>

      {/* Subtle Bottom Footer */}
      <footer className="relative z-10 py-3.5 px-6 text-center text-[11px] text-slate-500">
        <span>
          © {new Date().getFullYear()} {shopName}
          {shop.address ? ` · ${shop.address}` : ''}
          {shop.phones ? ` · ${shop.phones}` : ''}
        </span>
      </footer>
    </div>
  );
};
