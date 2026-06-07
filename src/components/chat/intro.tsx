import { type CSSProperties, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import introCopyJsonl from './intro-copy.jsonl?raw'

type IntroCopy = {
  headline: string
  body: string
}

type IntroCopyRecord = IntroCopy & {
  personality: string
}

export type IntroProps = {
  personality?: string
  seed?: number
}

const NEUTRAL_PERSONALITIES = new Set(['', 'default', 'none', 'neutral'])

function getFallbackCopy(t: TFunction): IntroCopy[] {
  return [
    { headline: t('intro.fallback1Headline'), body: t('intro.fallback1Body') },
    { headline: t('intro.fallback2Headline'), body: t('intro.fallback2Body') },
    { headline: t('intro.fallback3Headline'), body: t('intro.fallback3Body') },
    { headline: t('intro.fallback4Headline'), body: t('intro.fallback4Body') },
    { headline: t('intro.fallback5Headline'), body: t('intro.fallback5Body') }
  ]
}

function normalizeKey(value?: string): string {
  return (value || '').trim().toLowerCase()
}

function titleize(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function isIntroCopyRecord(value: unknown): value is IntroCopyRecord {
  if (!value || typeof value !== 'object') {
    return false
  }

  const record = value as Record<string, unknown>

  return (
    typeof record.personality === 'string' &&
    typeof record.headline === 'string' &&
    typeof record.body === 'string' &&
    Boolean(record.personality.trim()) &&
    Boolean(record.headline.trim()) &&
    Boolean(record.body.trim())
  )
}

function parseIntroCopy(raw: string): Record<string, IntroCopy[]> {
  const byPersonality: Record<string, IntroCopy[]> = {}

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()

    if (!trimmed) {
      continue
    }

    try {
      const parsed: unknown = JSON.parse(trimmed)

      if (!isIntroCopyRecord(parsed)) {
        continue
      }

      const key = normalizeKey(parsed.personality)
      byPersonality[key] ??= []
      byPersonality[key].push({
        headline: parsed.headline.trim(),
        body: parsed.body.trim()
      })
    } catch {
      // Bad generated copy should not break the whole desktop app.
    }
  }

  return byPersonality
}

const INTRO_COPY_BY_PERSONALITY = parseIntroCopy(introCopyJsonl)

function neutralCopy(t: TFunction): IntroCopy[] {
  // Prefer i18n translations for the "none" personality, falling back to JSONL if keys are missing
  const translated: IntroCopy[] = []
  for (let i = 0; i < 5; i++) {
    const hKey = `intro.copy.none.${i}.headline`
    const bKey = `intro.copy.none.${i}.body`
    const headline = t(hKey, { defaultValue: '' })
    const body = t(bKey, { defaultValue: '' })
    if (headline && body) {
      translated.push({ headline, body })
    }
  }
  if (translated.length > 0) return translated
  return INTRO_COPY_BY_PERSONALITY.none || INTRO_COPY_BY_PERSONALITY.default || getFallbackCopy(t)
}

function fallbackCopyForPersonality(personalityKey: string, t: TFunction): IntroCopy[] {
  if (NEUTRAL_PERSONALITIES.has(personalityKey)) {
    return neutralCopy(t)
  }

  const label = titleize(personalityKey)

  return [
    {
      headline: t('intro.personalityModeHeadline', { label }),
      body: t('intro.personalityModeBody')
    },
    {
      headline: t('intro.personalityNeedHeadline', { label }),
      body: t('intro.personalityNeedBody')
    },
    {
      headline: t('intro.personalityReadyHeadline', { label }),
      body: t('intro.personalityReadyBody')
    },
    {
      headline: t('intro.personalityTackleHeadline', { label }),
      body: t('intro.personalityTackleBody')
    },
    {
      headline: t('intro.personalityBeginHeadline'),
      body: t('intro.personalityBeginBody', { label })
    }
  ]
}

function pickCopy(copies: IntroCopy[], t: TFunction, seed = 0): IntroCopy {
  return copies[Math.abs(seed) % copies.length] || getFallbackCopy(t)[0]
}

const WORDMARK = 'HERMES AGENT'

function resolveCopy(personality: string | undefined, t: TFunction, seed?: number): IntroCopy {
  const personalityKey = normalizeKey(personality)

  const copies = NEUTRAL_PERSONALITIES.has(personalityKey)
    ? INTRO_COPY_BY_PERSONALITY[personalityKey] || neutralCopy(t)
    : INTRO_COPY_BY_PERSONALITY[personalityKey] || fallbackCopyForPersonality(personalityKey, t)

  return pickCopy(copies, t, seed)
}

export function Intro({ personality, seed }: IntroProps) {
  const { t } = useTranslation()
  const [mountSeed] = useState(() => Math.floor(Math.random() * 100000))
  const copy = resolveCopy(personality, t, mountSeed + (seed ?? 0))

  return (
    <div
      className="pointer-events-none flex w-full min-w-0 flex-col items-center justify-center px-3 py-6 text-center text-muted-foreground sm:px-6 lg:px-8"
      data-slot="aui_intro"
    >
      <div className="w-full min-w-0">
        <p
          aria-label={WORDMARK}
          className="fit-text mx-auto mb-3 w-[88%] font-['Collapse'] font-bold uppercase leading-[0.9] tracking-[0.08em] text-midground mix-blend-plus-lighter dark:text-foreground/90"
          style={{ '--fit-text-line-height': '0.9', '--fit-text-min': '2.75rem' } as CSSProperties}
        >
          <span>
            <span>{WORDMARK}</span>
          </span>
          <span aria-hidden="true">{WORDMARK}</span>
        </p>

        <p className="m-0 text-center leading-normal tracking-tight">{copy.body}</p>
      </div>
    </div>
  )
}
