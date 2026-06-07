import type { ReactNode } from 'react'

import { useTranslation } from '@/i18n/use-translation'

import { COMPLETION_DRAWER_CLASS } from './completion-drawer'

interface HelpEntry {
  descriptionKey: string
  key: string
  mono?: boolean
}

const COMMON_COMMANDS: HelpEntry[] = [
  { descriptionKey: 'composer.help.commands.help', key: '/help', mono: true },
  { descriptionKey: 'composer.help.commands.clear', key: '/clear', mono: true },
  { descriptionKey: 'composer.help.commands.resume', key: '/resume', mono: true },
  { descriptionKey: 'composer.help.commands.details', key: '/details', mono: true },
  { descriptionKey: 'composer.help.commands.copy', key: '/copy', mono: true },
  { descriptionKey: 'composer.help.commands.quit', key: '/quit', mono: true }
]

const HOTKEYS: HelpEntry[] = [
  { descriptionKey: 'composer.help.hotkeys.at', key: '@' },
  { descriptionKey: 'composer.help.hotkeys.slash', key: '/' },
  { descriptionKey: 'composer.help.hotkeys.question', key: '?' },
  { descriptionKey: 'composer.help.hotkeys.enter', key: 'Enter' },
  { descriptionKey: 'composer.help.hotkeys.cmdK', key: 'Cmd/Ctrl+K' },
  { descriptionKey: 'composer.help.hotkeys.cmdL', key: 'Cmd/Ctrl+L' },
  { descriptionKey: 'composer.help.hotkeys.esc', key: 'Esc' },
  { descriptionKey: 'composer.help.hotkeys.arrows', key: '↑ / ↓' }
]

export function HelpHint() {
  const { t } = useTranslation()
  return (
    <div className={COMPLETION_DRAWER_CLASS} data-slot="composer-completion-drawer" data-state="open" role="dialog">
      <Section title={t('composer.help.commonTitle')}>
        {COMMON_COMMANDS.map(entry => (
          <Row description={t(entry.descriptionKey)} key={entry.key} keyLabel={entry.key} mono />
        ))}
      </Section>

      <Section title={t('composer.help.hotkeysTitle')}>
        {HOTKEYS.map(entry => (
          <Row description={t(entry.descriptionKey)} key={entry.key} keyLabel={entry.key} mono={entry.mono} />
        ))}
      </Section>

      <p
        className="px-2.5 py-1 text-xs text-muted-foreground/80"
        dangerouslySetInnerHTML={{
          __html: t('composer.help.footer', {
            kbd: '<span class="font-mono text-foreground/80">/help</span>'
          })
        }}
      />
    </div>
  )
}

function Section({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="grid gap-0.5 pt-0.5">
      <p className="px-2.5 pb-0.5 pt-1 text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground/75">
        {title}
      </p>
      {children}
    </div>
  )
}

function Row({ description, keyLabel, mono = false }: { description: string; keyLabel: string; mono?: boolean }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2 rounded-md px-2.5 py-1 text-xs">
      <span
        className={
          mono ? 'shrink-0 truncate font-mono font-medium text-foreground/85' : 'shrink-0 truncate text-foreground/85'
        }
      >
        {keyLabel}
      </span>
      <span className="min-w-0 truncate text-muted-foreground/80">{description}</span>
    </div>
  )
}
