import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Codicon } from '@/components/ui/codicon'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { cn } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptics'
import { titlebarButtonClass } from '@/app/shell/titlebar'

import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type SupportedLanguage } from './languages'
import { useLanguage } from './use-language'

const LANGUAGE_OPTIONS = SUPPORTED_LANGUAGES.map(id => ({ id, label: LANGUAGE_LABELS[id] }))

interface LanguageSwitcherProps {
  compact?: boolean
  variant?: 'segmented' | 'dropdown'
}

const COMPACT_LABELS: Record<SupportedLanguage, string> = {
  en: 'EN',
  zh: '中'
}

export function LanguageSwitcher({ compact = false, variant = 'segmented' }: LanguageSwitcherProps) {
  const [language, setLanguage] = useLanguage()

  if (variant === 'dropdown') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label="Switch language"
            className={cn(
              titlebarButtonClass,
              'h-(--titlebar-control-height) w-auto gap-1 rounded-[4px] px-1.5 text-[0.6875rem] font-medium [&_.codicon]:text-[0.875rem]'
            )}
            variant="ghost"
          >
            <Codicon name="globe" />
            <span>{COMPACT_LABELS[language]}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom">
          <DropdownMenuRadioGroup
            onValueChange={id => {
              triggerHaptic('selection')
              setLanguage(id as SupportedLanguage)
            }}
            value={language}
          >
            {SUPPORTED_LANGUAGES.map(id => (
              <DropdownMenuRadioItem key={id} value={id}>
                {LANGUAGE_LABELS[id]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <SegmentedControl
      className={compact ? 'h-[18px] border border-(--ui-stroke-tertiary) bg-transparent' : undefined}
      onChange={id => {
        triggerHaptic('selection')
        setLanguage(id as SupportedLanguage)
      }}
      options={LANGUAGE_OPTIONS}
      value={language}
    />
  )
}
