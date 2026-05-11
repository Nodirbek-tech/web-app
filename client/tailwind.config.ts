import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#2AABEE',
        'primary-dark': '#1E9DE0',
        stars: '#FFC800',
        'stars-dark': '#C89600',
        premium: '#7B68EE',
        'premium-dark': '#5A4FD4',
        success: '#3DC449',
        'error-red': '#E53935',
        warning: '#FF9800',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'Inter',
          'Segoe UI',
          'sans-serif',
        ],
      },
      borderRadius: {
        '4xl': '2rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'shimmer': 'shimmer 1.8s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(42, 171, 238, 0)' },
          '50%': { boxShadow: '0 0 20px 4px rgba(42, 171, 238, 0.3)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      backgroundImage: {
        'stars-gradient': 'linear-gradient(135deg, #2a1f00 0%, #1a1200 100%)',
        'premium-gradient': 'linear-gradient(135deg, #1a1535 0%, #0d0c20 100%)',
        'primary-gradient': 'linear-gradient(135deg, #2AABEE 0%, #1E9DE0 100%)',
        'card-gradient': 'linear-gradient(145deg, #1c1c1c 0%, #161616 100%)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
