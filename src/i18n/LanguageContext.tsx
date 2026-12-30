import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  LANGUAGE_KEY,
  TRANSLATIONS,
  type Language,
  type TranslationDict,
} from './translations';

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: TRANSLATIONS.en,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return window.localStorage.getItem(LANGUAGE_KEY) === 'zh-HK' ? 'zh-HK' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    const t = TRANSLATIONS[lang];
    document.documentElement.lang = lang === 'zh-HK' ? 'zh-Hant-HK' : 'en';
    document.title = t.documentTitle;
    try {
      window.localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // ignore preference write error
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang: () => setLang((prev) => (prev === 'en' ? 'zh-HK' : 'en')),
      t: TRANSLATIONS[lang],
    }),
    [lang],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
};

// oxlint-disable-next-line react/only-export-components
export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
