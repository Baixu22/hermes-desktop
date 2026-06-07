import { FormModal } from '@lobehub/ui'
import { useStore } from '@nanostores/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Codicon } from '@/components/ui/codicon'
import { SearchField } from '@/components/ui/search-field'
import { searchSessions, type SessionInfo, type SessionSearchResult } from '@/hermes'
import { sessionTitle } from '@/lib/chat-runtime'
import { cn } from '@/lib/utils'
import { $sessions } from '@/store/session'

interface SessionSearchModalProps {
  open: boolean
  onClose: () => void
  onResumeSession: (sessionId: string) => void
}

function searchResultToSession(result: SessionSearchResult): SessionInfo {
  const ts = result.session_started ?? Date.now() / 1000

  return {
    archived: false,
    cwd: null,
    ended_at: null,
    id: result.session_id,
    _lineage_root_id: result.lineage_root ?? null,
    input_tokens: 0,
    is_active: false,
    last_active: ts,
    message_count: 0,
    model: result.model ?? null,
    output_tokens: 0,
    preview: result.snippet?.trim() || null,
    source: result.source ?? null,
    started_at: ts,
    title: null,
    tool_call_count: 0
  }
}

const TIME_UNITS: [number, string][] = [
  [86_400_000, 'common.timeAgo.day'],
  [3_600_000, 'common.timeAgo.hour'],
  [60_000, 'common.timeAgo.minute'],
  [1_000, 'common.timeAgo.second']
]

function timeAgo(timestamp: number, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const delta = Math.max(0, Date.now() - timestamp * 1000)

  for (const [ms, key] of TIME_UNITS) {
    if (delta >= ms) {
      return t(key, { count: Math.floor(delta / ms) })
    }
  }

  return t('common.timeAgo.now')
}

function baseName(path: string): string {
  return path.replace(/[/\\]+$/, '').split(/[/\\]/).filter(Boolean).pop() || path
}

function HighlightedSnippet({ text, query }: { text: string; query: string }) {
  if (!query.trim()) {
    return <>{text}</>
  }

  const parts: { match: boolean; text: string }[] = []
  const lower = text.toLowerCase()
  const needle = query.trim().toLowerCase()
  let last = 0

  let idx = lower.indexOf(needle, last)

  while (idx !== -1) {
    if (idx > last) {
      parts.push({ match: false, text: text.slice(last, idx) })
    }

    parts.push({ match: true, text: text.slice(idx, idx + needle.length) })
    last = idx + needle.length
    idx = lower.indexOf(needle, last)
  }

  if (last < text.length) {
    parts.push({ match: false, text: text.slice(last) })
  }

  return (
    <>
      {parts.map((p, i) =>
        p.match ? (
          <mark className="rounded-sm bg-amber-500/20 px-px font-medium text-foreground" key={i}>
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  )
}

export function SessionSearchModal({ open, onClose, onResumeSession }: SessionSearchModalProps) {
  const { t } = useTranslation()
  const sessions = useStore($sessions)
  const [query, setQuery] = useState('')
  const [serverMatches, setServerMatches] = useState<SessionSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmed = query.trim()

  // Auto-focus the search input when the modal opens.
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus())
    } else {
      setQuery('')
      setServerMatches([])
      setSearching(false)
    }
  }, [open])

  // Debounced server-side full-text search (same 200ms pattern as sidebar).
  useEffect(() => {
    if (!trimmed) {
      setServerMatches([])
      setSearching(false)

      return
    }

    setSearching(true)
    let cancelled = false

    const timer = window.setTimeout(() => {
      void searchSessions(trimmed)
        .then(res => {
          if (!cancelled) {
            setServerMatches(res.results)
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) {
            setSearching(false)
          }
        })
    }, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmed])

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => (b.last_active || b.started_at) - (a.last_active || a.started_at)),
    [sessions]
  )

  // Merge client-side matches (instant) with server FTS results, deduplicating
  // by session id.
  const results = useMemo(() => {
    if (!trimmed) {
      return []
    }

    const needle = trimmed.toLowerCase()
    const out = new Map<string, SessionInfo>()

    for (const s of sortedSessions) {
      if (`${s.title ?? ''} ${s.preview ?? ''} ${s.cwd ?? ''}`.toLowerCase().includes(needle)) {
        out.set(s.id, s)
      }
    }

    for (const m of serverMatches) {
      if (!out.has(m.session_id)) {
        out.set(m.session_id, searchResultToSession(m))
      }
    }

    return [...out.values()]
  }, [trimmed, sortedSessions, serverMatches])

  const handleSelect = useCallback(
    (id: string) => {
      onResumeSession(id)
      onClose()
    },
    [onResumeSession, onClose]
  )

  return (
    <FormModal
      centered
      closable
      destroyOnHidden
      footer={<></>}
      keyboard
      onCancel={onClose}
      open={open}
      styles={{ form: { paddingBottom: 0 } }}
      title={t('shell.searchModal.title')}
      width={560}
    >
      <div className="-mx-1 -mt-2">
        <SearchField
          aria-label={t('common.search')}
          containerClassName="w-full"
          inputRef={inputRef}
          loading={searching}
          onChange={setQuery}
          placeholder={t('shell.searchModal.placeholder')}
          value={query}
        />
      </div>

      <div className="mt-3 max-h-[400px] overflow-y-auto overscroll-contain">
        {trimmed && !searching && results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Codicon
              className="mb-2 text-(--ui-text-quaternary)"
              name="search"
              size="1.5rem"
            />
            <p className="text-sm text-(--ui-text-secondary)">
              {t('shell.searchModal.noResults', { query: trimmed })}
            </p>
            <p className="mt-0.5 text-xs text-(--ui-text-tertiary)">
              {t('shell.searchModal.noResultsHint')}
            </p>
          </div>
        ) : !trimmed ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Codicon
              className="mb-2 text-(--ui-text-quaternary)"
              name="search"
              size="1.5rem"
            />
            <p className="text-sm text-(--ui-text-tertiary)">
              {t('shell.searchModal.startTyping')}
            </p>
          </div>
        ) : (
          <div className="grid gap-1">
            {results.map(session => {
              const title = sessionTitle(session)
              const ts = session.last_active || session.started_at
              const snippet = session.preview?.trim() || ''
              const ws = session.cwd ? baseName(session.cwd) : null

              return (
                <button
                  className="group w-full cursor-pointer rounded-lg border border-transparent bg-transparent px-3 py-2.5 text-left transition-colors duration-100 ease-out hover:bg-(--ui-row-hover-background) hover:transition-none"
                  key={session.id}
                  onClick={() => handleSelect(session.id)}
                  type="button"
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {title}
                    </span>
                    {ws && (
                      <span className="shrink-0 truncate text-[0.6875rem] text-(--ui-text-quaternary)">
                        {ws}
                      </span>
                    )}
                  </div>
                  {snippet && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-(--ui-text-tertiary)">
                      <HighlightedSnippet query={trimmed} text={snippet} />
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-2 text-[0.6875rem] text-(--ui-text-quaternary)">
                    {session.model && (
                      <span className="truncate">{session.model}</span>
                    )}
                    {session.model && ts > 0 && <span aria-hidden="true">·</span>}
                    {ts > 0 && <span>{timeAgo(ts, t)}</span>}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {trimmed && results.length > 0 && (
        <div className="mt-2 border-t border-(--ui-stroke-secondary) pt-2 text-center text-[0.6875rem] text-(--ui-text-quaternary)">
          {t('shell.searchModal.resultCount', { count: results.length })}
        </div>
      )}
    </FormModal>
  )
}
