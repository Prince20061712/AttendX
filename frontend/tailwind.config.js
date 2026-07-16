/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './admin/**/*.html',
    './assets/js/**/*.js'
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