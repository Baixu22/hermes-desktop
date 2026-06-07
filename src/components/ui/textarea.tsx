import { TextArea as LobeTextArea } from '@lobehub/ui'
import * as React from 'react'

import { cn } from '@/lib/utils'

function Textarea({ className, size: _size, ref: _ref, ...props }: React.ComponentProps<'textarea'> & { size?: 'default' | 'lg' | 'sm' | 'xs' | null }) {
  return (
    <LobeTextArea
      className={cn('min-h-16', className)}
      data-slot="textarea"
      rows={3}
      shadow={false}
      style={{
        resize: 'vertical'
      }}
      {...(props as Record<string, unknown>)}
    />
  )
}

export { Textarea }
