import { Tooltip as LobeTooltip } from '@lobehub/ui'
import * as React from 'react'

import { cn } from '@/lib/utils'

function TooltipProvider({ delayDuration = 0, ...props }: { delayDuration?: number; children: React.ReactNode }) {
  return <>{props.children}</>
}

function Tooltip({ children, content, side }: { children: React.ReactNode; content?: React.ReactNode; open?: boolean; side?: 'bottom' | 'left' | 'right' | 'top' }) {
  if (!content) {
    return <>{children}</>
  }

  return (
    <LobeTooltip placement={side ?? 'bottom'} title={content}>
      {children as React.ReactElement}
    </LobeTooltip>
  )
}

function TooltipTrigger({ children, asChild: _asChild }: { children: React.ReactNode; asChild?: boolean }) {
  return <>{children}</>
}

function TooltipContent({ className, sideOffset = 0, children, ...props }: React.ComponentProps<'div'> & { sideOffset?: number }) {
  return children
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
