/**
 * Tailwind / NativeWind config — Lunettiq iPad
 *
 * SOURCE OF TRUTH: GET https://lunettiq.bentspline.com/api/design/native
 * (public, no auth required — same data served to storefront CSS)
 *
 * These are STATIC FALLBACK values used by NativeWind for className resolution
 * and the first render frame. At runtime, DesignTokenProvider fetches live values
 * from the API and applies them. If the API returns a different version hash,
 * the app re-applies the new values.
 *
 * Last synced: 2026-07-29 (API version 77f8561f)
 *
 * PHASE D (2026-10-16): staff chrome now follows Found UI (the Builder's system).
 * Lunettiq storefront values remain for `brand` and client-facing content.
 *
 * BRAND SEMANTICS (Lunettiq-specific — differs from typical convention):
 *   brand  = identity color (#023891 blue) — filter highlights, branding moments, active states
 *   accent = interactive dark (#1D1F21) — buttons, selected tabs, pressed states
 *   The primary CTA per screen uses `accent` (dark), NOT brand. Brand appears sparingly.
 *
 * DO NOT hardcode hex values in component code. Use className tokens only.
 * LINT: audit-design-drift.ts rejects bare hex/rgba in style props.
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // ─── Foundry storefront tokens — GET /api/design/native v77f8561f ──
        //
        // Key structure matches NativeWind className usage:
        //   bg-bg-page         → colors.bg.page
        //   text-text-primary   → colors.text.primary
        //   border-border       → colors.border.DEFAULT
        //   bg-brand            → colors.brand.DEFAULT
        //   bg-accent           → colors.accent.DEFAULT

        // ─── Found UI (Builder) chrome — foundry/src/app/globals.css, OKLCH → hex ──
        // White first: pages, cards and panels are white; depth comes from hairlines
        // and elevation, never grey fills. `muted`/`subtle` are for accents only
        // (selected segment, pressed row, input well). See docs/v2/02-design-parity.md.

        // Backgrounds → bg-bg-{key}
        // Phase R8 (glass): pages are see-through to the drifting backdrop; panels are
        // frosted white over it; pressed/selected states are a faint warm tint, not grey.
        // Phase G ("Gallery", docs/v2/10-design-language.md): see-through pages over a
        // warm graphite room; supporting content on borderless plates a shade lighter.
        bg: {
          page:            'transparent',
          surface:         'rgba(255, 255, 255, 0.045)', // plate
          'surface-hover': 'rgba(255, 255, 255, 0.08)',
          muted:           'rgba(255, 255, 255, 0.06)',  // accents only
          subtle:          'rgba(255, 255, 255, 0.06)',  // accents only (alias)
          inverse:         '#FFFFFF',
          elevated:        'rgba(255, 255, 255, 0.10)',  // secondary pills, inputs
          solid:           'rgba(255, 255, 255, 0.16)',  // pressed control
          overlay:         'rgba(0, 0, 0, 0.45)',
        },

        // Text → text-text-{key}
        text: {
          primary:   '#FFFFFF',
          secondary: 'rgba(255, 255, 255, 0.66)',
          tertiary:  'rgba(255, 255, 255, 0.5)',
          muted:     'rgba(255, 255, 255, 0.5)',
          dim:       'rgba(255, 255, 255, 0.36)',
          inverse:   '#0F1724',   // text on a white surface
          link:      '#FFFFFF',
          error:     '#FF7A7A',
        },

        // Borders → border-border, border-border-{key}
        border: {
          DEFAULT: 'rgba(255, 255, 255, 0.08)', // inputs and the rare rule; plates have none
          hover:   'rgba(255, 255, 255, 0.22)',
          strong:  'rgba(255, 255, 255, 0.22)',
          inverse: 'rgba(15, 23, 36, 0.12)',
        },

        // Glass rim: the bright edge that makes a pane read as glass → border-rim
        rim: 'rgba(255, 255, 255, 0)',  // Phase G: no outlines on plates or pills

        // Focus ring → ring-focus-ring
        'focus-ring': 'rgba(255, 255, 255, 0.5)',  // --ring

        // Brand (Lunettiq blue — identity moments only, from the storefront)
        brand: {
          DEFAULT: '#023891',
          hover:   '#022e78',
          text:    '#FFFFFF',
          soft:    'rgba(2, 56, 145, 0.08)',
        },

        // Accent = Found UI --primary: the one primary action per view
        accent: {
          DEFAULT: '#FFFFFF',
          hover:   'rgba(255, 255, 255, 0.86)',
          text:    '#0F1724',
        },

        // Status (Found UI): text colour, soft background, ring
        error:          '#FF7A7A',
        'error-soft':   'rgba(255, 122, 122, 0.16)',
        'error-ring':   'rgba(255, 122, 122, 0.4)',
        success:        '#5EE0A6',
        'success-soft': 'rgba(94, 224, 166, 0.16)',
        'success-ring': 'rgba(94, 224, 166, 0.4)',
        warning:        '#F6BE7A',
        'warning-soft': 'rgba(246, 190, 122, 0.16)',
        'warning-ring': 'rgba(246, 190, 122, 0.4)',
        // Info is the brand blue's light shade (blue 300 in src/ui/glass/tokens.ts), not a sky blue.
        info:           '#8FB5F0',
        'info-soft':    'rgba(143, 181, 240, 0.16)',
        'info-ring':    'rgba(143, 181, 240, 0.4)',

        // Commerce
        sale:      '#E7000B',
        'sold-out': '#71717A',
        limited:   '#7C6F64',

        // Skeleton → bg-skeleton-bg, bg-skeleton-shimmer
        skeleton: {
          bg:      'rgba(255, 255, 255, 0.08)',
          shimmer: 'rgba(255, 255, 255, 0.14)',
        },

        // ─── Legacy names (old navy/green palette) ─────────────────────────────
        // These were used in ~79 places but never existed, so they rendered
        // nothing. Aliased to the nearest Found UI token until each screen is
        // migrated in Phase D; audit:design reports any remaining use.
        navy:     '#171717',
        green:    '#008053',
        blue:     '#2E6FD6',
        warmGrey: '#E4E4E7',
        offWhite: '#FFFFFF',
        charcoal: '#0A0A0A',
        muted:    '#F7F7F7',

        // ─── iPad-specific semantic tokens ────────────────────────────────────
        // Derived from the Foundry storefront tokens above. No new raw colors.
        // These enable wireframe-specific UI concepts not in the storefront.

        // Verdicts (fitting session) → bg-verdict-loved, text-verdict-liked, etc.
        verdict: {
          loved:    '#008053',                  // = success
          liked:    '#023891',                  // = brand
          unsure:   '#C76A18',                  // = warning
          rejected: '#71717A',                  // = text-muted
        },

        // Privacy mode strips → bg-mode-staff, bg-mode-client
        mode: {
          staff:  '#023891',  // = brand (2pt strip)
          client: '#008053',  // = success (6pt strip + CLIENT VIEW)
        },

        // Staff chrome (dark panels) → bg-chrome-bg, text-chrome-text, border-chrome-border
        chrome: {
          bg:     '#171717',                    // = bg-inverse
          text:   '#FFFFFF',                    // = text-inverse
          border: 'rgba(255, 255, 255, 0.18)', // = border-inverse
        },
      },

      // ─── Typography — from /api/design/native.typeScale (v77f8561f) ──────
      //
      // Lunettiq's scale spans 10px–64px. The storefront uses a tighter range
      // (body 12–18px) but display sizes go up to 64px for hero moments.
      //
      // Font: General Sans (variable, 200–700). Body/captions use body family,
      // display/heading use display family — both resolve to General Sans.
      //
      // iPad note: body-lg (16px) is the default body text for staff UI.
      // Client-visible mode uses body-xl (18px) for accessibility (17pt min).
      //
      // Letter-spacing values are in em — NativeWind converts to pts at render.
      // Weight 400 is the system default; 500+ used only on interactive controls.
      fontSize: {
        // Found UI hierarchy (title / heading / section / body / caption), one step
        // larger for touch and for clients without glasses. Floor: 14px (13px only
        // for uppercase micro-labels). Titles are medium weight, like the Builder.
        // Phase R6: display sizes lighter and a touch larger (museum labels, not dashboards).
        'display-xxl': ['60px', { lineHeight: '64px', fontWeight: '300', letterSpacing: '-0.025em' }],
        'display-xl':  ['44px', { lineHeight: '50px', fontWeight: '300', letterSpacing: '-0.02em' }],
        'display-lg':  ['34px', { lineHeight: '40px', fontWeight: '400', letterSpacing: '-0.015em' }],  // page title
        'display-md':  ['28px', { lineHeight: '34px', fontWeight: '400', letterSpacing: '-0.01em' }],
        'display-sm':  ['24px', { lineHeight: '30px', fontWeight: '400', letterSpacing: '-0.005em' }],

        'heading-xl':  ['20px', { lineHeight: '28px', fontWeight: '500' }],                          // panel title
        'heading-lg':  ['18px', { lineHeight: '26px', fontWeight: '500' }],                          // row title
        'heading-md':  ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'heading-sm':  ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'heading-xs':  ['14px', { lineHeight: '20px', fontWeight: '500' }],

        'body-xl':     ['18px', { lineHeight: '28px', fontWeight: '400' }],  // client-visible
        'body-lg':     ['16px', { lineHeight: '24px', fontWeight: '400' }],  // staff body
        'body-md':     ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-sm':     ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-xs':     ['14px', { lineHeight: '20px', fontWeight: '400' }],

        'price':       ['16px', { lineHeight: '24px', fontWeight: '500' }],

        'caption-lg':  ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'caption-md':  ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'caption-sm':  ['13px', { lineHeight: '18px', fontWeight: '500', letterSpacing: '0.06em' }],  // micro-label
        'caption-xs':  ['13px', { lineHeight: '18px', fontWeight: '500', letterSpacing: '0.06em' }],
      },

      // ─── Font families — from /api/design/native.fonts ─────────────────
      // General Sans is a variable-weight font (200–700) from Fontshare.
      // One .ttf file covers all weights. Downloaded at boot, cached in MMKV.
      // The Builder uses Inter with the Apple system font as its fallback. On iOS
      // the system font (SF Pro, which Inter is modelled on) gives real weights
      // and Dynamic Type; "General Sans" was configured but never loaded.
      fontFamily: {
        sans:    ['System'],
        display: ['System'],
        mono:    ['System'],  // numbers: Builder uses tabular figures, not a monospace face
      },

      // ─── Spacing — from /api/design/native.spacing ───────────────────────
      spacing: {
        xs:   '4px',
        sm:   '8px',
        md:   '16px',
        lg:   '24px',
        xl:   '32px',
        '2xl': '48px',
      },

      // ─── Radius — from /api/design/native.radius ─────────────────────────
      // NOTE: Lunettiq storefront is sharp-edged — buttons and cards often use
      // radius 0. These tokens exist for elements that need rounding (pills,
      // avatars, specific interactive states). Don't apply radius-lg to buttons.
      // Found UI: 8px controls, 10px cards/panels (--radius 0.625rem), pills full.
      borderRadius: {
        sm:   '6px',
        md:   '8px',
        lg:   '10px',
        xl:   '12px',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
