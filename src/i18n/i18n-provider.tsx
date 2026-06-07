import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import { isSupportedLanguage, type SupportedLanguage } from './languages'
import { loadStoredLanguage } from './storage'

interface I18nProviderProps {
  children: ReactNode
}

/**
 * Syncs the i18next instance with the value persisted in localStorage on
 * mount. We read it directly here (rather than going through i18next's
 * LanguageDetector) so the very first render already shows the right
 * language — no flash of English content while detection runs.
 */
export function I18nProvider({ children }: I18nProviderProps) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const stored = loadStoredLanguage()

    if (isSupportedLanguage(stored)) {
      void import('i18next').then(({ default: i18next }) => {
        if (i18next.language !== stored) {
          void i18next.changeLanguage(stored)
        }

        setReady(true)
      })
    } else {
      setReady(true)
    }
  }, [])

  if (!ready) {
    return null
  }

  return <>{children}</>
}
