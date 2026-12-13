import React, { useState } from 'react';
import { AppUser } from '../types';
import { StorageService } from '../services/storage';
import { Lock, User, KeyRound, Shield, CheckCircle2, AlertCircle, X, LogIn, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser;
  users?: AppUser[];
  onLoginSuccess: (user: AppUser) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users: propUsers,
  onLoginSuccess,
}) => {
  const { tr } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const users = propUsers && propUsers.length > 0 ? propUsers : StorageService.getUsers();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedUser = username.trim().toLowerCase();
    const trimmedPass = password.trim();
    const foundUser = users.find(
      (u) =>
        u.username.trim().toLowerCase() === trimmedUser &&
        (u.password === password || u.password.trim() === trimmedPass)
    );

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
    onLoginSuccess(foundUser);
    setSuccessMsg(tr(`স্বাগতম, ${foundUser.name}!`, `Welcome, ${foundUser.name}!`));
    setTimeout(() => {
      onClose();
    }, 500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Teal Portal Header matching LoginPage */}
        <div className="bg-gradient-to-r from-[#4D9593] to-[#357A78] px-5 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/15 border border-white/25 rounded-lg">
              <Lock className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">
                {tr('সিস্টেম লগিন ও ইউজার সুইচ', 'System Login & Switch User')}
              </h3>
              <p className="text-[11px] text-teal-50/90">
                {tr('সিকিউরিটি ও রোল পরিবর্তন', 'Account & Role Switcher')}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={tr('বন্ধ করুন', 'Close')}
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active User Summary Bar */}
        <div className="bg-slate-50 px-5 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-500 font-medium">{tr('বর্তমান লগিন:', 'Active User:')}</span>
            <span className="font-bold text-slate-900 inline-flex items-center gap-1.5 truncate">
              {currentUser.role === 'admin' ? (
                <Shield className="w-3.5 h-3.5 text-[#357A78] shrink-0" />
              ) : (
                <User className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              )}
              <span className="truncate">{currentUser.name}</span>
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[#357A78] uppercase tracking-wider shrink-0">
            {currentUser.role === 'admin' ? tr('এডমিন', 'Admin') : tr('স্টাফ', 'Staff')}
          </span>
        </div>

        {/* Form Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                {tr('ইউজারনেম', 'Username')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={tr('ইউজারনেম লিখুন', 'Enter username')}
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg focus:border-[#387D7B] focus:outline-hidden focus:ring-2 focus:ring-[#387D7B]/20 text-slate-900 font-medium transition"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                {tr('পাসওয়ার্ড', 'Password')}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr('পাসওয়ার্ড লিখুন', 'Enter password')}
                  className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg focus:border-[#387D7B] focus:outline-hidden focus:ring-2 focus:ring-[#387D7B]/20 text-slate-900 font-medium font-mono transition"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? tr('লুকান', 'Hide') : tr('দেখুন', 'Show')}
                  className="absolute right-2.5 top-2 p-1 text-slate-400 hover:text-[#357A78] cursor-pointer rounded"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-5 bg-[#357A78] hover:bg-[#2B6664] text-white font-bold rounded-lg shadow-xs cursor-pointer transition-colors flex items-center justify-center gap-2 mt-2 min-h-[42px] whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{tr('লগিন করুন', 'Login')}</span>
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-2.5 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg cursor-pointer transition whitespace-nowrap"
          >
            {tr('বন্ধ করুন', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
