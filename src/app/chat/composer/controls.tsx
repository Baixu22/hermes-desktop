import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Tooltip } from '@/components/ui/tooltip'
import { useTranslation } from '@/i18n/use-translation'
import { triggerHaptic } from '@/lib/haptics'
import { AudioLines, Layers3, Loader2, Square } from '@/lib/icons'
import { cn } from '@/lib/utils'

import type { ConversationStatus } from './hooks/use-voice-conversation'
import type { ChatBarState, VoiceStatus } from './types'

export const ICON_BTN = 'size-(--composer-control-size) shrink-0 rounded-md'
export const GHOST_ICON_BTN = cn(
  ICON_BTN,
  'text-(--ui-text-tertiary) hover:bg-(--chrome-action-hover) hover:text-foreground'
)
// Send/voice-conversation primary: solid foreground-on-background circle
// (reads as black-on-white in light mode, white-on-black in dark mode) to
// match the reference composer's high-contrast CTA. Keeps the pill itself
// neutral and lets the action visually dominate the row.
export const PRIMARY_ICON_BTN = cn(
  'size-(--composer-control-primary-size,var(--composer-control-size)) shrink-0 rounded-full p-0',
  'bg-foreground text-background hover:bg-foreground/90',
  'disabled:bg-foreground/30 disabled:text-background disabled:opacity-100'
)

interface ConversationProps {
  active: boolean
  level: number
  muted: boolean
  status: ConversationStatus
  onEnd: () => void
  onStart: () => void
  onStopTurn: () => void
  onToggleMute: () => void
}

export function ComposerControls({
  busy,
  busyAction,
  canSubmit,
  conversation,
  disabled,
  hasComposerPayload,
  state,
  voiceStatus,
  onDictate
}: {
  busy: boolean
  busyAction: 'queue' | 'stop'
  canSubmit: boolean
  conversation: ConversationProps
  disabled: boolean
  hasComposerPayload: boolean
  state: ChatBarState
  voiceStatus: VoiceStatus
  onDictate: () => void
}) {
  const { t } = useTranslation()
  if (conversation.active) {
    return <ConversationPill {...conversation} disabled={disabled} />
  }

  const showVoicePrimary = !busy && !hasComposerPayload

  const sendAction = busy ? (busyAction === 'queue' ? 'queue' : 'stop') : 'send'
  const sendAria = t(`composer.controls.${sendAction}.aria`)
  const sendTitle = t(`composer.controls.${sendAction}.title`)

  return (
    <div className="ml-auto flex shrink-0 items-center gap-(--composer-control-gap)">
      <DictationButton disabled={disabled} onToggle={onDictate} state={state.voice} status={voiceStatus} />
      {showVoicePrimary ? (
        <Tooltip content={t('composer.controls.voice.startTitle')} side="top">
          <Button
            aria-label={t('composer.controls.voice.startAria')}
            className={PRIMARY_ICON_BTN}
            disabled={disabled}
            onClick={() => {
              triggerHaptic('open')
              conversation.onStart()
            }}
            size="icon"
            type="button"
          >
            <AudioLines size={17} />
          </Button>
        </Tooltip>
      ) : (
        <Tooltip content={sendTitle} side="top">
          <Button
            aria-label={sendAria}
            className={PRIMARY_ICON_BTN}
            disabled={disabled || !canSubmit}
            type="submit"
          >
          {busy ? (
            busyAction === 'queue' ? (
              <Layers3 size={16} />
            ) : (
              <span className="block size-3 rounded-[0.1875rem] bg-current" />
            )
          ) : (
            <Codicon name="arrow-up" size="1rem" />
          )}
          </Button>
        </Tooltip>
      )}
    </div>
  )
}

function ConversationPill({
  disabled,
  level,
  muted,
  onEnd,
  onStopTurn,
  onToggleMute,
  status
}: ConversationProps & { disabled: boolean }) {
  const { t } = useTranslation()
  const speaking = status === 'speaking'
  const listening = status === 'listening' && !muted

  const labelKey =
    status === 'speaking'
      ? 'speaking'
      : status === 'transcribing'
        ? 'transcribing'
        : status === 'thinking'
          ? 'thinking'
          : muted
            ? 'muted'
            : 'listening'
  const label = t(`composer.voice.status.${labelKey}`)

  const muteAria = muted
    ? t('composer.voice.mute.unmuteAria')
    : t('composer.voice.mute.muteAria')
  const muteTitle = muted
    ? t('composer.voice.mute.unmuteTitle')
    : t('composer.voice.mute.muteTitle')

  return (
    <div className="ml-auto flex shrink-0 items-center gap-(--composer-control-gap)">
      <Tooltip content={muteTitle} side="top">
        <Button
          aria-label={muteAria}
          aria-pressed={muted}
          className={cn(GHOST_ICON_BTN, 'p-0', muted && 'bg-muted text-muted-foreground')}
          disabled={disabled}
          onClick={() => {
            triggerHaptic('selection')
            onToggleMute()
          }}
          size="icon"
          type="button"
          variant="ghost"
        >
          <Codicon name={muted ? 'mic-off' : 'mic'} size="1rem" />
        </Button>
      </Tooltip>
      {listening && (
        <Tooltip content={t('composer.voice.stopTitle')} side="top">
          <Button
            aria-label={t('composer.voice.stopAria')}
            className="h-(--composer-control-size) shrink-0 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            disabled={disabled}
            onClick={() => {
              triggerHaptic('submit')
              onStopTurn()
            }}
            type="button"
            variant="ghost"
          >
            <Square className="fill-current" size={11} />
            <span>{t('composer.voice.stopLabel')}</span>
          </Button>
        </Tooltip>
      )}
      <Tooltip content={t('composer.voice.endTitle')} side="top">
        <Button
          aria-label={t('composer.voice.endAria')}
          className="h-(--composer-control-size) gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          disabled={disabled}
          onClick={() => {
            triggerHaptic('close')
            onEnd()
          }}
          type="button"
        >
          <ConversationIndicator level={level} listening={listening} speaking={speaking} />
          <span>{t('composer.voice.endLabel')}</span>
        </Button>
      </Tooltip>
      <span className="sr-only" role="status">
        {label}
      </span>
    </div>
  )
}

function ConversationIndicator({
  level,
  listening,
  speaking
}: {
  level: number
  listening: boolean
  speaking: boolean
}) {
  if (speaking) {
    return <Loader2 className="animate-spin" size={12} />
  }

  const bars = [0.55, 0.85, 1, 0.85, 0.55]
  const normalized = Math.max(0, Math.min(level, 1))

  return (
    <span aria-hidden="true" className="flex h-3 items-center gap-0.5">
      {bars.map((weight, index) => {
        const height = listening ? 0.3 + Math.min(0.7, normalized * weight) : 0.3

        return <span className="w-0.5 rounded-full bg-current" key={index} style={{ height: `${height * 100}%` }} />
      })}
    </span>
  )
}

function DictationButton({
  disabled,
  state,
  status,
  onToggle
}: {
  disabled: boolean
  state: ChatBarState['voice']
  status: VoiceStatus
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const active = state.active || status !== 'idle'

  const ariaKey =
    status === 'recording' ? 'recording' : status === 'transcribing' ? 'transcribing' : 'idle'
  const aria = t(`composer.dictation.aria.${ariaKey}`)
  const title = t(`composer.dictation.title.${ariaKey}`)

  return (
    <Tooltip content={title} side="top">
      <Button
        aria-label={aria}
        aria-pressed={active}
        className={cn(
          GHOST_ICON_BTN,
          'p-0',
          'data-[active=true]:bg-accent data-[active=true]:text-foreground',
          status === 'recording' && 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
          status === 'transcribing' && 'bg-primary/10 text-primary'
        )}
        data-active={active}
        disabled={disabled || !state.enabled || status === 'transcribing'}
        onClick={() => {
          triggerHaptic(active ? 'close' : 'open')
          onToggle()
        }}
        size="icon"
        type="button"
        variant="ghost"
      >
        {status === 'recording' ? (
          <Square className="fill-current" size={12} />
        ) : status === 'transcribing' ? (
          <Loader2 className="animate-spin" size={16} />
        ) : (
          <Codicon name="mic" size="1rem" />
        )}
      </Button>
    </Tooltip>
  )
}
