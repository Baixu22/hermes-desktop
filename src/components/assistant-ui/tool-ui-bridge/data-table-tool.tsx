'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { DataTable, type DataTableSerializableProps } from '@/components/tool-ui/data-table'
import { safeParseSerializableDataTable } from '@/components/tool-ui/data-table/schema'

import { findFirstString, isRecord } from './extract'

const TABLE_TOOL_NAMES = new Set([
  'table',
  'data_table',
  'data-table',
  'dataTable',
  'data_table_response',
  'show_table',
  'render_table',
  'create_table',
  'list_table',
  'tabular'
])

/**
 * Recognise a tool payload as a serializable DataTable, even when the
 * LLM wraps the table in `output` / `result` / `data` envelopes or keys
 * `data` as `rows`. We try the official schema first; if that fails we
 * hand-coerce the most common off-schema shapes and re-validate.
 */
function coerceDataTablePayload(input: unknown): DataTableSerializableProps | null {
  if (input == null) {
    return null
  }

  // First pass: literal schema.
  const direct = safeParseSerializableDataTable(input)
  if (direct) {
    return direct
  }

  // Second pass: walk the conventional envelope keys.
  for (const envelopeKey of ['result', 'output', 'data', 'response', 'payload']) {
    if (!isRecord(input)) {
      continue
    }
    const inner = input[envelopeKey]
    if (inner == null) {
      continue
    }
    const nested = safeParseSerializableDataTable(inner)
    if (nested) {
      return nested
    }
  }

  // Third pass: hand-coerce. Common LLM shape:
  //   { title, columns: [{ key, label }], rows: [{...}, ...] }
  if (!isRecord(input)) {
    return null
  }

  const candidate: Record<string, unknown> = { ...input }

  if (!Array.isArray(candidate.data) && Array.isArray(candidate.rows)) {
    candidate.data = candidate.rows
  }
  if (!Array.isArray(candidate.rows) && Array.isArray(candidate.data)) {
    candidate.rows = candidate.data
  }

  if (typeof candidate.id !== 'string' || !candidate.id) {
    candidate.id = `data-table-${Date.now().toString(36)}`
  }

  if (typeof candidate.title === 'string' && !candidate.emptyMessage) {
    // `title` isn't a schema field, but some LLM payloads use it. We
    // discard it here rather than guessing at placement.
    delete candidate.title
  }

  // If `columns` is missing entirely, synthesize one-per-key from the
  // first data row so the table is at least readable.
  if (!Array.isArray(candidate.columns) && Array.isArray(candidate.data) && candidate.data.length > 0) {
    const firstRow = candidate.data.find(isRecord) as Record<string, unknown> | undefined
    if (firstRow) {
      candidate.columns = Object.keys(firstRow).map(key => ({ key, label: key }))
    }
  }

  return safeParseSerializableDataTable(candidate)
}

/**
 * Renders the assistant-ui/tool-ui `DataTable` for tools that return a
 * typed tabular payload. The standard `ToolFallback` keeps ownership of
 * status / copy / detail text.
 */
export function DataTableToolBridge(props: ToolCallMessagePartProps) {
  const { args, result, toolName, toolCallId } = props

  const table = useMemo(() => {
    if (!TABLE_TOOL_NAMES.has(toolName)) {
      return null
    }

    return coerceDataTablePayload(result) ?? coerceDataTablePayload(args)
  }, [args, result, toolName])

  if (!table) {
    return null
  }

  // Re-id the table deterministically per tool call so React doesn't
  // remount the table tree on every parent re-render.
  const stamped: DataTableSerializableProps = {
    ...table,
    id: table.id || `data-table-${toolCallId ?? 'table'}`
  }

  return (
    <div className="my-1.5">
      <DataTable {...stamped} />
    </div>
  )
}
