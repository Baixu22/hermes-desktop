'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { Chart, type SerializableChart } from '@/components/tool-ui/chart'
import { safeParseSerializableChart } from '@/components/tool-ui/chart/schema'

import { findFirstString, isRecord } from './extract'

const CHART_TOOL_NAMES = new Set([
  'chart',
  'charts',
  'visualization',
  'visualisation',
  'visualize',
  'visualise',
  'create_chart',
  'render_chart',
  'show_chart',
  'plot'
])

/**
 * Recognise a tool payload as a chart, even when the LLM wraps it in
 * `output` / `result` / `data` envelopes (the conventional Hermes / MCP
 * shapes) and keys `series` as `datasets` / `metrics` / `lines`. We try
 * the official `SerializableChart` schema first; if that fails we coerce
 * the most common off-schema shapes into the contract.
 */
function coerceChartPayload(input: unknown): SerializableChart | null {
  if (input == null) {
    return null
  }

  // First pass: try the literal schema — this is the cheapest path when
  // the LLM produced a contract-conformant payload.
  const direct = safeParseSerializableChart(input)
  if (direct) {
    return direct
  }

  // Second pass: walk the result envelope so `{ result: { ... } }`,
  // `{ output: { ... } }`, etc. all reach the schema.
  for (const envelopeKey of ['result', 'output', 'data', 'response', 'payload']) {
    if (!isRecord(input)) {
      continue
    }
    const inner = input[envelopeKey]
    if (inner == null) {
      continue
    }
    const nested = safeParseSerializableChart(inner)
    if (nested) {
      return nested
    }
  }

  // Third pass: hand-coerce. The LLM often sends:
  //   { title, type, xKey, rows: [...], datasets: [{ key, label, color? }] }
  // where `rows` is `data` and `datasets` is `series`. We rebuild the
  // serializable shape and run it through the schema so a malformed
  // payload still fails loud instead of silently rendering wrong.
  if (!isRecord(input)) {
    return null
  }

  const source = input
  const candidate: Record<string, unknown> = { ...source }

  if (!Array.isArray(candidate.data) && Array.isArray(candidate.rows)) {
    candidate.data = candidate.rows
  }
  if (!Array.isArray(candidate.rows) && Array.isArray(candidate.data)) {
    candidate.rows = candidate.data
  }
  if (!Array.isArray(candidate.series)) {
    if (Array.isArray(candidate.datasets)) {
      candidate.series = candidate.datasets
    } else if (Array.isArray(candidate.metrics)) {
      candidate.series = candidate.metrics
    } else if (Array.isArray(candidate.lines)) {
      candidate.series = candidate.lines
    }
  }

  // Default `type` to bar — most LLM-generated visualisations are bar
  // charts and the schema requires a non-empty value.
  if (typeof candidate.type !== 'string') {
    candidate.type = 'bar'
  }

  if (typeof candidate.xKey !== 'string') {
    candidate.xKey = findFirstString(candidate, ['xKey', 'x', 'label', 'category', 'name']) || 'x'
  }

  if (typeof candidate.id !== 'string' || !candidate.id) {
    candidate.id = `chart-${Date.now().toString(36)}`
  }

  return safeParseSerializableChart(candidate)
}

/**
 * Renders the assistant-ui/tool-ui `Chart` (recharts-based) for tools
 * that produce a typed chart payload. The standard `ToolFallback` keeps
 * ownership of status / copy / detail text, so the full chrome stays
 * consistent with other tools.
 */
export function ChartToolBridge(props: ToolCallMessagePartProps) {
  const { args, result, toolName, toolCallId } = props

  const chart = useMemo(() => {
    if (!CHART_TOOL_NAMES.has(toolName)) {
      return null
    }

    return coerceChartPayload(result) ?? coerceChartPayload(args)
  }, [args, result, toolName])

  if (!chart) {
    return null
  }

  // Re-id the chart deterministically per tool call so React doesn't
  // remount the recharts tree on every parent re-render.
  const stamped: SerializableChart = {
    ...chart,
    id: chart.id || `chart-${toolCallId ?? 'chart'}`
  }

  return (
    <div className="my-1.5">
      <Chart {...stamped} />
    </div>
  )
}
