import { ConfigProvider, theme as antdTheme } from 'antd'
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { X } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { useTheme } from '@/themes/context'

interface OverlayViewProps {
  children: ReactNode
  onClose: () => void
  closeLabel?: string
  contentClassName?: string
  headerContent?: ReactNode
  rootClassName?: string
}

/**
 * Custom overlay that replaces the Lobe UI Modal.
 *
 * Uses CSS custom properties (--dt-*) for all visual styling so it
 * automatically adapts to theme / colour-scheme changes without relying
 * on the antd CSS-in-JS token layer that Lobe UI Modal creates via a
 * separate React portal + ConfigProvider.
 */
export function OverlayView({
  children,
  onClose,
  closeLabel,
  contentClassName,
  headerContent,
  rootClassName
}: OverlayViewProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const { resolvedMode } = useTheme()

  // Build an antd theme that forces component backgrounds to track our
  // CSS variables instead of antd's own computed palette (which can drift
  // warm/yellow against our cool-toned Nous skin). Mask + fills + primary
  // all use the cool midground (or neutral ink for the mask) so warm
  // theme primaries don't bleed through the 38% alpha and tint the page
  // yellow.
  const antdThemeConfig = useMemo(
    () => ({
      algorithm: resolvedMode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      cssVar: { key: 'overlay' },
      hashed: false,
      token: {
        colorBgBase: 'var(--dt-background)',
        colorBgContainer: 'var(--dt-card)',
        colorBgElevated: 'var(--dt-popover)',
        colorBgLayout: 'var(--dt-background)',
        colorBgSpotlight: 'var(--dt-popover)',
        colorBgMask: 'color-mix(in srgb, var(--dt-ink, #000) 38%, transparent)',
        colorBorder: 'var(--dt-border)',
        colorBorderSecondary: 'color-mix(in srgb, var(--dt-border) 60%, transparent)',
        // Fill / hover tints use the cool midground, not the (potentially
        // warm) theme primary. Otherwise Select / Input / Button hover
        // states tint the modal content yellow.
        colorFill: 'color-mix(in srgb, var(--dt-midground) 8%, transparent)',
        colorFillSecondary: 'color-mix(in srgb, var(--dt-midground) 5%, transparent)',
        colorFillTertiary: 'color-mix(in srgb, var(--dt-midground) 3%, transparent)',
        colorFillQuaternary: 'color-mix(in srgb, var(--dt-midground) 2%, transparent)',
        // Primary in the overlay uses the cool midground so Lobe UI
        // controls (Select, Input, Button) don't paint with a warm hue.
        colorPrimary: 'var(--dt-midground)',
        colorText: 'var(--dt-foreground)',
        colorTextSecondary: 'var(--dt-muted-foreground)',
        colorTextTertiary: 'color-mix(in srgb, var(--dt-muted-foreground) 80%, transparent)',
        colorTextQuaternary: 'color-mix(in srgb, var(--dt-muted-foreground) 55%, transparent)',
        colorBgTextHover: 'color-mix(in srgb, var(--dt-midground) 6%, transparent)',
        colorBgTextActive: 'color-mix(in srgb, var(--dt-midground) 8%, transparent)',
        fontFamily: 'var(--dt-font-sans)',
        fontSize: 12,
        borderRadius: 4,
        borderRadiusSM: 2,
        borderRadiusLG: 8,
      },
      components: {
        Select: {
          colorBgContainer: 'var(--dt-card)',
          colorBgElevated: 'var(--dt-popover)',
        },
        Input: {
          colorBgContainer: 'var(--dt-card)',
        },
        Button: {
          colorBgContainer: 'var(--dt-card)',
        },
      },
    }),
    [resolvedMode]
  )

  // Close on Escape key (ignore when modifier keys are held).
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.stopPropagation()
        onClose()
      }
    },
    [onClose]
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [handleKeyDown])

  // Prevent body scroll while the overlay is open.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      // Only close when clicking the backdrop itself, not the card.
      if (e.target === e.currentTarget) {
        onClose()
      }
    },
    [onClose]
  )

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      onClick={handleBackdropClick}
      role="presentation"
      style={{
        // Use the neutral ink (locked to true black) for the dim layer so
        // warm-toned theme foregrounds (e.g. Nous dark mode's cream) don't
        // tint the entire page yellow when an overlay opens.
        background: 'color-mix(in srgb, var(--dt-ink, #000) 38%, transparent)',
        backdropFilter: 'blur(2px)',
        animation: 'overlay-backdrop-in 150ms ease-out both'
      }}
    >
      <div
        ref={cardRef}
        className={cn(
          // Layout
          'relative flex w-full flex-col',
          'h-[min(85vh,720px)] max-w-[960px]',
          // Card surface — same pattern as overlayCardClass
          'rounded-lg',
          'border border-[color-mix(in_srgb,var(--dt-border)_52%,transparent)]',
          'bg-(--dt-card)',
          'shadow-[0_8px_32px_color-mix(in_srgb,var(--dt-ink)_12%,transparent),inset_0_0.0625rem_0_color-mix(in_srgb,white_18%,transparent)]',
          rootClassName
        )}
        role="dialog"
        aria-modal="true"
        style={{
          animation: 'overlay-card-in 200ms ease-out both'
        }}
      >
        <ConfigProvider getPopupContainer={() => cardRef.current ?? document.body} theme={antdThemeConfig}>
          {/* Header row: optional title content + close button */}
          <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-0">
            <div className="min-w-0 flex-1">{headerContent}</div>
            <button
              aria-label={closeLabel ?? 'Close'}
              className={cn(
                'ml-2 inline-flex h-7 items-center gap-1.5 rounded-md border border-transparent px-2 text-xs font-medium transition-colors',
                'text-(--ui-text-secondary, var(--dt-muted-foreground))',
                'hover:border-[color-mix(in_srgb,var(--dt-border)_54%,transparent)]',
                'hover:bg-[color-mix(in_srgb,var(--dt-card)_72%,transparent)]',
                'hover:text-foreground'
              )}
              onClick={onClose}
              type="button"
            >
              {closeLabel && <span>{closeLabel}</span>}
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Body — overflow-hidden here clips content, not dropdowns on the card */}
          <div
            className={cn(
              'min-h-0 flex flex-1 flex-col overflow-hidden rounded-b-lg',
              contentClassName
            )}
          >
            {children}
          </div>
        </ConfigProvider>
      </div>
    </div>,
    document.body
  )
}
