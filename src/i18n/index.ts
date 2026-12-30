import * as SecureStore from 'expo-secure-store'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export const SUPPORTED_LANGUAGES = ['en', 'ar', 'ckb'] as const
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number]

const LANGUAGE_KEY = 'unifix-language'

import ar from './locales/ar'
import ckb from './locales/ckb'

i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: [...SUPPORTED_LANGUAGES],
  keySeparator: false,
  nsSeparator: false,
  resources: {
    en: { translation: {} },
    ar: { translation: ar },
    ckb: { translation: ckb },
  },
  interpolation: { escapeValue: false },
  returnNull: false,
})

export async function loadSavedLanguage(): Promise<AppLanguage> {
  try {
    const saved = await SecureStore.getItemAsync(LANGUAGE_KEY)
    if (saved && SUPPORTED_LANGUAGES.includes(saved as AppLanguage)) {
      await i18n.changeLanguage(saved)
      return saved as AppLanguage
    }
  } catch {
    // Keep English when secure storage is unavailable.
  }
  return 'en'
}

export async function setAppLanguage(language: AppLanguage): Promise<void> {
  await i18n.changeLanguage(language)
  try {
    await SecureStore.setItemAsync(LANGUAGE_KEY, language)
  } catch {
    // Language still changes for the current session.
  }
}

export function translateLiteral(value: string): string {
  return i18n.t(value, { defaultValue: value })
}

export default i18n
