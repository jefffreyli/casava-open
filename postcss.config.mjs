const config = {
  plugins: {
    "@tailwindcss/postcss": {
      theme: {
        extend: {
          fontFamily: {
            outfit: ["var(--font-outfit)"],
            sans: ["var(--font-outfit)"],
          },
        },
      },
    },
  },
};
export default config;
