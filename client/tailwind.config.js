/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Chrome — driven by CSS variables so the theme can flip (see index.css).
        ink: v('--c-ink'),
        panel: v('--c-panel'),
        panel2: v('--c-panel2'),
        line: v('--c-line'),
        sub: v('--c-sub'),
        text: v('--c-text'),
        // Brand — violet primary, amber secondary.
        brand: v('--c-brand'),
        brand2: v('--c-brand2'),
        // Channel accents (data-driven, vivid in both themes).
        stack: '#22d3ee',
        vault: '#c79a4b',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--c-brand) / 0.4), 0 8px 30px -8px rgb(var(--c-brand) / 0.45)',
        card: 'var(--shadow-card)',
      },
      keyframes: {
        'fade-in': { '0%': { opacity: 0, transform: 'translateY(4px)' }, '100%': { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-in': 'fade-in 0.2s ease-out' },
    },
  },
  plugins: [],
};
