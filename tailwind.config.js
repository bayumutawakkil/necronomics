/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans-ui)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono-ui)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        display: ['var(--font-cinzel)', 'Georgia', 'serif'],
        lore: ['var(--font-crimson)', 'Georgia', 'serif'],
      },
      colors: {
        crypt: {
          950: '#07060c',
          900: '#0d0b14',
          850: '#141120',
          800: '#1c172d',
        },
        charcoal: {
          DEFAULT: '#262235',
          light: '#353049',
          dark: '#151220',
          darker: '#0d0b14',
        },
        bone: {
          DEFAULT: '#e5dec9',
          dark: '#9f9682',
        },
        blood: {
          DEFAULT: '#dc2626',
          light: '#f87171',
          dark: '#7f1d1d',
        },
        soul: {
          DEFAULT: '#9353ff',
          light: '#c4b5fd',
          dark: '#5b21b6',
        },
        moss: {
          DEFAULT: '#22c55e',
          light: '#4ade80',
          dark: '#15803d',
        },
        rot: {
          DEFAULT: '#5c4330',
          light: '#856349',
        },
      },
    },
  },
  plugins: [],
};

export default config;
