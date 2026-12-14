/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    colors: { navy: { 900: '#0a1633', 800: '#0f2049', 700: '#162c63' } },
    boxShadow: { depth: '0 20px 45px -18px rgba(15,32,73,.45)', card3d: '0 18px 35px -14px rgba(30,58,138,.35), inset 0 1px 0 rgba(255,255,255,.7)' }
  } },
  plugins: []
}
