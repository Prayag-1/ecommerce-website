import { readFileSync } from 'fs';

// Brand colours and fonts are set in store.config.json
const store = JSON.parse(readFileSync(new URL('./store.config.json', import.meta.url), 'utf8'));

// A palette in the config is either a 50-950 shade map or one hex colour.
// For a single colour, lighter and darker shades are mixed with white/black.
const mix = (hex, target, amount) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return '#' + c.map(v => Math.round(v + (target - v) * amount).toString(16).padStart(2, '0')).join('');
};
const SHADES = { 50: [255, 0.95], 100: [255, 0.9], 200: [255, 0.75], 300: [255, 0.55], 400: [255, 0.3], 500: [0, 0], 600: [0, 0.15], 700: [0, 0.3], 800: [0, 0.45], 900: [0, 0.6], 950: [0, 0.75] };
const brandPalette = (name) => {
  const value = store.colors?.[name];
  if (!value) throw new Error(`store.config.json: colors.${name} is missing`);
  if (typeof value === 'object') return value;
  return Object.fromEntries(Object.entries(SHADES).map(([k, [t, a]]) => [k, mix(value, t, a)]));
};

// Cool neutrals. 50 = page background (#F7F9FC), 200 = borders (#DCE4EF),
// 500 = secondary text (#64748B), 600 = body text (#526176),
// 900 = Deep Navy for headings (#152A45)
const neutral = {
  50: '#F7F9FC', 100: '#EEF2F8', 200: '#DCE4EF', 300: '#C3CEDD', 400: '#94A3B8',
  500: '#64748B', 600: '#526176', 700: '#3A4A61', 800: '#24364F', 900: '#152A45', 950: '#0B1627'
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{html,js,jsx,ts,tsx}"],
  darkMode: 'class',
  theme: {
    // Establishing mobile-first breakpoints
    screens: {
      'xs': '380px',    // Extra small devices
      'sm': '640px',    // Small devices
      'md': '768px',    // Medium devices
      'lg': '1024px',   // Large devices
      'xl': '1280px',   // Extra large devices
      '2xl': '1536px',  // 2X large devices
    },
    extend: {
      colors: {
        // Brand palettes come from store.config.json
        primary: brandPalette('primary'),
        secondary: brandPalette('secondary'),
        accent: brandPalette('accent'),
        // New admin color scheme
        // Warm neutrals used everywhere (page #FFFFFF, cards #F9F9F7, borders
        // #E5E5E0; dark: page #0B1627, cards #1A1A1A, borders #262626)
        gray: neutral,
        slate: neutral,
        neutral,
        stone: neutral,
        zinc: neutral,
        // No purple: anything that asked for purple/indigo/violet/pink gets
        // the secondary (pine) colour
        purple: brandPalette('secondary'),
        violet: brandPalette('secondary'),
        indigo: brandPalette('secondary'),
        pink: brandPalette('primary'),
        fuchsia: brandPalette('primary'),
        // Admin and vendor areas use the same neutrals and brand colours
        admin: {
          slate: { DEFAULT: neutral[500], ...neutral },
          ucla: { DEFAULT: brandPalette('primary')[500], ...brandPalette('primary') },
          cerulean: { DEFAULT: brandPalette('secondary')[500], ...brandPalette('secondary') },
          prussian: { DEFAULT: neutral[900], ...neutral },
          indigo: { DEFAULT: brandPalette('accent')[500], ...brandPalette('accent') },
          sky: { DEFAULT: brandPalette('secondary')[300], ...brandPalette('secondary') },
          light: { DEFAULT: brandPalette('accent')[100], ...brandPalette('accent') },
        }
      },
      fontFamily: {
        sans: [store.fonts?.body || 'Inter', 'sans-serif'],
        heading: [store.fonts?.heading || store.fonts?.body || 'Poppins', 'sans-serif'],
      },
      // Enhanced typography scale for mobile-first design
      // Type scale (Inter body 15px, Manrope headings). Headings step up on
      // larger screens via responsive classes, not ad-hoc sizes.
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],                         // 11
        'xs': ['0.75rem', { lineHeight: '1.125rem' }],                        // 12
        'sm': ['0.875rem', { lineHeight: '1.375rem' }],                       // 14
        'base': ['0.9375rem', { lineHeight: '1.6' }],                         // 15 body
        'lg': ['1.0625rem', { lineHeight: '1.55' }],                          // 17
        'xl': ['1.25rem', { lineHeight: '1.4', letterSpacing: '-0.01em' }],   // 20
        '2xl': ['1.5rem', { lineHeight: '1.3', letterSpacing: '-0.015em' }],  // 24 section titles
        '3xl': ['1.875rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }], // 30
        '4xl': ['2.25rem', { lineHeight: '1.15', letterSpacing: '-0.025em' }],// 36 page titles
        '5xl': ['2.875rem', { lineHeight: '1.08', letterSpacing: '-0.03em' }],// 46 hero
        '6xl': ['3.5rem', { lineHeight: '1.05', letterSpacing: '-0.035em' }], // 56 hero (wide)
        'mobile-h1': ['1.75rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        'mobile-h2': ['1.375rem', { lineHeight: '1.3' }],
        'mobile-h3': ['1.0625rem', { lineHeight: '1.45' }],
        'mobile-h4': ['0.9375rem', { lineHeight: '1.5' }],
        'mobile-body': ['0.9375rem', { lineHeight: '1.6' }],
        'mobile-small': ['0.8125rem', { lineHeight: '1.45' }],
      },
      // Enhanced spacing system for mobile-first design
      spacing: {
        // Base spacing units
        '0': '0',
        'px': '1px',
        '0.5': '0.125rem',  // 2px
        '1': '0.25rem',     // 4px
        '1.5': '0.375rem',  // 6px
        '2': '0.5rem',      // 8px - minimum touch target padding
        '2.5': '0.625rem',  // 10px
        '3': '0.75rem',     // 12px - standard mobile inner spacing
        '3.5': '0.875rem',  // 14px
        '4': '1rem',        // 16px - standard mobile container padding
        // Mobile-optimized larger spaces
        '18': '4.5rem',     // 72px
        '72': '18rem',      // 288px
        '84': '21rem',      // 336px
        '96': '24rem',      // 384px
        // Touch-friendly spacing
        'touch-min': '2.75rem',     // 44px - minimum touch target
        'touch-safe': '3rem',       // 48px - comfortable touch target
        'touch-large': '3.5rem',    // 56px - large touch target
      },
      // Mobile-optimized height units
      height: {
        'screen-safe': 'calc(100vh - env(safe-area-inset-bottom))',
        'screen-nav': 'calc(100vh - 4rem)', // Accounts for bottom navigation
        'header': '3.5rem',    // 56px - mobile header height
        'nav-item': '3rem',    // 48px - navigation item height
      },
      // Mobile-safe padding
      padding: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      // Enhanced border radius for mobile UI
      // Radii: controls 8px, cards 12px, large panels 16px. Pills only for
      // counters and chips.
      borderRadius: {
        'sm': '0.25rem',
        DEFAULT: '0.375rem',
        'md': '0.375rem',
        'lg': '0.5rem',
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1rem',
        'card': '0.75rem',
        'panel': '1rem',
        'mobile': '0.5rem',
        'mobile-lg': '0.75rem',
        'mobile-full': '9999px',
      },
      // Mobile-optimized shadows
      // Soft, navy-tinted elevation; borders do most of the separating
      boxShadow: {
        'sm': '0 1px 2px 0 rgba(21, 42, 69, 0.05)',
        DEFAULT: '0 1px 3px 0 rgba(21, 42, 69, 0.07), 0 1px 2px -1px rgba(21, 42, 69, 0.05)',
        'md': '0 4px 12px -2px rgba(21, 42, 69, 0.08)',
        'lg': '0 12px 28px -8px rgba(21, 42, 69, 0.16)',
        'xl': '0 20px 40px -12px rgba(21, 42, 69, 0.2)',
        '2xl': '0 28px 56px -16px rgba(21, 42, 69, 0.24)',
        'card-hover': '0 10px 24px -10px rgba(21, 42, 69, 0.18)',
        'mobile': '0 1px 3px rgba(21, 42, 69, 0.07)',
        'mobile-lg': '0 12px 28px -8px rgba(21, 42, 69, 0.16)',
        'bottom-nav': '0 -1px 0 #DCE4EF',
      },
      // Container configurations for mobile
      container: {
        center: true,
        padding: {
          DEFAULT: '1rem',     // 16px padding by default
          'xs': '1rem',        // 16px for extra small
          'sm': '1.5rem',      // 24px for small
          'md': '2rem',        // 32px for medium
          'lg': '4rem',        // 64px for large
          'xl': '5rem',        // 80px for extra large
          '2xl': '6rem',       // 96px for 2xl
        },
      },
      // Z-index scale for mobile elements
      zIndex: {
        'behind': -1,
        'default': 1,
        'sticky': 100,
        'header': 1000,
        'modal': 1100,
        'overlay': 1200,
        'toast': 1300,
        'tooltip': 1400,
      },
    },
  },
  // Add default variants for mobile-first approach
  variants: {
    extend: {
      padding: ['responsive', 'hover', 'focus'],
      margin: ['responsive', 'first', 'last'],
      width: ['responsive', 'hover', 'focus'],
      height: ['responsive'],
      backgroundColor: ['responsive', 'hover', 'focus', 'active'],
      textColor: ['responsive', 'hover', 'focus', 'active'],
      scale: ['responsive', 'hover', 'focus', 'active'],
      opacity: ['responsive', 'hover', 'focus', 'active', 'group-hover'],
      translate: ['responsive', 'hover', 'focus', 'active'],
    },
  },
  plugins: [
    function({ addUtilities }) {
      const scrollbarUtilities = {
        '.scrollbar-admin': {
          '&::-webkit-scrollbar': {
            width: '12px',
            height: '12px',
          },
          '&::-webkit-scrollbar-track': {
            backgroundColor: '#0B1627',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: '#3A4A61',
            borderRadius: '6px',
            border: '3px solid #0B1627',
          },
          '&::-webkit-scrollbar-thumb:hover': {
            backgroundColor: '#526176',
          },
          scrollbarWidth: 'auto',
          scrollbarColor: '#3A4A61 #0B1627',
        },
      };
      addUtilities(scrollbarUtilities, ['dark']);
    },
  ],
};
