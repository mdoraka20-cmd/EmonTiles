import React, { useState } from 'react';
import { AppUser, ShopConfig } from '../types';
import { StorageService } from '../services/storage';
import { useLanguage, LangToggleButton } from '../contexts/LanguageContext';
import {
  Lock,
  User,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  LogIn,
  Building2,
} from 'lucide-react';

interface LoginPageProps {
  shop: ShopConfig;
  users?: AppUser[];
  onLoginSuccess: (user: AppUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ shop, users: propUsers, onLoginSuccess }) => {
  const { tr } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const shopName = shop.name || 'ইমন টাইলস এন্ড স্যানিটারি';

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
      }, 400);
    }, 250);
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-rose-50 via-pink-50/75 to-white flex flex-col justify-between text-xs select-none">
      {/* Top Clean Shop Title Bar */}
      <header className="flex items-center justify-between px-6 py-3 bg-white/90 backdrop-blur-xs border-b border-pink-100 text-slate-700 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Building2 className="w-4 h-4 text-pink-600 shrink-0" />
          <span className="text-slate-900 font-bold text-sm truncate whitespace-nowrap">{shopName}</span>
        </div>
        <LangToggleButton variant="light" />
      </header>

      {/* Main Center Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-md w-full bg-white border border-pink-200/80 rounded-2xl shadow-xl shadow-pink-200/40 overflow-hidden text-slate-800">
          {/* Header Banner */}
          <div className="bg-linear-to-b from-pink-50/90 via-rose-50/50 to-white px-6 py-6 text-center border-b border-pink-100">
            <div className="inline-flex p-3.5 bg-pink-100/80 border border-pink-200 text-pink-600 rounded-xl mb-3">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight text-balance">
              {tr('লগিন প্যানেল · ইউজার লগিন', 'User Login Panel')}
            </h1>
            <p className="mt-1.5 text-sm text-pink-700 font-semibold">
              {shopName}
            </p>
          </div>

          {/* Form Body */}
          <div className="p-6 space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="font-medium text-xs">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="font-medium text-xs">{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-username" className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  {tr('ইউজারনেম (Username)', 'Username')}
                </label>
                <div className="relative">
                  <input
                    id="login-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={tr('আপনার ইউজারনেম দিন', 'Enter your username')}
                    autoComplete="username"
                    className="w-full pl-9 pr-3 py-3 bg-pink-50/35 border border-pink-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium text-sm focus:bg-white focus:border-pink-500 focus:outline-hidden focus:ring-2 focus:ring-pink-200 transition"
                  />
                  <User className="w-4 h-4 text-pink-400 absolute left-3 top-3.5 pointer-events-none" />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  {tr('পাসওয়ার্ড (Password)', 'Password')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tr('আপনার পাসওয়ার্ড দিন', 'Enter your password')}
                    autoComplete="current-password"
                    className="w-full pl-9 pr-11 py-3 bg-pink-50/35 border border-pink-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium font-mono text-sm focus:bg-white focus:border-pink-500 focus:outline-hidden focus:ring-2 focus:ring-pink-200 transition"
                  />
                  <KeyRound className="w-4 h-4 text-pink-400 absolute left-3 top-3.5 pointer-events-none" />
                  <button
                    type="button"
                    aria-label={
                      showPassword
                        ? tr('পাসওয়ার্ড লুকান', 'Hide password')
                        : tr('পাসওয়ার্ড দেখুন', 'Show password')
                    }
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2.5 p-1.5 text-slate-500 hover:text-pink-600 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-400 rounded-lg transition cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-6 bg-pink-600 hover:bg-pink-700 active:bg-pink-800 disabled:opacity-50 text-white font-bold rounded-xl shadow-md shadow-pink-300/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 cursor-pointer transition flex items-center justify-center gap-2 mt-2 text-sm min-h-[46px] whitespace-nowrap"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>{tr('লগিন করে প্রবেশ করুন', 'Sign In to Dashboard')}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer note */}
          <div className="bg-pink-50/50 px-6 py-3 border-t border-pink-100 text-center text-slate-600 text-[11px]">
            {tr(
              'প্রতিবার ব্রাউজার বন্ধ করে পুনরায় ওপেন করলে নিরাপত্তার জন্য নতুন করে লগিন করতে হবে।',
              'For security, you will need to sign in again when reopening the browser.'
            )}
          </div>
        </div>
      </main>

      {/* Bottom Footer */}
      <footer className="py-3 px-4 bg-white/85 border-t border-pink-100 text-slate-600 text-center text-[11px] leading-relaxed">
        {shopName} · {shop.address} · {tr('হেল্পলাইন:', 'Helpline:')} {shop.phones}
      </footer>
    </div>
  );
};
