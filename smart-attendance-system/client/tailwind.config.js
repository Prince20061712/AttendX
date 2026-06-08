/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'sans-serif'] },
      colors: {
        brand: { 500: '#7c3aed', 600: '#6d28d9', 400: '#a78bfa' }
      }
    }
  },
  plugins: [],
}

