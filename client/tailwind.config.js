/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        navy: { 950: '#0b1424', 900: '#0f1b30', 800: '#16253f', 700: '#1f3354', 600: '#2a436b' },
        brand: { 50: '#eef5ff', 100: '#d9e8ff', 500: '#2f6df6', 600: '#1f57de', 700: '#1a47b8' },
      },
      boxShadow: { card: '0 1px 2px rgba(15,27,48,.06), 0 1px 3px rgba(15,27,48,.05)' },
    },
  },
  plugins: [],
};
