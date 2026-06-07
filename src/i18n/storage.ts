import { storedString, persistString } from '@/lib/storage'

import { DEFAULT_LANGUAGE, isSupportedLanguage, LANGUAGE_STORAGE_KEY, type SupportedLanguage } from './languages'

export function loadStoredLanguage(): SupportedLanguage {
  const stored = storedString(LANGUAGE_STORAGE_KEY)

  if (isSupportedLanguage(stored)) {
    return stored
  }

  return DEFAULT_LANGUAGE
}

export function saveStoredLanguage(language: SupportedLanguage) {
  persistString(LANGUAGE_STORAGE_KEY, language)
}
