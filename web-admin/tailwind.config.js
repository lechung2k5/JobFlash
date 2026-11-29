/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#2563EB',
          purple: '#6D28D9',
          dark: '#0F172A',
          card: '#1E293B',
          border: '#334155',
          success: '#10B981',
          warning: '#F59E0B',
          danger: '#EF4444',
        }
      },
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      }
    },
  },
  plugins: [],
}
