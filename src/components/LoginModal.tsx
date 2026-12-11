import React, { useState } from 'react';
import { AppUser } from '../types';
import { StorageService } from '../services/storage';
import { Lock, User, KeyRound, Shield, CheckCircle2, AlertCircle, X, LogIn } from 'lucide-react';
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
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-pink-950/25 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl shadow-pink-200/50 max-w-md w-full border border-pink-200 overflow-hidden text-xs">
        {/* Pink & Light Header */}
        <div className="bg-linear-to-r from-pink-50 via-rose-50 to-white px-5 py-3.5 flex items-center justify-between border-b border-pink-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-pink-600 rounded-lg shadow-xs">
              <Lock className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {tr('সিস্টেম লগিন ও ইউজার সুইচ', 'System Login & Switch User')}
              </h3>
              <p className="text-[11px] text-pink-700 font-medium">
                {tr('সিকিউরিটি ও রোল পরিবর্তন', 'Inventory & Billing Security Login')}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={tr('বন্ধ করুন', 'Close')}
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-pink-700 rounded-lg hover:bg-pink-100/70 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current Active User Status */}
        <div className="bg-pink-50/50 px-5 py-2.5 border-b border-pink-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-slate-600 font-medium">{tr('বর্তমান লগিন:', 'Active User:')}</span>
            <span className="font-bold text-slate-900 flex items-center gap-1">
              {currentUser.role === 'admin' ? (
                <Shield className="w-3.5 h-3.5 text-pink-600" />
              ) : (
                <User className="w-3.5 h-3.5 text-rose-600" />
              )}
              {currentUser.name}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-pink-700 uppercase tracking-wider">
            {currentUser.role === 'admin' ? tr('এডমিন', 'Admin') : tr('স্টাফ', 'Staff')}
          </span>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                {tr('ইউজারনেম (Username):', 'Username:')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={tr('আপনার ইউজারনেম দিন', 'Enter username')}
                  className="w-full pl-9 pr-3 py-2.5 bg-pink-50/35 border border-pink-200 rounded-xl focus:border-pink-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-200 text-slate-900 font-medium transition"
                />
                <User className="w-4 h-4 text-pink-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                {tr('পাসওয়ার্ড (Password):', 'Password:')}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr('আপনার পাসওয়ার্ড দিন', 'Enter password')}
                  className="w-full pl-9 pr-3 py-2.5 bg-pink-50/35 border border-pink-200 rounded-xl focus:border-pink-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-pink-200 text-slate-900 font-medium font-mono transition"
                />
                <KeyRound className="w-4 h-4 text-pink-400 absolute left-3 top-3" />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-5 bg-pink-600 hover:bg-pink-700 text-white font-bold rounded-xl shadow-md shadow-pink-200 cursor-pointer transition flex items-center justify-center gap-2 mt-2 min-h-[42px] whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              {tr('লগিন করুন (Sign In)', 'Sign In')}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="bg-pink-50/40 px-5 py-2.5 border-t border-pink-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-pink-200 hover:bg-pink-50 text-slate-700 font-semibold rounded-lg cursor-pointer transition whitespace-nowrap"
          >
            {tr('বন্ধ করুন', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
