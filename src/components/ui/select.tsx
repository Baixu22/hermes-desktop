import { Select as LobeSelect } from '@lobehub/ui'
import * as React from 'react'

interface SelectOption {
  label: React.ReactNode
  value: string
  disabled?: boolean
}

import { cn } from '@/lib/utils'

// shadcn-style API. The real <Select/> renders an antd LobeSelect internally;
// `<SelectValue placeholder="…">` and `<SelectTrigger className="…">` are
// stubs that forward their props to the parent <Select/> via context. That
// keeps the existing call sites working (most of the codebase uses the
// shadcn shape) while still letting the actual picker show a placeholder +
// custom trigger chrome.
interface SelectContextValue {
  setPlaceholder: (next: string) => void
  setTriggerClassName: (next: string) => void
  placeholder: string
}

const SelectContext = React.createContext<SelectContextValue | null>(null)

function useSelectContext(component: string): SelectContextValue {
  const ctx = React.useContext(SelectContext)
  if (!ctx) {
    throw new Error(`${component} must be used within <Select>.`)
  }
  return ctx
}

function Select({
  value,
  onValueChange,
  children,
  ...props
}: {
  value?: string
  onValueChange?: (value: string) => void
  children?: React.ReactNode
  disabled?: boolean
  name?: string
  placeholder?: string
}) {
  const options = React.useMemo(() => extractOptions(children), [children])
  const [placeholder, setPlaceholder] = React.useState<string>(
    typeof props.placeholder === 'string' ? props.placeholder : ''
  )
  const [triggerClassName, setTriggerClassName] = React.useState<string>('')

  // Keep the externally-provided placeholder authoritative when it changes.
  React.useEffect(() => {
    if (typeof props.placeholder === 'string' && props.placeholder !== placeholder) {
      setPlaceholder(props.placeholder)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.placeholder])

  const ctxValue = React.useMemo<SelectContextValue>(
    () => ({ placeholder, setPlaceholder, triggerClassName, setTriggerClassName }),
    [placeholder, triggerClassName]
  )

  // antd's LobeSelect ignores popupClassName on the Select itself — it lives
  // on the popup, not the trigger. We still need to give the trigger chrome a
  // class that matches the surrounding <SelectTrigger className="…"> wrapper
  // so it lines up with the rest of the form.
  return (
    <SelectContext.Provider value={ctxValue}>
      <LobeSelect
        allowClear={false}
        className={cn('text-xs', triggerClassName)}
        data-slot="select"
        onChange={val => onValueChange?.(val as string)}
        options={options}
        optionRender={option => <span>{option.label}</span>}
        placeholder={placeholder}
        popupClassName="[&_.ant-select-item]:text-xs"
        value={value ?? undefined}
        variant="outlined"
        virtual={false}
        {...props}
      />
      {/* Render children so <SelectValue> / <SelectTrigger> can register into
          the context. They produce no visible DOM. */}
      <div className="hidden">{children}</div>
    </SelectContext.Provider>
  )
}

function extractOptions(children: React.ReactNode): SelectOption[] {
  const items: SelectOption[] = []

  const visit = (node: React.ReactNode) => {
    React.Children.forEach(node, child => {
      if (!React.isValidElement(child)) return
      const props = child.props as Record<string, unknown> | undefined

      // SelectItem carries a `value` prop and a text label inside. Pick those
      // up and stop recursing — items never nest other items.
      if (typeof props?.value === 'string') {
        const labelNode = props?.children
        const label = typeof labelNode === 'string' ? labelNode : String(props.value)
        items.push({ label, value: props.value })
        return
      }

      // Recurse into wrapper elements (SelectContent / SelectTrigger / etc.)
      // so we find SelectItems nested arbitrarily deep in the JSX tree.
      const childProps = child.props as { children?: React.ReactNode } | undefined
      if (childProps?.children !== undefined && childProps.children !== null) {
        visit(childProps.children)
      }
    })
  }

  visit(children)

  return items
}

function SelectTrigger({
  className,
  children
}: {
  children?: React.ReactNode
  className?: string
  id?: string
}) {
  const { setTriggerClassName } = useSelectContext('SelectTrigger')

  React.useEffect(() => {
    setTriggerClassName(className ?? '')
    return () => setTriggerClassName('')
  }, [className, setTriggerClassName])

  return <>{children}</>
}

function SelectValue({ placeholder }: { placeholder?: string }) {
  const { setPlaceholder } = useSelectContext('SelectValue')

  React.useEffect(() => {
    if (placeholder !== undefined) {
      setPlaceholder(placeholder)
    }
  }, [placeholder, setPlaceholder])

  return null
}

function SelectContent({ children }: { children?: React.ReactNode }) {
  return <>{children}</>
}

function SelectItem({ children }: { children?: React.ReactNode; value?: string }) {
  return null
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
