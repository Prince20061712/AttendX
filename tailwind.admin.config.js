/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './frontend pages/admin/**/*.html',
    './frontend pages/assets/js/**/*.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif']
      }
    }
  },
  corePlugins: {
    preflight: false
  }
};