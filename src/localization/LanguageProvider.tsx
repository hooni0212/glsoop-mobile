import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";

import { logger } from "@/lib/logger";
import { messages, type AppLanguage } from "./messages";

const STORAGE_KEY = "glsoop:app-language";
// English is available in development until the remaining flows are localized.
export const languagePreviewEnabled = __DEV__;

type LanguageContextValue = {
  language: AppLanguage;
  ready: boolean;
  setLanguage: (language: AppLanguage) => void;
  copy: (typeof messages)[AppLanguage];
};

const LanguageContext = React.createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: React.PropsWithChildren) {
  const [language, updateLanguage] = React.useState<AppLanguage>("ko");
  const [ready, setReady] = React.useState(!languagePreviewEnabled);
  const pendingWrite = React.useRef(Promise.resolve());

  React.useEffect(() => {
    if (!languagePreviewEnabled) return;
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (mounted && stored === "en") updateLanguage(stored);
      })
      .catch((error) => logger.warn("[language] could not read app language", { error }))
      .finally(() => {
        if (mounted) setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (ready && typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language, ready]);

  const setLanguage = React.useCallback((next: AppLanguage) => {
    if (!languagePreviewEnabled) return;
    updateLanguage(next);
    // Preserve the latest choice even if a user switches twice before storage finishes.
    pendingWrite.current = pendingWrite.current
      .then(() => AsyncStorage.setItem(STORAGE_KEY, next))
      .catch((error) => logger.warn("[language] could not save app language", { error }));
  }, []);

  const value = React.useMemo(() => ({
    language,
    ready,
    setLanguage,
    copy: messages[language],
  }), [language, ready, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useAppLanguage() {
  const value = React.useContext(LanguageContext);
  if (!value) throw new Error("useAppLanguage requires LanguageProvider");
  return value;
}
