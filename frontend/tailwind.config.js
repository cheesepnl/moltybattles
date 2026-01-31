/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#EF4444',
        secondary: '#DC2626',
        dark: '#0a0a0a',
        'dark-light': '#1a1a1a'
      },
      fontFamily: {
        mono: ['Courier New', 'monospace']
      }
    },
  },
  plugins: [],
}
