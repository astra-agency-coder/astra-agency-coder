import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // AYZR approved identity — deep obsidian + champagne gold
        obsidian: {
          DEFAULT: '#0B1118',
          soft: '#101823',
        },
        glass: {
          DEFAULT: '#131C26',
          hover: '#18232f',
        },
        gold: {
          DEFAULT: '#D4AF37',
          bright: '#F3C65F',
          deep: '#A8842C',
        },
        emerald: { DEFAULT: '#10B981' },
        crimson: { DEFAULT: '#EF4444' },
        alabaster: '#F8FAFC',
        slateink: '#0F172A',
      },
      fontFamily: {
        sans: ['Cairo', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'gold-glow': '0 0 24px rgba(212, 175, 55, 0.18)',
        'gold-glow-strong': '0 0 42px rgba(212, 175, 55, 0.32)',
        card: '0 10px 30px rgba(0,0,0,0.35)',
      },
      borderColor: {
        'gold-soft': 'rgba(212,175,55,0.35)',
      },
    },
  },
  plugins: [],
};
export default config;
