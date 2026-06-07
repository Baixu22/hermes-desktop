/**
 * Lobe UI theme bridge for Hermes Desktop.
 *
 * Maps our existing CSS custom properties (--dt-* / --theme-*) to the
 * antd-style token system that @lobehub/ui consumes internally.
 *
 * The CSS variable references are resolved at paint time by the browser,
 * so theme switches (light/dark, skin changes) propagate automatically
 * without needing to re-mount the Lobe UI ThemeProvider.
 *
 * See dev_plan.md §3 for the full mapping table.
 */

import type { ThemeProviderProps } from '@lobehub/ui'

/**
 * Custom token overrides that bridge Hermes CSS variables into the
 * Lobe UI / antd-style token system.
 *
 * Usage: pass this as the `customToken` prop of `<ThemeProvider>`.
 */
export const hermesCustomToken: ThemeProviderProps['customToken'] = () => ({
  // ─── Brand / accent ──────────────────────────────────────────────
  // Use the theme's midground (cool accent) for Lobe UI primary instead
  // of the theme's primary, which can be a warm/decorative colour
  // (e.g. Nous dark mode's PSYCHE_WARM cream). Otherwise interactive
  // controls (Select, Input focus, Button) tint the page yellow.
  colorPrimary: 'var(--dt-midground)',
  colorPrimaryHover: 'color-mix(in srgb, var(--dt-midground) 85%, transparent)',
  colorPrimaryActive: 'color-mix(in srgb, var(--dt-midground) 75%, transparent)',
  colorPrimaryBg: 'color-mix(in srgb, var(--dt-midground) 6%, var(--dt-card))',
  colorPrimaryBgHover: 'color-mix(in srgb, var(--dt-midground) 10%, var(--dt-card))',
  colorPrimaryBorder: 'color-mix(in srgb, var(--dt-midground) 20%, transparent)',
  colorPrimaryBorderHover: 'color-mix(in srgb, var(--dt-midground) 35%, transparent)',
  colorPrimaryText: 'var(--dt-midground)',
  colorPrimaryTextHover: 'color-mix(in srgb, var(--dt-midground) 85%, transparent)',

  // ─── Backgrounds ─────────────────────────────────────────────────
  colorBgBase: 'var(--dt-background)',
  colorBgElevated: 'var(--dt-popover)',
  colorBgContainer: 'var(--dt-card)',
  colorBgLayout: 'var(--dt-background)',
  colorBgSpotlight: 'var(--dt-popover)',
  // Modal mask uses the neutral ink (true black) instead of the theme's
  // foreground. Warm theme foregrounds (e.g. Nous dark's cream) would
  // otherwise bleed through the 38% alpha and tint the page yellow.
  colorBgMask: 'color-mix(in srgb, var(--dt-ink, #000) 38%, transparent)',

  // ─── Text ────────────────────────────────────────────────────────
  colorTextBase: 'var(--dt-foreground)',
  colorText: 'var(--dt-foreground)',
  colorTextSecondary: 'var(--dt-muted-foreground)',
  colorTextTertiary: 'color-mix(in srgb, var(--dt-muted-foreground) 80%, transparent)',
  colorTextQuaternary: 'color-mix(in srgb, var(--dt-muted-foreground) 55%, transparent)',

  // ─── Borders ─────────────────────────────────────────────────────
  colorBorder: 'var(--dt-border)',
  colorBorderSecondary: 'color-mix(in srgb, var(--dt-border) 60%, transparent)',

  // ─── Fill / accent surfaces ──────────────────────────────────────
  // Use the cool midground for fill tints so warm theme primaries don't
  // bleed into hover/active surfaces inside modals.
  colorFill: 'color-mix(in srgb, var(--dt-midground) 8%, transparent)',
  colorFillSecondary: 'color-mix(in srgb, var(--dt-midground) 5%, transparent)',
  colorFillTertiary: 'color-mix(in srgb, var(--dt-midground) 3%, transparent)',
  colorFillQuaternary: 'color-mix(in srgb, var(--dt-midground) 2%, transparent)',

  // ─── Text-fill surfaces (hover on text buttons, menu items, etc.) ─
  colorBgTextHover: 'color-mix(in srgb, var(--dt-midground) 6%, transparent)',
  colorBgTextActive: 'color-mix(in srgb, var(--dt-midground) 8%, transparent)',

  // ─── Link ────────────────────────────────────────────────────────
  colorLink: 'var(--dt-midground)',
  colorLinkHover: 'color-mix(in srgb, var(--dt-midground) 80%, transparent)',

  // ─── Semantic ────────────────────────────────────────────────────
  colorError: 'var(--dt-destructive)',
  colorErrorHover: 'color-mix(in srgb, var(--dt-destructive) 85%, transparent)',
  colorSuccess: 'var(--dt-midground)',
  colorWarning: 'var(--dt-destructive)',

  // ─── Focus ───────────────────────────────────────────────────────
  // Use the cool midground for the Lobe UI focus ring. The theme ring
  // can be a warm decorative colour (Nous dark's cream) and would tint
  // the page yellow when controls are focused inside modals.
  colorFocus: 'var(--dt-midground)',

  // ─── Typography ──────────────────────────────────────────────────
  fontFamily: 'var(--dt-font-sans)',
  fontFamilyCode: 'var(--dt-font-mono)',
  fontSize: 12,

  // ─── Radius ──────────────────────────────────────────────────────
  borderRadius: 4,
  borderRadiusSM: 2,
  borderRadiusLG: 8,

  // ─── Shadows ─────────────────────────────────────────────────────
  // Use the neutral ink (true black) for shadow ring layers so warm theme
  // foregrounds (Nous dark's cream) don't tint the antd shadows yellow.
  boxShadow: 'var(--shadow-sm, 0 0 0 1px color-mix(in srgb, var(--dt-ink) 6%, transparent), 0 2px 8px color-mix(in srgb, #000 4%, transparent))',
  boxShadowSecondary: 'var(--shadow-md, 0 0 0 1px color-mix(in srgb, var(--dt-ink) 8%, transparent), 0 4px 16px color-mix(in srgb, #000 8%, transparent))',
})

/**
 * Custom stylish overrides — reusable style fragments keyed by name.
 * Lobe UI components can reference these via `useStyles`.
 */
export const hermesCustomStylish: ThemeProviderProps['customStylish'] = ({ token }) => ({
  hermesInputChrome: {
    background: 'transparent',
    border: `1px solid ${token.colorBorder}`,
    borderRadius: token.borderRadiusSM,
    fontSize: token.fontSize,
    lineHeight: '1rem',
    color: token.colorText,
    outline: 'none',
    transition: 'border-color 0.15s, box-shadow 0.15s',
    '&:focus': {
      borderColor: token.colorPrimary,
      boxShadow: `0 0 0 2px color-mix(in srgb, ${token.colorPrimary} 20%, transparent)`,
    },
  },
})

/**
 * Neutral color palette selection for Lobe UI.
 * 'slate' is the closest match to our existing muted grays.
 */
export const LOBE_NEUTRAL_COLOR = 'slate' as const

/**
 * Primary color palette selection for Lobe UI.
 * 'blue' is the default; we override via customToken with our --dt-primary.
 */
export const LOBE_PRIMARY_COLOR = 'blue' as const
