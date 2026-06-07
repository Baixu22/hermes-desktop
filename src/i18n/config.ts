import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, isSupportedLanguage } from './languages'
import { loadStoredLanguage, saveStoredLanguage } from './storage'
import { getMergedResources, registerResourceApplier } from './user-overrides'

const resources = getMergedResources()

// Allow the user-override layer to push merged resources into i18next at
// runtime (e.g. when the user edits a translation in the in-app editor).
// This avoids a circular import between this module and `user-overrides`.
registerResourceApplier((language, bundle) => {
  i18n.addResourceBundle(language, 'translation', bundle, true, true)
})

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // We persist the language ourselves in loadStoredLanguage/saveStoredLanguage
    // and want the value applied synchronously below; skip the async detector
    // path so the first render already sees the right locale.
    detection: { caches: [] },
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false },
    lowerCaseLng: true,
    lng: loadStoredLanguage(),
    resources,
    returnNull: false,
    supportedLngs: SUPPORTED_LANGUAGES as unknown as string[]
  })
  .catch(() => {
    // init rarely fails in practice; swallow so the app still renders.
  })

// Safety net: i18next's `supportedLngs` will rewrite any unsupported language
// to the fallback. Clamp the resolved language back to one of ours before
// persisting so the storage key never contains a value we can't read back.
i18n.on('languageChanged', lng => {
  if (!isSupportedLanguage(lng)) {
    return
  }

  saveStoredLanguage(lng)
})

export default i18n
