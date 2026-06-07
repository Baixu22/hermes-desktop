import { Tag } from '@lobehub/ui'
import { Slot } from 'radix-ui'
import type * as React from 'react'

import { cn } from '@/lib/utils'

export interface BadgeProps extends React.ComponentProps<'span'> {
  variant?: 'default' | 'destructive' | 'muted' | 'outline' | 'warn' | null
  asChild?: boolean
}

const VARIANT_COLOR: Record<string, string> = {
  default: 'blue',
  muted: 'default',
  warn: 'gold',
  destructive: 'red',
  outline: 'default'
}

export function Badge({ asChild = false, className, variant, children, color: _color, ref, ...props }: BadgeProps) {
  if (asChild) {
    return <Slot.Root className={className} data-slot="badge" ref={ref} {...props}>{children}</Slot.Root>
  }

  return (
    <Tag
      className={cn(className)}
      color={VARIANT_COLOR[variant ?? 'default'] ?? 'default'}
      data-slot="badge"
      variant={
        variant === 'outline' ? 'outlined' :
        variant === 'muted' ? 'borderless' :
        'filled'
      }
      {...props}
    >
      {children}
    </Tag>
  )
}
