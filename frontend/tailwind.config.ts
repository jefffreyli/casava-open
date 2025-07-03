import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      maxWidth: {
        '6.5xl': '76rem', // This is between 6xl (72rem) and 7xl (80rem)
      },
      colors: {
        primary: {
          DEFAULT: '#0063E0',
          dark: '#004fb3',
          light: '#E6F0FF',
        },
        secondary: {
          DEFAULT: '#0086FB',
          dark: '#0063E0',
          light: '#F0F7FF',
        },
      },
    },
  },
  plugins: [],
}

export default config 