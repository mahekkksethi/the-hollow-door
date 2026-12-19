/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Cinzel', 'serif'],
        lore: ['"Cormorant Garamond"', 'serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        hollow: {
          bg: '#07070b',
          panel: '#101018',
          border: '#252338',
          purple: '#8b5cf6',
          silver: '#cbd5e1',
          ember: '#f59e0b',
          crimson: '#ef4444',
        },
      },
    },
  },
  plugins: [],
};
