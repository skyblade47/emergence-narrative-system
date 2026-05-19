/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{js,ts,jsx,tsx,html}'],
  theme: {
    extend: {
      colors: {
        stone: {
          850: '#1c1917',
          900: '#1a1815',
          950: '#0f0e0d'
        }
      }
    }
  },
  plugins: []
}
