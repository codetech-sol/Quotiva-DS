/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#0B6CF0',
          teal: '#0B84B8',
          sky: '#1FB4F0',
          navy: '#0C0C54',
          midnight: '#0C0C24',
          slate: '#3C3C54',
          ice: '#EAF3FF',
          line: '#CCE4FC',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 30px -18px rgba(12, 12, 84, 0.45)',
      },
    },
  },
  plugins: [],
}
