/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#05070b',
          900: '#0a0e17',
          800: '#111827',
          700: '#1c2536'
        },
        tactical: {
          crimson: '#ef4444',
          amber: '#f59e0b',
          orange: '#f97316',
          cyan: '#06b6d4',
          emerald: '#10b981'
        }
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
      }
    }
  },
  plugins: []
};
