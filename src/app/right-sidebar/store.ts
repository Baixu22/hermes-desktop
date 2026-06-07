import { atom } from 'nanostores'

import { persistBoolean, storedBoolean } from '@/lib/storage'

export type RightSidebarTabId = 'files' | 'git' | 'terminal' | 'web'

const TAKEOVER_KEY = 'hermes.desktop.terminalTakeover'
const INLINE_TERMINAL_KEY = 'hermes.desktop.inlineTerminal'

export const $rightSidebarTab = atom<RightSidebarTabId>('files')
export const $terminalTakeover = atom(storedBoolean(TAKEOVER_KEY, false))
export const $inlineTerminal = atom(storedBoolean(INLINE_TERMINAL_KEY, false))

$terminalTakeover.subscribe(active => persistBoolean(TAKEOVER_KEY, active))
$inlineTerminal.subscribe(active => persistBoolean(INLINE_TERMINAL_KEY, active))

export const setRightSidebarTab = (tab: RightSidebarTabId) => $rightSidebarTab.set(tab)
export const setTerminalTakeover = (active: boolean) => $terminalTakeover.set(active)
export const setInlineTerminal = (active: boolean) => $inlineTerminal.set(active)
