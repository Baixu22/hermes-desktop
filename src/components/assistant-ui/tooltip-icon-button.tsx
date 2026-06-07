'use client'

import { Tooltip as LobeTooltip } from '@lobehub/ui'
import { type ComponentPropsWithRef, forwardRef } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface TooltipIconButtonProps extends ComponentPropsWithRef<typeof Button> {
  tooltip: string
  side?: 'top' | 'bottom' | 'left' | 'right'
}

export const TooltipIconButton = forwardRef<HTMLButtonElement, TooltipIconButtonProps>(
  ({ children, tooltip, side: _side = 'bottom', className, ...rest }, ref) => {
    return (
      <LobeTooltip placement={_side} title={tooltip}>
        <Button
          size="icon-xs"
          variant="ghost"
          {...rest}
          aria-label={tooltip}
          className={cn('aui-button-icon', className)}
          ref={ref}
        >
          {children}
        </Button>
      </LobeTooltip>
    )
  }
)

TooltipIconButton.displayName = 'TooltipIconButton'
