import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f3f5f8",
          100: "#e4e9f0",
          200: "#c8d3e0",
          500: "#2c4a6e",
          600: "#223b59",
          700: "#1a2e47",
          800: "#142438",
          900: "#0f1b2b",
        },
      },
    },
  },
  plugins: [],
};
export default config;
