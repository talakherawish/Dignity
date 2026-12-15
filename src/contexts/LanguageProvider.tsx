import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { persistLanguage } from "@/lib/language-preference";
import { siteSettingsQuery } from "@/lib/queries";
import {
  LanguageContext,
  SITE_SETTINGS_KEY_MAP,
  translations,
  type Language,
  type LanguageContextValue,
  type TranslationKey,
} from "@/contexts/LanguageContext";

/**
 * Holds the reader's language for the whole site and resolves every label:
 * the Site Settings wording from Payload where an editor set one, otherwise
 * the built-in dictionary in LanguageContext. Read it with useLanguage.
 */
export function LanguageProvider({
  children,
  initialLanguage,
}: {
  children: React.ReactNode;
  /**
   * Resolved once in the root route's loader — from the reader's saved choice,
   * or their browser's preference on a first visit. It arrives already decided
   * so the server and the hydrating client agree on it; see
   * `lib/language-preference`.
   */
  initialLanguage: Language;
}) {
  const [lang, setLangState] = useState<Language>(initialLanguage);
  const dir = lang === "ar" ? "rtl" : "ltr";
  const isArabic = lang === "ar";
  // Fetched on the server by the root route's loader, so it is here from the
  // first render and the labels never switch from built-in text to the CMS's.
  const { data: overrides } = useQuery(siteSettingsQuery);

  // Every switch is remembered, so a reload keeps the reader where they were.
  const setLang = useCallback((next: Language) => {
    setLangState(next);
    persistLanguage(next);
  }, []);

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
    if (isArabic) {
      document.documentElement.classList.add("lang-ar");
    } else {
      document.documentElement.classList.remove("lang-ar");
    }
  }, [lang, dir, isArabic]);

  // Memoised together: every component below this provider consumes the
  // context, so a fresh `t` or a fresh value object on each render would
  // re-render the entire tree. Both only actually change when the language
  // switches or the Payload overrides change.
  const t = useCallback(
    (key: TranslationKey) => {
      const base = SITE_SETTINGS_KEY_MAP[key];
      if (base && overrides) {
        const value = overrides[isArabic ? `${base}Ar` : base];
        if (typeof value === "string" && value) return value;
      }
      return translations[lang][key];
    },
    [lang, isArabic, overrides],
  );

  const tOptional = useCallback(
    (key: TranslationKey) => {
      const base = SITE_SETTINGS_KEY_MAP[key];
      if (base && overrides) {
        const value = overrides[isArabic ? `${base}Ar` : base];
        return typeof value === "string" ? value.trim() : "";
      }
      return t(key);
    },
    [isArabic, overrides, t],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t, tOptional, dir, isArabic }),
    [lang, setLang, t, tOptional, dir, isArabic],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
