/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // ── TalentHR — precision instrument palette ──
        bg:      '#EEF2F8', // cool paper canvas
        card:    '#FFFFFF', // white surfaces
        border:  '#E2E8F2', // soft blue-gray hairline
        primary: '#1B4D77', // deep navy — structure
        // Electric azure — the single "live / AI" accent
        accent:  '#1E6BFF',
        // Semantic status — honest hues so decisions read instantly
        positive: '#0E9F6E', // accept
        caution:  '#E08A00', // pending / consider
        neutralx: '#64748B', // reject
        success: '#0E9F6E',
        warning: '#E08A00',
        danger:  '#64748B',
        txt:     '#0C1A28', // near-black ink
        muted:   '#5A6B7E', // cool muted gray
        // Deep ink — dark sidebar rail
        ink: {
          700: '#13304A',
          800: '#0E2539',
          900: '#0A1B2A',
        },
        // Azure accent scale
        azure: {
          50:  '#EAF1FF',
          100: '#D4E3FF',
          200: '#A9C6FF',
          300: '#7BA6FF',
          400: '#4D85FF',
          500: '#1E6BFF',
          600: '#145AE0',
          700: '#1147B0',
        },
        // Navy scale (internally keyed `maroon` for legacy class names)
        maroon: {
          50:  '#ECF1F8',
          100: '#D7E3F1',
          200: '#AFC6E1',
          300: '#7CA1C9',
          400: '#4C7CAC',
          500: '#2E6089',
          600: '#1F5280',
          700: '#1B4D77',
          800: '#143A5C',
          900: '#0E2A43',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Numeric face — Inter tabular lining figures: clean, aligned, professional
        num:     ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(34,86,117,0.4)' },
          '50%': { boxShadow: '0 0 0 8px rgba(34,86,117,0)' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
      animation: {
        shimmer: 'shimmer 2s infinite linear',
        slideUp: 'slideUp 0.35s ease-out',
        slideInRight: 'slideInRight 0.3s ease-out',
        pulseGlow: 'pulseGlow 1.4s infinite',
        gradientShift: 'gradientShift 5s ease infinite',
      },
      boxShadow: {
        'glow-sm': '0 0 14px rgba(30,107,255,0.18)',
        'glow-md': '0 0 28px rgba(30,107,255,0.26)',
        'glow-lg': '0 0 50px rgba(30,107,255,0.30)',
        card: '0 1px 2px rgba(12,26,40,0.04), 0 6px 20px -8px rgba(12,26,40,0.12)',
        'card-hover': '0 20px 48px -16px rgba(20,58,92,0.28), 0 2px 10px rgba(12,26,40,0.06)',
      },
    },
  },
  plugins: [],
}
