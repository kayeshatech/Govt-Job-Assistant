/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Shades-of-Green & Colorful Semantic Palette
        starlight: '#F1FAF4', // Mint Ivory Canvas
        opaline: '#C6EBDD',   // Soft Sage Mint Border/Surface
        aurora: '#2DD4BF',    // Vibrant Teal-Mint Highlight
        wisteria: '#059669',  // Rich Emerald Green Accent
        nocturne: '#065F46',  // Deep Forest Emerald Primary
        eclipse: '#052E16',   // Pine Ink Text & Dark Footer
        gov: {
          starlight: '#F1FAF4',
          opaline: '#C6EBDD',
          aurora: '#2DD4BF',
          wisteria: '#059669',
          nocturne: '#065F46',
          eclipse: '#052E16',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 10px -2px rgba(5, 46, 22, 0.08), 0 4px 18px -4px rgba(5, 150, 105, 0.10)',
        'elevated': '0 10px 30px -4px rgba(6, 95, 70, 0.14), 0 4px 14px -2px rgba(5, 46, 22, 0.08)',
        'modal': '0 20px 44px -8px rgba(5, 46, 22, 0.25)',
      },
    },
  },
  plugins: [],
};
