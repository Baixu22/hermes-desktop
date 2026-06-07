'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { LinkPreview } from '@/components/tool-ui/link-preview'
import { safeParseSerializableLinkPreview } from '@/components/tool-ui/link-preview/schema'
import { ToolFallback } from '@/components/assistant-ui/tool-fallback'

import { findFirstUrl, hostnameOf, firstString, isRecord } from './extract'

const WEB_TOOL_NAMES = new Set(['web_search', 'web_extract', 'browser_navigate', 'browser_snapshot'])

/**
 * If a web-style tool exposes a single primary URL plus enough metadata
 * to populate a LinkPreview, render the tool-ui surface above the
 * standard tool block. We try the official `safeParseSerializableLinkPreview`
 * first; if that fails (the LLM's `title` / `description` keys don't
 * match the contract), we hand-coerce from the conventional Hermes /
 * MCP payload shape and re-validate.
 */
export function WebLinkToolBridge(props: ToolCallMessagePartProps) {
  const { toolName, args, result, toolCallId } = props

  const preview = useMemo(() => {
    if (!toolName || !WEB_TOOL_NAMES.has(toolName)) {
      return null
    }

    const url = findFirstUrl(args, result)
    if (!url) {
      return null
    }

    const argRecord = isRecord(args) ? args : {}
    const resultRecord = isRecord(result) ? result : {}

    // Hand-coerce from the most common LLM field names into the
    // strict contract. We do *not* wrap the result envelope here —
    // that's `ToolUISnifferBridge`'s job; this bridge is for the
    // specific web_* tool name family where we know the structure.
    const candidate = {
      description:
        firstString(resultRecord, ['description', 'summary', 'snippet', 'og_description']) ||
        firstString(argRecord, ['description', 'summary', 'query', 'search_term']) ||
        undefined,
      domain: hostnameOf(url),
      href: url,
      id: `link-preview-${toolCallId ?? (firstString(resultRecord, ['title', 'name']) || url)}`,
      image: firstString(resultRecord, ['image', 'og_image', 'thumbnail']) || undefined,
      title:
        firstString(resultRecord, ['title', 'name', 'page_title']) ||
        firstString(argRecord, ['title', 'name']) ||
        hostnameOf(url)
    }

    return safeParseSerializableLinkPreview(candidate)
  }, [args, result, toolCallId, toolName])

  if (!preview) {
    return null
  }

  return (
    <div className="my-1.5 flex flex-col gap-1.5">
      <LinkPreview {...preview} />
      {/* The standard tool block continues to carry status / copy / detail
          text — we just prepended the rich preview surface. */}
      <ToolFallback {...props} />
    </div>
  )
}
