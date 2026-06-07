'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { Image, type SerializableImage } from '@/components/tool-ui/image'
import { safeParseSerializableImage } from '@/components/tool-ui/image/schema'
import { ToolFallback } from '@/components/assistant-ui/tool-fallback'

import { extractImage, firstString, hostnameOf, isRecord } from './extract'

/**
 * Renders the assistant-ui/tool-ui `Image` surface for tools that return
 * a single image (image_generate, vision_analyze, etc). The standard
 * `ToolFallback` keeps ownership of status / copy / detail text, so the
 * full chrome stays consistent with other tools — the enhanced image is
 * prepended when the payload cleanly matches.
 *
 * The candidate is run through `safeParseSerializableImage` so any
 * off-schema field (e.g. an http URL that fails `z.url()`) returns
 * `null` cleanly instead of crashing recharts / the image loader.
 */
export function ImageToolBridge(props: ToolCallMessagePartProps) {
  const { args, result, toolCallId } = props

  const image = useMemo<SerializableImage | null>(() => {
    const extracted = extractImage(args, result)
    if (!extracted) {
      return null
    }

    const argRecord = isRecord(args) ? args : {}
    const resultRecord = isRecord(result) ? result : {}

    // Coerce the conventional Hermes / MCP field names into the strict
    // contract. The official `Image` schema requires `z.url()` for `src`
    // and a non-empty `alt`, so hand-coercion is a soft validation
    // step before the schema's hard validation.
    const candidate = {
      assetId: toolCallId ?? extracted.src,
      domain: extracted.domain ?? hostnameOf(extracted.src),
      fit: 'cover' as const,
      href: extracted.href,
      id: `image-${toolCallId ?? extracted.alt}`,
      ratio: 'auto' as const,
      source:
        isRecord(resultRecord?.source) || isRecord(argRecord?.source)
          ? (resultRecord?.source as SerializableImage['source']) ??
            (argRecord?.source as SerializableImage['source'])
          : undefined,
      src: extracted.src,
      title: extracted.title,
      alt:
        extracted.alt ||
        firstString(resultRecord, ['alt', 'caption', 'description']) ||
        firstString(argRecord, ['alt', 'caption', 'description', 'prompt']) ||
        'Image'
    }

    return safeParseSerializableImage(candidate)
  }, [args, result, toolCallId])

  if (!image) {
    return null
  }

  return (
    <div className="my-1.5 flex flex-col gap-1.5">
      <Image {...image} />
      <ToolFallback {...props} />
    </div>
  )
}
