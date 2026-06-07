import { Input as LobeInput } from '@lobehub/ui'
import type { InputProps as LobeInputProps } from '@lobehub/ui'
import * as React from 'react'

import { cn } from '@/lib/utils'

function Input({
  className,
  type,
  size,
  ref: _ref,
  ...props
}: Omit<React.ComponentProps<'input'>, 'size'> & { size?: 'default' | 'lg' | 'middle' | 'sm' | 'small' | 'xs' | null }) {
  const lobeSize = size === 'xs' ? 'small' : size === 'default' ? 'middle' : (size as 'large' | 'middle' | 'small' | undefined)

  return (
    <LobeInput
      className={cn(
        'selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-xs file:font-medium file:text-foreground',
        className
      )}
      data-slot="input"
      size={lobeSize}
      type={type as LobeInputProps['type']}
      {...(props as Record<string, unknown>)}
    />
  )
}

export { Input }
