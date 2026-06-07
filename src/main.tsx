import './styles.css'

import { ThemeProvider as LobeThemeProvider } from '@lobehub/ui'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'

import App from './app'
import { ErrorBoundary } from './components/error-boundary'
import { HapticsProvider } from './components/haptics-provider'
import { I18nProvider } from './i18n'
import { installClipboardShim } from './lib/clipboard'
import {
  hermesCustomStylish,
  hermesCustomToken,
  LOBE_NEUTRAL_COLOR,
  LOBE_PRIMARY_COLOR,
} from './theme/lobe-theme'
import { ThemeProvider, useTheme } from './themes/context'

installClipboardShim()
// Initialize i18next synchronously at import time so the first paint
// already has access to translated strings; the provider below only
// reconciles any drift between stored preference and the current instance.
import './i18n/config'

// Dev-only: install __PERF_DRIVE__ + __PERF_PROBE__ on window so the
// scripts/ harnesses can drive a synthetic stream + record render cost.
// Tree-shaken out of production builds. (Uses MODE rather than DEV because
// our Vite setup currently bundles with PROD=true even in `vite dev`; see
// scripts/dev-no-hmr.mjs for the surrounding workarounds.)
if (import.meta.env.MODE !== 'production') {
  import('./app/chat/perf-probe')
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60_000
    }
  }
})

/**
 * Bridge component: reads the Hermes desktop theme mode and forwards it
 * to Lobe UI's ThemeProvider so antd-style components (Modal, Select,
 * Button, etc.) correctly adapt to dark mode.
 */
function LobeThemeBridge({ children }: { children: ReactNode }) {
  const { resolvedMode } = useTheme()

  return (
    <LobeThemeProvider
      customStylish={hermesCustomStylish}
      customTheme={{ neutralColor: LOBE_NEUTRAL_COLOR, primaryColor: LOBE_PRIMARY_COLOR }}
      customToken={hermesCustomToken}
      enableCustomFonts={false}
      enableGlobalStyle={false}
      themeMode={resolvedMode}
    >
      {children}
    </LobeThemeProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary label="root">
      <I18nProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <LobeThemeBridge>
              <HapticsProvider>
                <HashRouter>
                  <App />
                </HashRouter>
              </HapticsProvider>
            </LobeThemeBridge>
          </ThemeProvider>
        </QueryClientProvider>
      </I18nProvider>
    </ErrorBoundary>
  </StrictMode>
)
