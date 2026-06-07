'use client'

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode
} from 'react'

import { Brain, ChevronDown } from '@/lib/icons'
import { cn } from '@/lib/utils'

// ─── Constants ────────────────────────────────────────────────────

const AUTO_CLOSE_DELAY = 1000
const MS_IN_S = 1000

// ─── Context ──────────────────────────────────────────────────────

interface ReasoningContextValue {
  duration: number | undefined
  isStreaming: boolean
  isOpen: boolean
  setIsOpen: (open: boolean) => void
}

const ReasoningContext = createContext<ReasoningContextValue | null>(null)

function useReasoning(): ReasoningContextValue {
  const ctx = useContext(ReasoningContext)
  if (!ctx) {
    throw new Error('Reasoning.* must be used within <Reasoning>.')
  }
  return ctx
}

// ─── Root ─────────────────────────────────────────────────────────

interface ReasoningProps {
  children: ReactNode
  className?: string
  /** Default open state (true = open, false = explicitly closed). */
  defaultOpen?: boolean
  /** When true, the disclosure auto-opens and auto-closes when done. */
  isStreaming?: boolean
  /** Controlled open state. */
  open?: boolean
  /** Callback when open state changes. */
  onOpenChange?: (open: boolean) => void
  /** Override duration (seconds). */
  duration?: number
}

/**
 * Compound container for AI reasoning / thinking chains.
 *
 * - Auto-expands while `isStreaming` is true.
 * - Auto-closes 1 second after streaming ends (one-shot).
 * - Tracks elapsed reasoning duration.
 * - Uses CSS grid-template-rows for smooth expand/collapse animation.
 *
 * Pattern matches the ai-elements `Reasoning` surface:
 *   `<Reasoning isStreaming> <ReasoningTrigger /> <ReasoningContent /> </Reasoning>`
 */
export const Reasoning: FC<ReasoningProps> = memo(
  ({
    children,
    className,
    defaultOpen,
    duration: durationProp,
    isStreaming = false,
    onOpenChange,
    open: openProp
  }) => {
    const resolvedDefaultOpen = defaultOpen ?? isStreaming
    const isExplicitlyClosed = defaultOpen === false

    const [isOpenInternal, setIsOpenInternal] = useState(openProp ?? resolvedDefaultOpen)
    const isOpen = openProp ?? isOpenInternal

    const [duration, setDuration] = useState<number | undefined>(durationProp)

    const hasEverStreamedRef = useRef(isStreaming)
    const [hasAutoClosed, setHasAutoClosed] = useState(false)
    const startTimeRef = useRef<number | null>(null)

    const setIsOpen = useCallback(
      (next: boolean) => {
        setIsOpenInternal(next)
        onOpenChange?.(next)
      },
      [onOpenChange]
    )

    // Track when streaming starts and compute duration.
    useEffect(() => {
      if (isStreaming) {
        hasEverStreamedRef.current = true
        if (startTimeRef.current === null) {
          startTimeRef.current = Date.now()
        }
      } else if (startTimeRef.current !== null) {
        setDuration(Math.ceil((Date.now() - startTimeRef.current) / MS_IN_S))
        startTimeRef.current = null
      }
    }, [isStreaming])

    // Auto-open when streaming starts (unless explicitly closed via defaultOpen=false).
    useEffect(() => {
      if (isStreaming && !isOpen && !isExplicitlyClosed) {
        setIsOpen(true)
      }
    }, [isExplicitlyClosed, isOpen, isStreaming, setIsOpen])

    // Auto-close 1s after streaming ends (one-shot, only if it ever streamed).
    useEffect(() => {
      if (hasEverStreamedRef.current && !isStreaming && isOpen && !hasAutoClosed) {
        const timer = setTimeout(() => {
          setIsOpen(false)
          setHasAutoClosed(true)
        }, AUTO_CLOSE_DELAY)
        return () => clearTimeout(timer)
      }
    }, [hasAutoClosed, isOpen, isStreaming, setIsOpen])

    const contextValue = useMemo<ReasoningContextValue>(
      () => ({ duration, isOpen, isStreaming, setIsOpen }),
      [duration, isOpen, isStreaming, setIsOpen]
    )

    return (
      <ReasoningContext.Provider value={contextValue}>
        <div
          className={cn(
            'relative w-full overflow-hidden',
            className
          )}
          data-slot="aui_reasoning"
        >
          {children}
        </div>
      </ReasoningContext.Provider>
    )
  }
)

Reasoning.displayName = 'Reasoning'

// ─── Trigger ──────────────────────────────────────────────────────

interface ReasoningTriggerProps {
  children?: ReactNode
  className?: string
  /** Custom message builder for the thinking label. */
  getThinkingMessage?: (isStreaming: boolean, duration?: number) => ReactNode
}

const defaultGetThinkingMessage = (isStreaming: boolean, duration?: number) => {
  if (isStreaming || duration === 0) {
    return null // caller renders their own shimmer/timer
  }
  if (duration === undefined) {
    return 'Thought for a few seconds'
  }
  return `Thought for ${duration} seconds`
}

/**
 * Clickable header row that toggles the reasoning body.
 *
 * Renders a Brain icon, the thinking/duration label, and an animated
 * ChevronDown indicator. Pass `children` to fully replace the label.
 */
export const ReasoningTrigger: FC<ReasoningTriggerProps> = memo(
  ({ children, className, getThinkingMessage = defaultGetThinkingMessage }) => {
    const { isStreaming, isOpen, setIsOpen } = useReasoning()

    return (
      <button
        aria-expanded={isOpen}
        className={cn(
          'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors',
          'text-muted-foreground hover:text-foreground',
          className
        )}
        onClick={() => setIsOpen(!isOpen)}
        type="button"
      >
        <Brain
          className={cn(
            'size-4 shrink-0 transition-colors',
            isStreaming ? 'text-(--dt-primary) animate-pulse' : 'text-muted-foreground/70'
          )}
          strokeWidth={1.5}
        />

        <span
          className={cn(
            'min-w-0 flex-1 truncate font-medium',
            isStreaming && 'shimmer text-foreground/55'
          )}
        >
          {children ?? getThinkingMessage(isStreaming, undefined) ?? 'Thinking...'}
        </span>

        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200',
            isOpen && 'rotate-180'
          )}
          strokeWidth={1.5}
        />
      </button>
    )
  }
)

ReasoningTrigger.displayName = 'ReasoningTrigger'

// ─── Content ──────────────────────────────────────────────────────

interface ReasoningContentProps {
  children?: ReactNode
  className?: string
  /** Raw text content for the reasoning block. */
  content?: string
}

/**
 * Collapsible body that renders the reasoning chain.
 *
 * Uses CSS grid-template-rows for smooth expand/collapse animation
 * (no layout shift, no JS height measurement).
 *
 * When `isStreaming` is true:
 * - Auto-scrolls to bottom on content growth (ResizeObserver).
 * - Applies a `max-h-40` preview mask with top fade.
 */
export const ReasoningContent: FC<ReasoningContentProps> = memo(
  ({ children, className, content }) => {
    const { isStreaming, isOpen } = useReasoning()
    const scrollRef = useRef<HTMLDivElement | null>(null)
    const contentRef = useRef<HTMLDivElement | null>(null)

    // Pin scroll to bottom while streaming.
    useEffect(() => {
      if (!isStreaming || !isOpen) {
        return
      }

      const el = scrollRef.current
      const inner = contentRef.current
      if (!el || !inner) {
        return
      }

      const pin = () => {
        el.scrollTop = el.scrollHeight
      }

      pin()
      const observer = new ResizeObserver(pin)
      observer.observe(inner)

      return () => observer.disconnect()
    }, [isStreaming, isOpen])

    return (
      <div
        className="grid w-full min-w-0 transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
      >
        <div className="w-full min-w-0 overflow-hidden">
          <div
            className={cn(
              'w-full min-w-0 max-w-full wrap-anywhere px-3 pb-3 pt-0',
              isStreaming && 'thinking-preview max-h-40',
              className
            )}
            ref={scrollRef}
          >
            <div className="w-full min-w-0" ref={contentRef}>
              {children ?? content}
            </div>
          </div>
        </div>
      </div>
    )
  }
)

ReasoningContent.displayName = 'ReasoningContent'

export default Reasoning
