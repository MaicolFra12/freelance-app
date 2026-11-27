import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        tinta: "#18222D",
        pizarra: "#2B3846",
        niebla: "#EEF1F3",
        papel: "#FAFBFC",
        linea: "#DCE2E7",
        tenue: "#6B7884",
        azul: { DEFAULT: "#2457D6", suave: "#E6EDFC" },
        cobrado: { DEFAULT: "#17804F", suave: "#E3F3EA" },
        pendiente: { DEFAULT: "#B26A00", suave: "#FBF0DC" },
        vencido: { DEFAULT: "#B93815", suave: "#FBE6DF" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
