import type * as React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { PageLoader } from '@/components/page-loader'
import { StatusDot, type StatusTone } from '@/components/status-dot'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DisclosureCaret } from '@/components/ui/disclosure-caret'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Tooltip } from '@/components/ui/tooltip'
import {
  getMessagingPlatforms,
  type MessagingEnvVarInfo,
  type MessagingPlatformInfo,
  updateMessagingPlatform
} from '@/hermes'
import { useTranslation } from '@/i18n/use-translation'
import { AlertTriangle, ExternalLink, Save, Trash2 } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { notify, notifyError } from '@/store/notifications'

import { useRefreshHotkey } from '../hooks/use-refresh-hotkey'
import { useRouteEnumParam } from '../hooks/use-route-enum-param'
import { PageSearchShell } from '../page-search-shell'
import type { SetStatusbarItemGroup } from '../shell/statusbar-controls'

import { PlatformAvatar } from './platform-icon'

interface MessagingViewProps extends React.ComponentProps<'section'> {
  setStatusbarItemGroup?: SetStatusbarItemGroup
}

type EditMap = Record<string, Record<string, string>>

const STATE_LABELS: Record<string, string> = {
  connected: 'messaging.states.connected',
  connecting: 'messaging.states.connecting',
  disabled: 'messaging.states.disabled',
  fatal: 'messaging.states.fatal',
  gateway_stopped: 'messaging.states.gatewayStopped',
  not_configured: 'messaging.states.notConfigured',
  pending_restart: 'messaging.states.pendingRestart',
  retrying: 'messaging.states.retrying',
  startup_failed: 'messaging.states.startupFailed'
}

const TONE_VARIANT: Record<StatusTone, BadgeProps['variant']> = {
  good: 'default',
  muted: 'muted',
  warn: 'warn',
  bad: 'destructive'
}

const HINT_BY_STATE: Record<string, string> = {
  pending_restart: 'messaging.hints.pendingRestart',
  gateway_stopped: 'messaging.hints.gatewayStopped'
}

const stateLabel = (state: undefined | null | string, t: (key: string) => string) =>
  state ? (STATE_LABELS[state] ? t(STATE_LABELS[state]) : state.replace(/_/g, ' ')) : t('messaging.states.unknown')

function stateTone({ enabled, state }: MessagingPlatformInfo): StatusTone {
  if (!enabled) {
    return 'muted'
  }

  if (state === 'connected') {
    return 'good'
  }

  if (state === 'fatal' || state === 'startup_failed') {
    return 'bad'
  }

  return 'warn'
}

const trimEdits = (edits: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(edits)
      .map(([k, v]) => [k, v.trim()])
      .filter(([, v]) => v)
  )

const FIELD_COPY: Record<string, { advanced?: boolean; help?: string; helpKey?: string; label: string; labelKey?: string; placeholder?: string; placeholderKey?: string }> = {
  TELEGRAM_BOT_TOKEN: {
    label: 'Bot token',
    labelKey: 'messaging.fields.telegram.botToken.label',
    help: 'Create a bot with @BotFather, then paste the token it gives you.',
    helpKey: 'messaging.fields.telegram.botToken.help',
    placeholder: '123456:ABC...',
    placeholderKey: 'messaging.fields.telegram.botToken.placeholder'
  },
  TELEGRAM_ALLOWED_USERS: {
    label: 'Allowed Telegram user IDs',
    labelKey: 'messaging.fields.telegram.allowedUsers.label',
    help: 'Recommended. Comma-separated numeric IDs from @userinfobot. Without this, anyone can DM your bot.',
    helpKey: 'messaging.fields.telegram.allowedUsers.help'
  },
  TELEGRAM_PROXY: {
    label: 'Proxy URL',
    labelKey: 'messaging.fields.telegram.proxy.label',
    help: 'Only needed on networks where Telegram is blocked.',
    helpKey: 'messaging.fields.telegram.proxy.help',
    advanced: true
  },
  DISCORD_BOT_TOKEN: {
    label: 'Bot token',
    labelKey: 'messaging.fields.discord.botToken.label',
    help: 'Create an application in the Discord Developer Portal, add a bot, then paste its token.',
    helpKey: 'messaging.fields.discord.botToken.help'
  },
  DISCORD_ALLOWED_USERS: {
    label: 'Allowed Discord user IDs',
    labelKey: 'messaging.fields.discord.allowedUsers.label',
    help: 'Recommended. Comma-separated Discord user IDs.',
    helpKey: 'messaging.fields.discord.allowedUsers.help'
  },
  DISCORD_REPLY_TO_MODE: {
    label: 'Reply style',
    labelKey: 'messaging.fields.discord.replyToMode.label',
    help: 'first, all, or off.',
    helpKey: 'messaging.fields.discord.replyToMode.help',
    advanced: true
  },
  SLACK_BOT_TOKEN: {
    label: 'Slack bot token',
    labelKey: 'messaging.fields.slack.botToken.label',
    help: 'Starts with xoxb-. Found under OAuth & Permissions after installing your Slack app.',
    helpKey: 'messaging.fields.slack.botToken.help',
    placeholder: 'xoxb-...',
    placeholderKey: 'messaging.fields.slack.botToken.placeholder'
  },
  SLACK_APP_TOKEN: {
    label: 'Slack app token',
    labelKey: 'messaging.fields.slack.appToken.label',
    help: 'Starts with xapp-. Required for Socket Mode.',
    helpKey: 'messaging.fields.slack.appToken.help',
    placeholder: 'xapp-...',
    placeholderKey: 'messaging.fields.slack.appToken.placeholder'
  },
  SLACK_ALLOWED_USERS: {
    label: 'Allowed Slack user IDs',
    labelKey: 'messaging.fields.slack.allowedUsers.label',
    help: 'Recommended. Comma-separated Slack user IDs.',
    helpKey: 'messaging.fields.slack.allowedUsers.help'
  },
  MATTERMOST_URL: {
    label: 'Server URL',
    labelKey: 'messaging.fields.mattermost.url.label',
    placeholder: 'https://mattermost.example.com',
    placeholderKey: 'messaging.fields.mattermost.url.placeholder'
  },
  MATTERMOST_TOKEN: {
    label: 'Bot token',
    labelKey: 'messaging.fields.mattermost.token.label'
  },
  MATTERMOST_ALLOWED_USERS: {
    label: 'Allowed user IDs',
    labelKey: 'messaging.fields.mattermost.allowedUsers.label',
    help: 'Recommended. Comma-separated Mattermost user IDs.',
    helpKey: 'messaging.fields.mattermost.allowedUsers.help'
  },
  MATRIX_HOMESERVER: {
    label: 'Homeserver URL',
    labelKey: 'messaging.fields.matrix.homeserver.label',
    placeholder: 'https://matrix.org',
    placeholderKey: 'messaging.fields.matrix.homeserver.placeholder'
  },
  MATRIX_ACCESS_TOKEN: {
    label: 'Access token',
    labelKey: 'messaging.fields.matrix.accessToken.label'
  },
  MATRIX_USER_ID: {
    label: 'Bot user ID',
    labelKey: 'messaging.fields.matrix.userId.label',
    placeholder: '@hermes:example.org',
    placeholderKey: 'messaging.fields.matrix.userId.placeholder'
  },
  MATRIX_ALLOWED_USERS: {
    label: 'Allowed Matrix user IDs',
    labelKey: 'messaging.fields.matrix.allowedUsers.label',
    help: 'Recommended. Comma-separated user IDs in @user:server format.',
    helpKey: 'messaging.fields.matrix.allowedUsers.help'
  },
  SIGNAL_HTTP_URL: {
    label: 'Signal bridge URL',
    labelKey: 'messaging.fields.signal.httpUrl.label',
    placeholder: 'http://127.0.0.1:8080',
    placeholderKey: 'messaging.fields.signal.httpUrl.placeholder',
    help: 'URL of a running signal-cli REST bridge.',
    helpKey: 'messaging.fields.signal.httpUrl.help'
  },
  SIGNAL_ACCOUNT: {
    label: 'Phone number',
    labelKey: 'messaging.fields.signal.account.label',
    help: 'The number registered with your signal-cli bridge.',
    helpKey: 'messaging.fields.signal.account.help'
  },
  SIGNAL_ALLOWED_USERS: {
    label: 'Allowed Signal users',
    labelKey: 'messaging.fields.signal.allowedUsers.label',
    help: 'Recommended. Comma-separated Signal identifiers.',
    helpKey: 'messaging.fields.signal.allowedUsers.help'
  },
  WHATSAPP_ENABLED: {
    label: 'Enable WhatsApp bridge',
    labelKey: 'messaging.fields.whatsapp.enabled.label',
    help: 'Set automatically by the toggle below. Leave alone unless you know you need it.',
    helpKey: 'messaging.fields.whatsapp.enabled.help',
    advanced: true
  },
  WHATSAPP_MODE: {
    label: 'Bridge mode',
    labelKey: 'messaging.fields.whatsapp.mode.label',
    advanced: true
  },
  WHATSAPP_ALLOWED_USERS: {
    label: 'Allowed WhatsApp users',
    labelKey: 'messaging.fields.whatsapp.allowedUsers.label',
    help: 'Recommended. Comma-separated phone numbers or WhatsApp IDs.',
    helpKey: 'messaging.fields.whatsapp.allowedUsers.help'
  }
}

function fieldCopy(field: MessagingEnvVarInfo, t: (key: string, options?: Record<string, unknown>) => string) {
  const copy = FIELD_COPY[field.key] || {}

  return {
    label: (copy.labelKey ? t(copy.labelKey) : null) || copy.label || field.prompt || field.key,
    help: (copy.helpKey ? t(copy.helpKey) : null) || copy.help || field.description,
    placeholder: (copy.placeholderKey ? t(copy.placeholderKey) : null) || copy.placeholder || field.prompt,
    advanced: Boolean(copy.advanced || field.advanced)
  }
}

export function MessagingView({ setStatusbarItemGroup: _setStatusbarItemGroup, ...props }: MessagingViewProps) {
  const { t } = useTranslation()
  const [platforms, setPlatforms] = useState<MessagingPlatformInfo[] | null>(null)
  const [edits, setEdits] = useState<EditMap>({})
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const platformIds = useMemo(() => platforms?.map(p => p.id) ?? [], [platforms])
  const [selectedId, setSelectedId] = useRouteEnumParam('platform', platformIds, platformIds[0] ?? '')

  const refreshPlatforms = useCallback(async (silent = false) => {
    if (!silent) {
      setRefreshing(true)
    }

    try {
      const result = await getMessagingPlatforms()
      setPlatforms(result.platforms)
    } catch (err) {
      if (!silent) {
        notifyError(err, t('messaging.loadFailed'))
      }
    } finally {
      if (!silent) {
        setRefreshing(false)
      }
    }
  }, [t])

  useRefreshHotkey(() => void refreshPlatforms())

  useEffect(() => {
    void refreshPlatforms()
  }, [refreshPlatforms])

  // Auto-poll while the user is on the messaging page so connection status
  // updates without a manual "check" click. Pause when the tab is hidden.
  useEffect(() => {
    let cancelled = false

    function tick() {
      if (cancelled || document.hidden) {
        return
      }

      void refreshPlatforms(true)
    }

    const id = window.setInterval(tick, 6000)

    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [refreshPlatforms])

  const selected = useMemo(() => {
    if (!platforms) {
      return null
    }

    return platforms.find(platform => platform.id === selectedId) || platforms[0] || null
  }, [platforms, selectedId])

  const visiblePlatforms = useMemo(() => {
    if (!platforms) {
      return []
    }

    const q = query.trim().toLowerCase()

    if (!q) {
      return platforms
    }

    return platforms.filter(platform =>
      [platform.id, platform.name, platform.description, platform.state]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(q))
    )
  }, [platforms, query])

  async function handleToggle(platform: MessagingPlatformInfo, enabled: boolean) {
    setSaving(`enabled:${platform.id}`)

    try {
      await updateMessagingPlatform(platform.id, { enabled })
      setPlatforms(
        current =>
          current?.map(row =>
            row.id === platform.id
              ? {
                  ...row,
                  enabled,
                  state: enabled ? (row.configured ? 'pending_restart' : 'not_configured') : 'disabled'
                }
              : row
          ) ?? current
      )
      notify({
        kind: 'success',
        title: enabled ? t('messaging.platformEnabled', { name: platform.name }) : t('messaging.platformDisabled', { name: platform.name }),
        message: t('messaging.restartHint')
      })
    } catch (err) {
      notifyError(err, t('messaging.updateFailed', { name: platform.name }))
    } finally {
      setSaving(null)
    }
  }

  async function handleSave(platform: MessagingPlatformInfo) {
    const env = trimEdits(edits[platform.id] || {})

    if (Object.keys(env).length === 0) {
      return
    }

    setSaving(`env:${platform.id}`)

    try {
      await updateMessagingPlatform(platform.id, { env })
      setEdits(current => ({ ...current, [platform.id]: {} }))
      await refreshPlatforms()
      notify({
        kind: 'success',
        title: t('messaging.setupSaved', { name: platform.name }),
        message: t('messaging.setupSavedMessage')
      })
    } catch (err) {
      notifyError(err, t('messaging.saveFailed', { name: platform.name }))
    } finally {
      setSaving(null)
    }
  }

  async function handleClear(platform: MessagingPlatformInfo, key: string) {
    setSaving(`clear:${key}`)

    try {
      await updateMessagingPlatform(platform.id, { clear_env: [key] })
      setEdits(current => ({
        ...current,
        [platform.id]: {
          ...(current[platform.id] || {}),
          [key]: ''
        }
      }))
      await refreshPlatforms()
      notify({ kind: 'success', title: t('messaging.keyCleared', { key }), message: t('messaging.setupUpdated', { name: platform.name }) })
    } catch (err) {
      notifyError(err, t('messaging.clearFailed', { key }))
    } finally {
      setSaving(null)
    }
  }

  return (
    <PageSearchShell
      {...props}
      onSearchChange={setQuery}
      searchHidden={(platforms?.length ?? 0) === 0}
      searchPlaceholder={t('messaging.searchPlaceholder')}
      searchValue={query}
    >
      {!platforms ? (
        <PageLoader label={t('messaging.loading')} />
      ) : (
        <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <aside className="min-h-0 overflow-y-auto p-2">
            <ul className="space-y-1">
              {visiblePlatforms.map(platform => (
                <li key={platform.id}>
                  <PlatformRow
                    active={selected?.id === platform.id}
                    onSelect={() => setSelectedId(platform.id)}
                    platform={platform}
                  />
                </li>
              ))}
            </ul>
          </aside>

          <main className="min-h-0 overflow-hidden">
            {selected && (
              <PlatformDetail
                edits={edits[selected.id] || {}}
                onClear={key => void handleClear(selected, key)}
                onEdit={(key, value) =>
                  setEdits(current => ({
                    ...current,
                    [selected.id]: {
                      ...(current[selected.id] || {}),
                      [key]: value
                    }
                  }))
                }
                onSave={() => void handleSave(selected)}
                onToggle={enabled => void handleToggle(selected, enabled)}
                platform={selected}
                saving={saving}
              />
            )}
          </main>
        </div>
      )}
    </PageSearchShell>
  )
}

function PlatformRow({
  active,
  onSelect,
  platform
}: {
  active: boolean
  onSelect: () => void
  platform: MessagingPlatformInfo
}) {
  return (
    <button
      className={cn(
        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
        active
          ? 'bg-(--ui-row-active-background) text-foreground'
          : 'text-(--ui-text-secondary) hover:bg-(--ui-row-hover-background) hover:text-foreground'
      )}
      onClick={onSelect}
      type="button"
    >
      <PlatformAvatar platformId={platform.id} platformName={platform.name} />
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
        <span className="truncate text-[length:var(--conversation-text-font-size)] font-normal">{platform.name}</span>
        <StatusDot tone={stateTone(platform)} />
      </span>
    </button>
  )
}

function PlatformDetail({
  edits,
  onClear,
  onEdit,
  onSave,
  onToggle,
  platform,
  saving
}: {
  edits: Record<string, string>
  onClear: (key: string) => void
  onEdit: (key: string, value: string) => void
  onSave: () => void
  onToggle: (enabled: boolean) => void
  platform: MessagingPlatformInfo
  saving: string | null
}) {
  const { t } = useTranslation()
  const [showAdvanced, setShowAdvanced] = useState(false)

  const hasEdits = Object.keys(trimEdits(edits)).length > 0
  const requiredFields = platform.env_vars.filter(field => field.required)
  const optionalFields = platform.env_vars.filter(field => !field.required && !fieldCopy(field, t).advanced)
  const advancedFields = platform.env_vars.filter(field => !field.required && fieldCopy(field, t).advanced)
  const hiddenCount = advancedFields.length
  const isSavingEnv = saving === `env:${platform.id}`

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-5 px-5 py-4">
          <header className="flex items-start gap-3">
            <PlatformAvatar platformId={platform.id} platformName={platform.name} />
            <div className="min-w-0 flex-1">
              <h3 className="text-[0.9375rem] font-semibold tracking-tight">{platform.name}</h3>
              <p className="mt-1 text-[length:var(--conversation-caption-font-size)] leading-(--conversation-caption-line-height) text-(--ui-text-tertiary)">
                {platform.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatePill tone={stateTone(platform)}>{stateLabel(platform.state, t)}</StatePill>
                <SetupPill active={platform.configured}>
                  {platform.configured ? t('messaging.credentialsSet') : t('messaging.needsSetup')}
                </SetupPill>
                {!platform.gateway_running && <SetupPill active={false}>{t('messaging.states.gatewayStopped')}</SetupPill>}
              </div>
              <PlatformHint platform={platform} />
            </div>
          </header>

          {platform.error_message && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[length:var(--conversation-caption-font-size)] leading-(--conversation-caption-line-height) text-destructive">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{platform.error_message}</span>
            </div>
          )}

          <section>
            <SectionTitle>{t('messaging.sectionCredentials')}</SectionTitle>
            <p className="mt-1 text-[length:var(--conversation-caption-font-size)] leading-(--conversation-caption-line-height) text-(--ui-text-tertiary)">
              {introCopy(platform, t)}
            </p>
            <div className="mt-3">
              <Button asChild size="sm" variant="textStrong">
                <a href={platform.docs_url} rel="noreferrer" target="_blank">
                  {t('messaging.openSetupGuide')}
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </section>

          <section>
            <SectionTitle>{t('messaging.sectionRequired')}</SectionTitle>
            <div className="mt-3 space-y-4">
              {requiredFields.length > 0 ? (
                requiredFields.map(field => (
                  <MessagingField
                    edits={edits}
                    field={field}
                    key={field.key}
                    onClear={onClear}
                    onEdit={onEdit}
                    saving={saving}
                  />
                ))
              ) : (
                <p className="text-[length:var(--conversation-caption-font-size)] leading-(--conversation-caption-line-height) text-(--ui-text-tertiary)">
                  {t('messaging.requiredEmpty')}
                </p>
              )}
            </div>
          </section>

          {optionalFields.length > 0 && (
            <section>
              <SectionTitle>{t('messaging.sectionRecommended')}</SectionTitle>
              <div className="mt-3 space-y-4">
                {optionalFields.map(field => (
                  <MessagingField
                    edits={edits}
                    field={field}
                    key={field.key}
                    onClear={onClear}
                    onEdit={onEdit}
                    saving={saving}
                  />
                ))}
              </div>
            </section>
          )}

          {hiddenCount > 0 && (
            <section>
              <button
                className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
                onClick={() => setShowAdvanced(value => !value)}
                type="button"
              >
                <span>{t('messaging.advancedFields', { count: hiddenCount })}</span>
                <DisclosureCaret open={showAdvanced} size="0.875rem" />
              </button>
              {showAdvanced && (
                <div className="mt-3 space-y-4">
                  {advancedFields.map(field => (
                    <MessagingField
                      edits={edits}
                      field={field}
                      key={field.key}
                      onClear={onClear}
                      onEdit={onEdit}
                      saving={saving}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      <footer className="bg-(--ui-chat-surface-background) px-5 py-2.5">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
          <Switch
            aria-label={platform.enabled ? t('messaging.disable', { name: platform.name }) : t('messaging.enable', { name: platform.name })}
            checked={platform.enabled}
            disabled={saving === `enabled:${platform.id}`}
            onCheckedChange={onToggle}
            size="xs"
          />

          <div className="ml-auto flex items-center gap-2">
            {hasEdits && <span className="text-xs text-muted-foreground">{t('messaging.unsavedChanges')}</span>}
            <Button disabled={!hasEdits || isSavingEnv} onClick={onSave} size="sm">
              <Save />
              {isSavingEnv ? t('messaging.saving') : t('messaging.saveChanges')}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  )
}

const PLATFORM_INTRO_KEYS: Record<string, string> = {
  telegram: 'messaging.intros.telegram',
  discord: 'messaging.intros.discord',
  slack: 'messaging.intros.slack',
  mattermost: 'messaging.intros.mattermost',
  matrix: 'messaging.intros.matrix',
  signal: 'messaging.intros.signal',
  whatsapp: 'messaging.intros.whatsapp',
  bluebubbles: 'messaging.intros.bluebubbles',
  homeassistant: 'messaging.intros.homeassistant',
  email: 'messaging.intros.email',
  sms: 'messaging.intros.sms',
  dingtalk: 'messaging.intros.dingtalk',
  feishu: 'messaging.intros.feishu',
  wecom: 'messaging.intros.wecom',
  wecom_callback: 'messaging.intros.wecom_callback',
  weixin: 'messaging.intros.weixin',
  qqbot: 'messaging.intros.qqbot',
  api_server: 'messaging.intros.api_server',
  webhook: 'messaging.intros.webhook'
}

const introCopy = (platform: MessagingPlatformInfo, t: (key: string) => string) => {
  const key = PLATFORM_INTRO_KEYS[platform.id]
  return key ? t(key) : platform.description
}

function MessagingField({
  edits,
  field,
  onClear,
  onEdit,
  saving
}: {
  edits: Record<string, string>
  field: MessagingEnvVarInfo
  onClear: (key: string) => void
  onEdit: (key: string, value: string) => void
  saving: string | null
}) {
  const { t } = useTranslation()
  const copy = fieldCopy(field, t)

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-2">
        <label className="text-sm font-medium text-foreground" htmlFor={`messaging-field-${field.key}`}>
          {copy.label}
        </label>
        {field.is_set && <span className="text-[0.66rem] font-medium text-primary">{t('messaging.saved')}</span>}
      </div>
      <div className="flex items-center gap-2">
        <Input
          className="font-mono"
          id={`messaging-field-${field.key}`}
          onChange={event => onEdit(field.key, event.target.value)}
          placeholder={field.is_set ? field.redacted_value || t('messaging.replaceCurrentValue') : copy.placeholder}
          type={field.is_password ? 'password' : 'text'}
          value={edits[field.key] || ''}
        />
        {field.url && (
          <Tooltip content={t('messaging.openDocs')} side="top">
            <Button asChild size="icon-sm" variant="ghost">
              <a href={field.url} rel="noreferrer" target="_blank">
                <ExternalLink className="size-3.5" />
              </a>
            </Button>
          </Tooltip>
        )}
        {field.is_set && (
          <Tooltip content={t('messaging.clearField', { key: field.key })} side="top">
            <Button
              disabled={saving === `clear:${field.key}`}
              onClick={() => onClear(field.key)}
              size="icon-sm"
              variant="ghost"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </Tooltip>
        )}
      </div>
      {copy.help && <p className="text-xs leading-5 text-muted-foreground">{copy.help}</p>}
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</h4>
}

function PlatformHint({ platform }: { platform: MessagingPlatformInfo }) {
  const { t } = useTranslation()
  if (!platform.enabled || platform.state === 'connected') {
    return null
  }

  const hintKey = HINT_BY_STATE[platform.state || ''] || (platform.gateway_running ? null : HINT_BY_STATE.gateway_stopped)

  return hintKey ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{t(hintKey)}</p> : null
}

function StatePill({ children, tone }: { children: string; tone: StatusTone }) {
  return (
    <Badge variant={TONE_VARIANT[tone]}>
      <StatusDot tone={tone} />
      {children}
    </Badge>
  )
}

function SetupPill({ active, children }: { active: boolean; children: string }) {
  return <Badge variant={active ? 'default' : 'muted'}>{children}</Badge>
}
