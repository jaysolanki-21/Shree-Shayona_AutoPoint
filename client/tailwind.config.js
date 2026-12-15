/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        charcoal: '#111214',
        ink: '#1B1D21',
        surface: '#FFFFFF',
        canvas: '#F5F5F4',
        border: '#E4E4E1',
        muted: '#6B6F76',
        accent: {
          DEFAULT: '#E5391F',
          hover: '#C92F18',
        },
        status: {
          available: '#16A34A',
          warning: '#F59E0B',
          reserved: '#2563EB',
          sold: '#6B7280',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg: ['18px', { lineHeight: '28px' }],
        '2xl': ['24px', { lineHeight: '32px' }],
        '3xl': ['32px', { lineHeight: '38px' }],
        '5xl': ['48px', { lineHeight: '52px' }],
        '6xl': ['64px', { lineHeight: '68px' }],
      },
      borderRadius: {
        card: '12px',
        btn: '8px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 6px 16px rgba(17, 18, 20, 0.08)',
      },
      maxWidth: {
        container: '1280px',
      },
    },
  },
  plugins: [],
};
