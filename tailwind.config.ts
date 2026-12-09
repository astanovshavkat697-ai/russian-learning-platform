import type { Config } from 'tailwindcss';
export default {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: { extend: {
    colors: { ink: '#21221f', paper: '#fcfbfa', brown: '#54453F', blush: '#FFD3E0', peach: '#FFB583', sky: '#BBE9F2', lavender: '#BAAAD7', sage: '#C9E7B5', beige: '#E5DCD5' },
    fontFamily: { sans: ['var(--font-figtree)', 'Arial', 'sans-serif'], display: ['var(--font-jakarta)', 'Arial', 'sans-serif'] },
    boxShadow: { lift: '0 12px 30px rgba(84,69,63,.09)' }
  } },
  plugins: [],
} satisfies Config;
