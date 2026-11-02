/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#2c365c",
        "primary-container": "#434d74",
        "on-primary": "#ffffff",
        "on-primary-container": "#b5bfec",
        "on-primary-fixed": "#0e193d",
        "primary-fixed": "#dce1ff",
        "primary-fixed-dim": "#bbc5f2",

        secondary: "#4f5d85",
        "secondary-container": "#c2d1fe",
        "on-secondary": "#ffffff",
        "on-secondary-fixed": "#081a3e",
        "on-secondary-fixed-variant": "#37466c",
        "on-secondary-container": "#4a5980",
        "secondary-fixed": "#dae2ff",
        "secondary-fixed-dim": "#b7c6f3",

        tertiary: "#283663",
        "tertiary-container": "#404d7c",
        "on-tertiary": "#ffffff",
        "on-tertiary-container": "#b2bff6",
        "tertiary-fixed": "#dce1ff",
        "tertiary-fixed-dim": "#b7c4fb",

        background: "#f7f9ff",
        "on-background": "#181c20",
        surface: "#f7f9ff",
        "on-surface": "#181c20",
        "on-surface-variant": "#45464e",
        "surface-variant": "#e0e2e8",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f1f3f9",
        "surface-container": "#eceef4",
        "surface-container-high": "#e6e8ee",
        "surface-container-highest": "#e0e2e8",

        outline: "#76767f",
        "outline-variant": "#c6c5cf",

        error: "#ba1a1a",
        "error-container": "#ffdad6",
        "on-error": "#ffffff",
        "on-error-container": "#93000a",

        periwinkle: "#8E9DC8",
        "periwinkle-dark": "#5C6F9D",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
        full: '9999px',
      },
      boxShadow: {
        card: '0 10px 28px -4px rgba(67, 77, 116, 0.06)',
        hero: '0 10px 28px -4px rgba(67, 77, 116, 0.14)',
        sidebar: '0 10px 28px -4px rgba(67, 77, 116, 0.18)',
        'sm-card': '0 4px 12px rgba(67, 77, 116, 0.06)',
      },
      spacing: {
        gutter: '2rem',
      }
    },
  },
  plugins: [],
}
