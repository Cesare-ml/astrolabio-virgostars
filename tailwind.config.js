/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./frontend/src/**/*.{html,ts,sass}'],
  theme: {
    extend: { colors: { primary: '#1976d2', accent: '#ff9800' } },
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' }
  },
  plugins: []
};
