// Tailwind setup for the site (task 6: no more Tailwind CDN).
// Build (from the tools folder): npm ci && npm run build:css   -> writes ../styles.css
// The workflow .github/workflows/csp-hash.yml rebuilds styles.css on every push to main that touches index.html.
// Tailwind only keeps the classes it finds written in index.html. Never build a class name from pieces
// in JS (e.g. 'bg-' + color): write the full name, or add it to the safelist below.
module.exports = {
  content: { relative: true, files: ['../index.html'] },
  darkMode: 'class',
  safelist: [
    // toggled from JS (they are also written in index.html, listed here to be safe)
    'hidden', 'flex', 'dark', 'bg-brand', 'text-obsidian', 'font-black', 'font-bold', 'text-slate-300',
    'hover:bg-white/10', 'text-amber-400', 'pointer-events-none', 'opacity-60', 'opacity-70',
    'border-brand', 'bg-brand/10', 'border-slate-200', 'dark:border-white/15',
  ],
  theme: {
    extend: {
      fontFamily: {
        cairo: ['Cairo', 'sans-serif'],
        num: ['Space Grotesk', 'Cairo', 'sans-serif'],
      },
      colors: {
        obsidian: '#090D16',
        surface: '#111827',
        surfaceLight: '#1E293B',
        brand: 'rgb(var(--brand-rgb) / <alpha-value>)',
        brandBright: 'rgb(var(--brand-bright-rgb) / <alpha-value>)',
        indigoTech: '#6366F1',
      },
      boxShadow: {
        brandGlow: '0 0 28px -5px rgba(var(--brand-rgb), 0.42)',
        indigoGlow: '0 0 28px -5px rgba(99, 102, 241, 0.35)',
      },
    },
  },
};
