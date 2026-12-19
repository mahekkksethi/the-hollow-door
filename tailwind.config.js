/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        ornate: ['"Cinzel Decorative"', 'Cinzel', 'serif'],
        lore: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#040405',
          900: '#09090b',
          850: '#0f0e0d',
          800: '#161412',
          700: '#211e1b',
        },
        stone: {
          edge: '#342e28',
          carved: '#4a4138',
        },
        bronze: {
          dim: '#5e482d',
          DEFAULT: '#8c6d46',
          bright: '#b8935e',
        },
        gold: {
          aged: '#d4af6a',
          pale: '#eed6a1',
        },
        blood: {
          deep: '#450d10',
          DEFAULT: '#7f1d22',
          bright: '#b83239',
        },
        parchment: {
          DEFAULT: '#e4dccb',
          muted: '#a89f8d',
          dim: '#6e6659',
        },
      },
    },
  },
  plugins: [],
};
