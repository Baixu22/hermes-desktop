'use client'

import i18next from 'i18next'
import {
  createContext,
  useContext,
  useMemo,
  type FC,
  type ReactNode
} from 'react'

import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

// ─── Formatters ──────────────────────────────────────────────────

const formatTokenCount = (tokens: number): string => {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}k`
  return `${tokens}`
}

const getUsagePercent = (totalTokens: number, modelContextWindow: number): number => {
  if (!totalTokens || !modelContextWindow) return 0
  return Math.min((totalTokens / modelContextWindow) * 100, 100)
}

type UsageSeverity = 'normal' | 'warning' | 'critical'

const getUsageSeverity = (percent: number): UsageSeverity => {
  if (percent > 85) return 'critical'
  if (percent >= 65) return 'warning'
  return 'normal'
}

const getBarColor = (percent: number): string => {
  const severity = getUsageSeverity(percent)
  if (severity === 'critical') return 'bg-destructive'
  if (severity === 'warning') return 'bg-amber-500'
  return 'bg-emerald-500'
}

// ─── Context ────────────────────────────────────────────────────

export interface ContextDisplayUsage {
  totalTokens: number
  inputTokens?: number
  cachedInputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
}

interface ContextDisplayContextValue {
  totalTokens: number
  inputTokens?: number
  cachedInputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  percent: number
  modelContextWindow: number
}

const ContextDisplayContext = createContext<ContextDisplayContextValue | null>(null)

function useContextDisplay(): ContextDisplayContextValue {
  const ctx = useContext(ContextDisplayContext)
  if (!ctx) {
    throw new Error('ContextDisplay.* must be used within <ContextDisplay.Root>.')
  }
  return ctx
}

// ─── Tooltip content (rendered inside Tooltip `content` prop) ───

function TooltipBody() {
  const {
    inputTokens,
    cachedInputTokens,
    outputTokens,
    reasoningTokens,
    totalTokens,
    percent,
    modelContextWindow
  } = useContextDisplay()

  return (
    <div className="grid min-w-40 gap-1.5 text-xs">
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.usage')}</span>
        <span className="font-mono tabular-nums">{Math.round(percent)}%</span>
      </div>
      {inputTokens !== undefined && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.input')}</span>
          <span className="font-mono tabular-nums">{formatTokenCount(inputTokens)}</span>
        </div>
      )}
      {cachedInputTokens !== undefined && cachedInputTokens > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.cached')}</span>
          <span className="font-mono tabular-nums">{formatTokenCount(cachedInputTokens)}</span>
        </div>
      )}
      {outputTokens !== undefined && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.output')}</span>
          <span className="font-mono tabular-nums">{formatTokenCount(outputTokens)}</span>
        </div>
      )}
      {reasoningTokens !== undefined && reasoningTokens > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.reasoning')}</span>
          <span className="font-mono tabular-nums">{formatTokenCount(reasoningTokens)}</span>
        </div>
      )}
      <div className="mt-0.5 border-t pt-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{i18next.t('tools.contextDisplay.total')}</span>
          <span className="font-mono tabular-nums">
            {formatTokenCount(totalTokens)} / {formatTokenCount(modelContextWindow)}
          </span>
        </div>
      </div>
    </div>
  )
}

// ─── Root ───────────────────────────────────────────────────────

interface ContextDisplayRootProps {
  children: ReactNode
  modelContextWindow: number
  usage?: ContextDisplayUsage | null
  side?: 'bottom' | 'left' | 'right' | 'top'
}

const ContextDisplayRoot: FC<ContextDisplayRootProps> = ({
  children,
  modelContextWindow,
  usage,
  side = 'top'
}) => {
  const totalTokens = usage?.totalTokens ?? 0
  const inputTokens = usage?.inputTokens
  const cachedInputTokens = usage?.cachedInputTokens
  const outputTokens = usage?.outputTokens
  const reasoningTokens = usage?.reasoningTokens
  const percent = getUsagePercent(totalTokens, modelContextWindow)

  const contextValue = useMemo<ContextDisplayContextValue>(
    () => ({
      cachedInputTokens,
      inputTokens,
      modelContextWindow,
      outputTokens,
      percent,
      reasoningTokens,
      totalTokens
    }),
    [cachedInputTokens, inputTokens, modelContextWindow, outputTokens, percent, reasoningTokens, totalTokens]
  )

  return (
    <ContextDisplayContext.Provider value={contextValue}>
      <Tooltip content={<TooltipBody />} side={side}>
        {children}
      </Tooltip>
    </ContextDisplayContext.Provider>
  )
}

// ─── Trigger ────────────────────────────────────────────────────

const ContextDisplayTrigger: FC<React.ComponentProps<'button'>> = ({
  className,
  children,
  ...props
}) => (
  <button
    type="button"
    data-slot="context-display-trigger"
    className={cn('inline-flex items-center rounded-md transition-colors', className)}
    {...props}
  >
    {children}
  </button>
)

// ─── Content (kept for API compatibility, no-op in Hermes tooltip) ───

const ContextDisplayContent: FC = () => null

// ─── Bar preset ─────────────────────────────────────────────────

interface ContextDisplayBarProps {
  className?: string
  modelContextWindow: number
  side?: 'bottom' | 'left' | 'right' | 'top'
  usage?: ContextDisplayUsage | null
}

const BarVisual: FC = () => {
  const { percent, totalTokens } = useContextDisplay()

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-all duration-300', getBarColor(percent))}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-[10px] tabular-nums text-muted-foreground">
        {formatTokenCount(totalTokens)} ({Math.round(percent)}%)
      </span>
    </div>
  )
}

const ContextDisplayBar: FC<ContextDisplayBarProps> = ({
  className,
  modelContextWindow,
  side,
  usage
}) => (
  <ContextDisplayRoot modelContextWindow={modelContextWindow} usage={usage} side={side}>
    <ContextDisplayTrigger
      aria-label={i18next.t('tools.contextDisplay.contextUsage')}
      className={cn('px-2 py-1', className)}
    >
      <BarVisual />
    </ContextDisplayTrigger>
  </ContextDisplayRoot>
)

// ─── Ring preset ─────────────────────────────────────────────────

const RING_SIZE = 24
const RING_STROKE = 3
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const getStrokeColor = (percent: number): string => {
  const severity = getUsageSeverity(percent)
  if (severity === 'critical') return 'stroke-destructive'
  if (severity === 'warning') return 'stroke-amber-500'
  return 'stroke-emerald-500'
}

const RingVisual: FC = () => {
  const { percent } = useContextDisplay()

  return (
    <svg
      aria-hidden="true"
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      className="-rotate-90"
    >
      <circle
        cx={RING_SIZE / 2}
        cy={RING_SIZE / 2}
        r={RING_RADIUS}
        fill="none"
        strokeWidth={RING_STROKE}
        className="stroke-muted"
      />
      <circle
        cx={RING_SIZE / 2}
        cy={RING_SIZE / 2}
        r={RING_RADIUS}
        fill="none"
        strokeWidth={RING_STROKE}
        strokeLinecap="round"
        strokeDasharray={RING_CIRCUMFERENCE}
        strokeDashoffset={RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE}
        className={cn('transition-[stroke-dashoffset,stroke] duration-300', getStrokeColor(percent))}
      />
    </svg>
  )
}

interface ContextDisplayRingProps {
  className?: string
  modelContextWindow: number
  side?: 'bottom' | 'left' | 'right' | 'top'
  usage?: ContextDisplayUsage | null
}

const ContextDisplayRing: FC<ContextDisplayRingProps> = ({
  className,
  modelContextWindow,
  side,
  usage
}) => (
  <ContextDisplayRoot modelContextWindow={modelContextWindow} usage={usage} side={side}>
    <ContextDisplayTrigger
      aria-label={i18next.t('tools.contextDisplay.contextUsage')}
      className={cn('p-1', className)}
    >
      <RingVisual />
    </ContextDisplayTrigger>
  </ContextDisplayRoot>
)

// ─── Namespace export ───────────────────────────────────────────

const ContextDisplay = {
  Root: ContextDisplayRoot,
  Trigger: ContextDisplayTrigger,
  Content: ContextDisplayContent,
  Bar: ContextDisplayBar,
  Ring: ContextDisplayRing
}

export {
  ContextDisplay,
  ContextDisplayRoot,
  ContextDisplayTrigger,
  ContextDisplayContent,
  ContextDisplayBar,
  ContextDisplayRing
}
