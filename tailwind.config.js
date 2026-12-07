/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: 'var(--color-midnight-canvas)',
        steel: 'var(--color-steel-plate)',
        fog: 'var(--color-fog-veil)',
        mist: 'var(--color-moon-mist)',
        frost: 'var(--color-frost-glow)',
        ice: 'var(--color-ice-highlight)',
        violet: 'var(--color-void-violet)',
        blueprint: 'var(--color-blueprint-blue)',
        ember: 'var(--color-ember-glow)',
        signal: 'var(--color-signal-blue)',
        teal: 'var(--color-deep-teal)',
        gridline: 'var(--color-gridline-blue)',
        // Compatibility aliases mapped cleanly to AuthKit Dark surfaces
        sand: 'var(--color-midnight-canvas)',
        panel: 'rgba(186, 214, 247, 0.03)',
        pack: 'rgba(199, 211, 234, 0.06)',
        ink: 'var(--color-frost-glow)',
        brick: 'var(--color-void-violet)',
        pill: 'rgba(5, 6, 15, 0.97)',
        btn: 'rgba(186, 214, 247, 0.06)',
      },
      fontFamily: {
        display: ['"Coolvetica"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        serif: ['"Coolvetica"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
