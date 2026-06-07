import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { isSupportedLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from './languages'

/**
 * Hook returning the active language plus a stable setter that clamps
 * unknown values and persists the choice to localStorage (handled by
 * the `languageChanged` event in config.ts).
 */
export function useLanguage(): readonly [SupportedLanguage, (lng: SupportedLanguage) => void] {
  const { i18n } = useTranslation()
  const resolved = i18n.resolvedLanguage ?? i18n.language ?? 'en'
  const current: SupportedLanguage = isSupportedLanguage(resolved)
    ? resolved
    : (SUPPORTED_LANGUAGES[0] as SupportedLanguage)

  const setLanguage = useCallback(
    (lng: SupportedLanguage) => {
      if (lng === i18n.resolvedLanguage || lng === i18n.language) {
        return
      }

      void i18n.changeLanguage(lng)
    },
    [i18n]
  )

  return [current, setLanguage] as const
}
