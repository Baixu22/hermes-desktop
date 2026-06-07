'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { Chart, type SerializableChart } from '@/components/tool-ui/chart'
import { safeParseSerializableChart } from '@/components/tool-ui/chart/schema'
import { DataTable, type DataTableSerializableProps } from '@/components/tool-ui/data-table'
import { safeParseSerializableDataTable } from '@/components/tool-ui/data-table/schema'
import { Image, type SerializableImage } from '@/components/tool-ui/image'
import { safeParseSerializableImage } from '@/components/tool-ui/image/schema'
import { LinkPreview, type SerializableLinkPreview } from '@/components/tool-ui/link-preview'
import { safeParseSerializableLinkPreview } from '@/components/tool-ui/link-preview/schema'

import { isRecord } from './extract'

type Match =
  | { kind: 'chart'; value: SerializableChart }
  | { kind: 'table'; value: DataTableSerializableProps }
  | { kind: 'image'; value: SerializableImage }
  | { kind: 'link'; value: SerializableLinkPreview }
  | null

const ENVELOPE_KEYS = ['result', 'output', 'data', 'response', 'payload'] as const

/**
 * Try every known tool-ui schema against a single payload, in order of
 * specificity. The most-specific (chart / table) get a chance first so
 * they don't get masked by the generic link-preview / image fallbacks.
 */
function sniffSchema(input: unknown): Match {
  if (input == null) {
    return null
  }

  // Chart — must have type=bar|line AND a series array AND a data array.
  // Doing this check before the generic safeParse keeps noisy
  // objects (e.g. settings payloads) from accidentally being treated
  // as a chart.
  if (isRecord(input) && (input.type === 'bar' || input.type === 'line') && Array.isArray(input.series) && Array.isArray(input.data)) {
    const chart = safeParseSerializableChart(input)
    if (chart) {
      return { kind: 'chart', value: chart }
    }
  }

  // DataTable — must have columns + data arrays.
  if (isRecord(input) && Array.isArray(input.columns) && Array.isArray(input.data)) {
    const table = safeParseSerializableDataTable(input)
    if (table) {
      return { kind: 'table', value: table }
    }
  }

  // Image — must have src + alt.
  if (isRecord(input) && typeof input.src === 'string' && typeof input.alt === 'string') {
    const image = safeParseSerializableImage(input)
    if (image) {
      return { kind: 'image', value: image }
    }
  }

  // LinkPreview — must have href that is at least a string.
  if (isRecord(input) && typeof input.href === 'string' && input.href.length > 0) {
    const link = safeParseSerializableLinkPreview(input)
    if (link) {
      return { kind: 'link', value: link }
    }
  }

  return null
}

/**
 * Sniff both the result and the args for any tool-ui-conformant
 * payload. This is a true catch-all: any tool call whose args or
 * result happens to match a tool-ui schema gets rendered with the
 * matching component, regardless of the tool's declared name.
 */
function sniffPayloads(...sources: unknown[]): Match {
  for (const src of sources) {
    const direct = sniffSchema(src)
    if (direct) {
      return direct
    }
  }

  // Probe the conventional envelope keys. Most LLM/MCP backends wrap
  // the real payload in one of these, so the top-level sniff above
  // often misses.
  for (const src of sources) {
    if (!isRecord(src)) {
      continue
    }
    for (const key of ENVELOPE_KEYS) {
      const inner = src[key]
      if (inner == null) {
        continue
      }
      const matched = sniffSchema(inner)
      if (matched) {
        return matched
      }
    }
  }

  return null
}

/**
 * Universal "any tool call can be a tool-ui" dispatcher. The explicit
 * name-based bridges (weather, web, image_generate, …) get a chance
 * first in `ChainToolFallback`; this bridge is the last-resort sniff
 * for tools that don't have a dedicated renderer but whose payload
 * happens to match a known tool-ui schema.
 *
 * Returns `null` when no schema matches so the standard `ToolFallback`
 * chrome can take over without us forcing a half-fit rendering.
 */
export function ToolUISnifferBridge(props: ToolCallMessagePartProps) {
  const { args, result, toolCallId } = props

  const match = useMemo(() => sniffPayloads(result, args), [args, result])

  if (!match) {
    return null
  }

  if (match.kind === 'chart') {
    return (
      <div className="my-1.5">
        <Chart
          {...match.value}
          id={match.value.id || `chart-${toolCallId ?? 'chart'}`}
        />
      </div>
    )
  }

  if (match.kind === 'table') {
    return (
      <div className="my-1.5">
        <DataTable
          {...match.value}
          id={match.value.id || `data-table-${toolCallId ?? 'table'}`}
        />
      </div>
    )
  }

  if (match.kind === 'image') {
    return (
      <div className="my-1.5">
        <Image
          {...match.value}
          id={match.value.id || `image-${toolCallId ?? 'image'}`}
        />
      </div>
    )
  }

  return (
    <div className="my-1.5">
      <LinkPreview
        {...match.value}
        id={match.value.id || `link-preview-${toolCallId ?? 'link'}`}
      />
    </div>
  )
}
