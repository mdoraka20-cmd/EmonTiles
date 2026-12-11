import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Languages } from 'lucide-react';

export type AppLanguage = 'bn' | 'en';

const LANG_STORAGE_KEY = 'demo_tiles_app_lang';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  isBn: boolean;
  isEn: boolean;
  tr: (bn: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'bn',
  setLang: () => {},
  toggleLang: () => {},
  isBn: true,
  isEn: false,
  tr: (bn) => bn,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') return saved;
    } catch {
      // ignore storage errors
    }
    return 'bn';
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const tr = useCallback(
    (bn: string, en: string) => (lang === 'bn' ? bn : en),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        isBn: lang === 'bn',
        isEn: lang === 'en',
        tr,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

interface LangToggleButtonProps {
  variant?: 'dark' | 'light';
  className?: string;
}

export const LangToggleButton: React.FC<LangToggleButtonProps> = ({
  variant = 'dark',
  className = '',
}) => {
  const { lang, setLang, tr } = useLanguage();

  if (variant === 'light') {
    return (
      <div
        role="group"
        aria-label={tr('ভাষা পরিবর্তন (বাংলা / ইংরেজি)', 'Switch Language (Bangla / English)')}
        className={`inline-flex items-center rounded-lg border border-pink-200 bg-pink-50/70 p-0.5 text-[11px] font-bold shadow-2xs ${className}`}
      >
        <Languages className="w-3.5 h-3.5 text-pink-600 mx-1.5 shrink-0" />
        <button
          type="button"
          onClick={() => setLang('bn')}
          className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
            lang === 'bn'
              ? 'bg-pink-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-pink-700'
          }`}
        >
          BN
        </button>
        <button
          type="button"
          onClick={() => setLang('en')}
          className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
            lang === 'en'
              ? 'bg-pink-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-pink-700'
          }`}
        >
          EN
        </button>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={tr('ভাষা পরিবর্তন (বাংলা / ইংরেজি)', 'Switch Language (Bangla / English)')}
      className={`inline-flex items-center rounded border border-slate-700 bg-slate-900 p-0.5 text-[10px] font-bold shrink-0 ${className}`}
      title={tr('বাংলা / English ভাষা পরিবর্তন করুন', 'Switch between Bangla & English')}
    >
      <Languages className="w-3 h-3 text-emerald-400 mx-1 shrink-0 hidden sm:inline" />
      <button
        type="button"
        onClick={() => setLang('bn')}
        className={`px-1.5 py-0.5 rounded-xs transition cursor-pointer ${
          lang === 'bn'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        BN
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-1.5 py-0.5 rounded-xs transition cursor-pointer ${
          lang === 'en'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        EN
      </button>
    </div>
  );
};
