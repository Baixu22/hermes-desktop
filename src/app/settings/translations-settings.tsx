import { IconDownload, IconLanguage, IconUpload } from '@tabler/icons-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/tooltip'
import {
  clearStaleOverrideKeys,
  exportUserOverrides,
  getStaleOverrideKeys,
  importUserOverrides,
  listUserOverrides,
  remapUserOverride,
  removeUserOverride,
  setUserOverride
} from '@/i18n'
import { useTranslation } from '@/i18n/use-translation'
import { triggerHaptic } from '@/lib/haptics'
import { Globe, Loader2, Search, Trash2 } from '@/lib/icons'
import { notify, notifyError } from '@/store/notifications'

import { EmptyState, ListRow, SectionHeading, SettingsContent } from './primitives'

type Language = 'en' | 'zh'

interface OverrideRow {
  key: string
  value: string
}

function parseStale(stale: string[]): Array<{ language: Language; key: string }> {
  return stale
    .map(item => {
      const [language, ...rest] = item.split(':')
      if (language !== 'en' && language !== 'zh') {
        return null
      }
      return { language, key: rest.join(':') }
    })
    .filter((item): item is { language: Language; key: string } => item !== null)
}

export function TranslationsSettings() {
  const { t } = useTranslation()
  const [language, setLanguage] = useState<Language>('zh')
  const [filter, setFilter] = useState('')
  const [overrides, setOverrides] = useState<OverrideRow[]>(() => listUserOverrides('zh'))
  const [stale, setStale] = useState<string[]>(() => getStaleOverrideKeys())
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null)
  const [adding, setAdding] = useState(false)
  const [draftKey, setDraftKey] = useState('')
  const [draftValue, setDraftValue] = useState('')
  const [busy, setBusy] = useState(false)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  const refresh = useCallback(() => {
    setOverrides(listUserOverrides(language))
    setStale(getStaleOverrideKeys())
  }, [language])

  const switchLanguage = useCallback(
    (next: Language) => {
      setLanguage(next)
      setOverrides(listUserOverrides(next))
      setEditing(null)
      setAdding(false)
      setDraftKey('')
      setDraftValue('')
    },
    []
  )

  const filtered = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    if (!needle) {
      return overrides
    }
    return overrides.filter(
      row => row.key.toLowerCase().includes(needle) || row.value.toLowerCase().includes(needle)
    )
  }, [filter, overrides])

  const startEdit = useCallback((row: OverrideRow) => {
    setEditing({ key: row.key, value: row.value })
    setAdding(false)
  }, [])

  const cancelEdit = useCallback(() => {
    setEditing(null)
  }, [])

  const saveEdit = useCallback(() => {
    if (!editing) {
      return
    }
    setBusy(true)
    try {
      // Re-key first if the user changed the path
      if (editing.key.trim()) {
        setUserOverride(language, editing.key.trim(), editing.value)
      }
      triggerHaptic('success')
      setEditing(null)
      refresh()
    } catch (err) {
      notifyError(err, t('settings.translations.saveFailed'))
    } finally {
      setBusy(false)
    }
  }, [editing, language, refresh, t])

  const removeRow = useCallback(
    (key: string) => {
      try {
        removeUserOverride(language, key)
        triggerHaptic('success')
        refresh()
      } catch (err) {
        notifyError(err, t('settings.translations.removeFailed'))
      }
    },
    [language, refresh, t]
  )

  const startAdd = useCallback(() => {
    setAdding(true)
    setEditing(null)
    setDraftKey('')
    setDraftValue('')
  }, [])

  const commitAdd = useCallback(() => {
    const key = draftKey.trim()
    const value = draftValue.trim()
    if (!key || !value) {
      notify({ kind: 'warning', message: t('settings.translations.keyAndValueRequired') })
      return
    }
    setBusy(true)
    try {
      setUserOverride(language, key, value)
      triggerHaptic('success')
      setAdding(false)
      setDraftKey('')
      setDraftValue('')
      refresh()
    } catch (err) {
      notifyError(err, t('settings.translations.saveFailed'))
    } finally {
      setBusy(false)
    }
  }, [draftKey, draftValue, language, refresh, t])

  const remapStale = useCallback(
    (staleKey: string, newKey: string) => {
      const trimmed = newKey.trim()
      if (!trimmed) {
        return
      }
      const ok = remapUserOverride(language, staleKey, trimmed)
      if (ok) {
        triggerHaptic('success')
        notify({ kind: 'success', message: t('settings.translations.remapSuccess', { from: staleKey, to: trimmed }) })
      } else {
        notify({ kind: 'warning', message: t('settings.translations.remapMissing', { key: staleKey }) })
      }
      refresh()
    },
    [language, refresh, t]
  )

  const discardStale = useCallback(() => {
    clearStaleOverrideKeys()
    setStale([])
    triggerHaptic('success')
    notify({ kind: 'success', message: t('settings.translations.staleCleared') })
  }, [t])

  const handleExport = useCallback(() => {
    try {
      const payload = exportUserOverrides()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `hermes-translations-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      triggerHaptic('success')
    } catch (err) {
      notifyError(err, t('settings.translations.exportFailed'))
    }
  }, [t])

  const handleImport = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) {
        return
      }
      setBusy(true)
      try {
        const text = await file.text()
        const parsed = JSON.parse(text) as unknown
        const count = importUserOverrides(parsed)
        triggerHaptic('success')
        notify({ kind: 'success', message: t('settings.translations.importSuccess', { count }) })
        refresh()
      } catch (err) {
        notifyError(err, t('settings.translations.importFailed'))
      } finally {
        setBusy(false)
      }
    },
    [refresh, t]
  )

  const staleForLanguage = useMemo(
    () => parseStale(stale).filter(item => item.language === language),
    [language, stale]
  )

  return (
    <SettingsContent>
      <div className="flex flex-col items-center gap-3 pt-6 pb-2 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Globe className="size-8" />
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{t('settings.translations.title')}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t('settings.translations.subtitle')}</p>
        </div>
      </div>

      <div className="mx-auto mt-4 w-full max-w-3xl">
        <SectionHeading icon={IconLanguage} title={t('settings.translations.sectionLanguage')} />
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-border/70 bg-muted/20 p-1.5">
          <LanguagePill
            active={language === 'zh'}
            label={t('settings.translations.chinese')}
            onClick={() => switchLanguage('zh')}
          />
          <LanguagePill
            active={language === 'en'}
            label={t('settings.translations.english')}
            onClick={() => switchLanguage('en')}
          />
          <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>{t('settings.translations.count', { count: overrides.length })}</span>
          </div>
        </div>

        {staleForLanguage.length > 0 && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-300">
              {t('settings.translations.staleTitle', { count: staleForLanguage.length })}
            </p>
            <p className="mt-1 text-xs text-amber-700/80 dark:text-amber-300/80">
              {t('settings.translations.staleBody')}
            </p>
            <ul className="mt-2 grid gap-1.5 text-xs">
              {staleForLanguage.map(item => (
                <StaleRow
                  key={`${item.language}:${item.key}`}
                  keyPath={item.key}
                  onRemap={newKey => remapStale(item.key, newKey)}
                />
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <Button onClick={discardStale} size="sm" variant="textStrong">
                {t('settings.translations.staleDismiss')}
              </Button>
            </div>
          </div>
        )}

        <SectionHeading icon={Search} title={t('settings.translations.sectionOverrides')} />
        <div className="mb-3 flex items-center gap-2">
          <Input
            className="h-9"
            onChange={event => setFilter(event.target.value)}
            placeholder={t('settings.translations.filterPlaceholder')}
            value={filter}
          />
          <Button disabled={busy} onClick={startAdd} size="sm">
            {t('settings.translations.addOverride')}
          </Button>
        </div>

        {adding && (
          <div className="mb-3 grid gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3">
            <Input
              className="h-9 font-mono text-xs"
              onChange={event => setDraftKey(event.target.value)}
              placeholder={t('settings.translations.keyPlaceholder')}
              value={draftKey}
            />
            <Input
              className="h-9"
              onChange={event => setDraftValue(event.target.value)}
              placeholder={t('settings.translations.valuePlaceholder')}
              value={draftValue}
            />
            <div className="flex items-center gap-2">
              <Button disabled={busy} onClick={commitAdd} size="sm">
                {t('common.save')}
              </Button>
              <Button onClick={() => setAdding(false)} size="sm" variant="text">
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            description={t('settings.translations.emptyDescription')}
            title={t('settings.translations.emptyTitle')}
          />
        ) : (
          <div className="divide-y divide-border/60 rounded-xl border border-border/60">
            {filtered.map(row =>
              editing && editing.key === row.key ? (
                <EditRow
                  busy={busy}
                  draft={editing}
                  key={row.key}
                  onCancel={cancelEdit}
                  onChange={setEditing}
                  onSave={saveEdit}
                />
              ) : (
                <OverrideRowView
                  key={row.key}
                  onEdit={() => startEdit(row)}
                  onRemove={() => removeRow(row.key)}
                  row={row}
                />
              )
            )}
          </div>
        )}

        <SectionHeading icon={IconDownload} title={t('settings.translations.sectionBackup')} />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Button onClick={handleExport} size="sm" variant="outline">
            <IconDownload className="size-3.5" />
            {t('settings.translations.export')}
          </Button>
          <Button
            onClick={() => importInputRef.current?.click()}
            size="sm"
            variant="outline"
          >
            <IconUpload className="size-3.5" />
            {t('settings.translations.import')}
          </Button>
          <input
            accept="application/json"
            className="hidden"
            onChange={event => void handleImport(event)}
            ref={importInputRef}
            type="file"
          />
          {busy && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
          <span className="ml-auto text-xs text-muted-foreground">{t('settings.translations.backupHint')}</span>
        </div>

        <ListRow
          description={t('settings.translations.storageDescription')}
          title={t('settings.translations.storageTitle')}
        />
      </div>
    </SettingsContent>
  )
}

function LanguagePill({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/50'
      }`}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  )
}

function OverrideRowView({ row, onEdit, onRemove }: { row: OverrideRow; onEdit: () => void; onRemove: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-center gap-3 px-4 py-3 text-sm">
      <Tooltip content={row.key} side="top">
        <code className="truncate font-mono text-xs text-muted-foreground">
          {row.key}
        </code>
      </Tooltip>
      <Tooltip content={row.value} side="top">
        <span className="truncate text-foreground">
          {row.value}
        </span>
      </Tooltip>
      <div className="flex items-center gap-1">
        <Button onClick={onEdit} size="sm" variant="text">
          {t('common.edit')}
        </Button>
        <Button aria-label={t('settings.translations.removeOverride')} onClick={onRemove} size="sm" variant="text">
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}

function EditRow({
  draft,
  onChange,
  onSave,
  onCancel,
  busy
}: {
  draft: { key: string; value: string }
  onChange: (next: { key: string; value: string }) => void
  onSave: () => void
  onCancel: () => void
  busy: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-center gap-3 bg-primary/5 px-4 py-3 text-sm">
      <Input
        className="h-8 font-mono text-xs"
        onChange={event => onChange({ ...draft, key: event.target.value })}
        value={draft.key}
      />
      <Input
        className="h-8"
        onChange={event => onChange({ ...draft, value: event.target.value })}
        value={draft.value}
      />
      <div className="flex items-center gap-1">
        <Button disabled={busy} onClick={onSave} size="sm">
          {t('common.save')}
        </Button>
        <Button onClick={onCancel} size="sm" variant="text">
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

function StaleRow({ keyPath, onRemap }: { keyPath: string; onRemap: (newKey: string) => void }) {
  const { t } = useTranslation()
  const [target, setTarget] = useState(keyPath)
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-2">
      <Tooltip content={keyPath} side="top">
        <code className="truncate font-mono text-amber-700 dark:text-amber-300">
          {keyPath}
        </code>
      </Tooltip>
      <Input
        className="h-7 text-xs"
        onChange={event => setTarget(event.target.value)}
        value={target}
      />
      <Button onClick={() => onRemap(target)} size="sm" variant="textStrong">
        {t('settings.translations.remap')}
      </Button>
    </li>
  )
}
