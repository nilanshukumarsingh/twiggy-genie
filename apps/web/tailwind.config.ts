import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#FF5A36",
          hover: "#FF6E4D",
          muted: "rgba(255, 90, 54, 0.14)",
        },
        surface: {
          DEFAULT: "var(--surface)",
          elevated: "var(--surface-elevated)",
          card: "var(--surface-card)",
          panel: "var(--surface-panel)",
        },
        ink: {
          DEFAULT: "var(--ink)",
          muted: "var(--ink-muted)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 32px rgba(255, 90, 54, 0.22)",
        card: "0 12px 32px rgba(0, 0, 0, 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
