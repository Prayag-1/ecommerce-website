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

const neutral = {
  50: '#F9F9F7', 100: '#F3F3F0', 200: '#E5E5E0', 300: '#D4D3CC', 400: '#A3A29A',
  500: '#6F6E67', 600: '#57564F', 700: '#3F3E39', 800: '#262626', 900: '#1A1A1A', 950: '#0F0F0F'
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
        // #E5E5E0; dark: page #0F0F0F, cards #1A1A1A, borders #262626)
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
      // One type scale: page titles 32px, section titles 20px, body 15px.
      // Larger utility sizes all map to the page-title size so stray
      // headings stay on the scale.
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],     // 11px labels
        'xs': ['0.75rem', { lineHeight: '1.125rem' }],    // 12px
        'sm': ['0.875rem', { lineHeight: '1.375rem' }],   // 14px
        'base': ['0.9375rem', { lineHeight: '1.6' }],     // 15px body
        'lg': ['1.0625rem', { lineHeight: '1.55' }],      // 17px
        'xl': ['1.25rem', { lineHeight: '1.4', letterSpacing: '-0.01em' }],   // 20px section title
        '2xl': ['1.25rem', { lineHeight: '1.4', letterSpacing: '-0.01em' }],  // 20px
        '3xl': ['2rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }],     // 32px page title
        '4xl': ['2rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        '5xl': ['2.5rem', { lineHeight: '1.1', letterSpacing: '-0.025em' }],  // homepage headline only
        '6xl': ['2.5rem', { lineHeight: '1.1', letterSpacing: '-0.025em' }],
        'mobile-h1': ['1.75rem', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        'mobile-h2': ['1.25rem', { lineHeight: '1.4' }],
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
      // One card radius (12px); controls and buttons 10px
      borderRadius: {
        'sm': '0.25rem',
        DEFAULT: '0.375rem',
        'md': '0.5rem',
        'lg': '0.625rem',
        'xl': '0.75rem',
        '2xl': '0.75rem',
        '3xl': '0.75rem',
        'card': '0.75rem',
        'mobile': '0.625rem',
        'mobile-lg': '0.75rem',
        'mobile-full': '9999px',
      },
      // Mobile-optimized shadows
      // Quiet, low shadows: cards are separated by a 1px border, not glow
      boxShadow: {
        'sm': '0 1px 2px 0 rgba(26, 26, 26, 0.04)',
        DEFAULT: '0 1px 2px 0 rgba(26, 26, 26, 0.05), 0 1px 3px 0 rgba(26, 26, 26, 0.04)',
        'md': '0 2px 6px -1px rgba(26, 26, 26, 0.07)',
        'lg': '0 8px 24px -8px rgba(26, 26, 26, 0.12)',
        'xl': '0 12px 32px -12px rgba(26, 26, 26, 0.16)',
        '2xl': '0 16px 40px -16px rgba(26, 26, 26, 0.2)',
        'mobile': '0 1px 3px rgba(26, 26, 26, 0.06)',
        'mobile-lg': '0 8px 24px -8px rgba(26, 26, 26, 0.12)',
        'bottom-nav': '0 -1px 0 #E5E5E0',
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
            backgroundColor: '#0F0F0F',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: '#3F3E39',
            borderRadius: '6px',
            border: '3px solid #0F0F0F',
          },
          '&::-webkit-scrollbar-thumb:hover': {
            backgroundColor: '#57564F',
          },
          scrollbarWidth: 'auto',
          scrollbarColor: '#3F3E39 #0F0F0F',
        },
      };
      addUtilities(scrollbarUtilities, ['dark']);
    },
  ],
};
