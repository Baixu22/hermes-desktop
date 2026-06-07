import '@xterm/xterm/css/xterm.css'

import { useStore } from '@nanostores/react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Loader } from '@/components/ui/loader'
import { Tooltip } from '@/components/ui/tooltip'

import { SidebarPanelLabel } from '../../shell/sidebar-label'
import { $inlineTerminal, $terminalTakeover, setInlineTerminal, setTerminalTakeover } from '../store'

import { addSelectionShortcutLabel } from './selection'
import { useTerminalSession } from './use-terminal-session'

interface TerminalTabProps {
  cwd: string
  onAddSelectionToChat: (text: string, label?: string) => void
}

export function TerminalTab({ cwd, onAddSelectionToChat }: TerminalTabProps) {
  const { t } = useTranslation()
  const { addSelectionToChat, hostRef, selection, selectionStyle, shellName, status } = useTerminalSession({
    cwd,
    onAddSelectionToChat
  })

  const takeover = useStore($terminalTakeover)
  const label = takeover ? t('rightSidebar.terminal.returnToSplit') : t('rightSidebar.terminal.focusTerminal')

  const toggleTakeover = () => {
    // When returning from takeover, ensure the inline terminal is visible
    if (takeover) {
      setInlineTerminal(true)
    }
    setTerminalTakeover(!takeover)
  }

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-white/[0.06] px-2.5">
        <SidebarPanelLabel className="text-white/60!">{shellName}</SidebarPanelLabel>
        <div className="ml-auto flex items-center gap-0.5">
          <Tooltip content={label} side="top">
            <Button
              aria-label={label}
              className="size-6 rounded-md text-white/50 hover:bg-(--ui-control-hover-background) hover:text-white!"
              onClick={toggleTakeover}
              size="icon"
              type="button"
              variant="ghost"
            >
              <Codicon name={takeover ? 'screen-normal' : 'screen-full'} size="0.875rem" />
            </Button>
          </Tooltip>
          <Tooltip content={t('rightSidebar.terminal.close')} side="top">
            <Button
              aria-label={t('rightSidebar.terminal.close')}
              className="size-6 rounded-md text-white/50 hover:bg-red-600 hover:text-white!"
              onClick={() => setInlineTerminal(false)}
              size="icon"
              type="button"
              variant="ghost"
            >
              <Codicon name="x" size="0.875rem" />
            </Button>
          </Tooltip>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 bg-black p-2">
        {status === 'starting' && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            <Loader
              className="size-8 text-(--ui-text-tertiary)"
              pathSteps={180}
              strokeScale={0.68}
              type="spiral-search"
            />
          </div>
        )}
        {selection.trim() && (
          <div className="absolute z-50 flex items-center gap-1" style={selectionStyle ?? { right: 12, top: 8 }}>
            <Button
              className="h-6 rounded-md px-2 text-[0.68rem] shadow-md backdrop-blur-md"
              onClick={event => event.preventDefault()}
              onMouseDown={event => {
                event.preventDefault()
                event.stopPropagation()
                addSelectionToChat()
              }}
              type="button"
              variant="secondary"
            >
              {t('rightSidebar.terminal.addToChat')}
              <span className="ml-1 text-[0.6rem] text-(--ui-text-tertiary)">{addSelectionShortcutLabel()}</span>
            </Button>
          </div>
        )}
        {/* Outer div paints the dark inset; inner div is the xterm host so the
            canvas sizes to the *content* area and p-2 shows as terminal padding.
            Forcing screen/viewport bg avoids xterm's default black peeking
            through the unused pixels below the last full row. */}
        <div
          className="h-full min-h-0 overflow-hidden text-(--ui-text-secondary) [&_.xterm]:h-full [&_.xterm-screen]:bg-black! [&_.xterm-viewport]:bg-black!"
          ref={hostRef}
        />
      </div>
    </div>
  )
}
