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
        // Paleta oficial extraída do portal da Prefeitura Municipal de Choró (style.php)
        brand: {
          50: "#f2f2fa",
          100: "#e2e3f4",
          200: "#c5c6e8",
          500: "#4c4da6",
          600: "#3d3e8e",
          700: "#323276",
          800: "#26265c",
          900: "#1c1c45",
        },
        accent: {
          DEFAULT: "#fecd2b",
          dark: "#d9a90e",
        },
      },
    },
  },
  plugins: [],
};
export default config;
