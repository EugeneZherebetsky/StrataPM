/** @type {import('tailwindcss').Config} */
// Tailwind v3 on purpose: the prototype was built against the v3 Play CDN,
// so v3 renders it identically. Classes in public/js/app.js are scanned too,
// because the app builds most of its markup from JS template strings.
export default {
  content: ['./index.html', './public/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 500: '#6366f1',
          600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81',
        },
      },
    },
  },
  plugins: [],
};
