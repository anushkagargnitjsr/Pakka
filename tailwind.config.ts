import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#00A67E",
          dark: "#006B50",
          btn: "#007F60",
          light: "#E6F7F2",
        },
        ink: {
          DEFAULT: "#1F2340",
          secondary: "#4F5573",
          muted: "#5A607B",
        },
        background: "#F7F8FA",
        card: "#FFFFFF",
        line: "#E6E8F0",
        warning: {
          DEFAULT: "#B7791F",
          text: "#8D5C13",
          light: "#FDF3E1",
        },
        danger: {
          DEFAULT: "#C53030",
          light: "#FDECEC",
        },
        asset: {
          savings: "#3B82F6",
          debt: "#00A67E",
          equity: "#5B5CE6",
          gold: "#D69E2E",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      borderRadius: {
        card: "16px",
        button: "12px",
        pill: "9999px",
      },
      boxShadow: {
        card: "0 2px 12px rgba(31, 35, 64, 0.06), 0 1px 2px rgba(31, 35, 64, 0.04)",
        sheet: "0 -8px 32px rgba(31, 35, 64, 0.14)",
        phone: "0 24px 64px rgba(31, 35, 64, 0.18), 0 4px 16px rgba(31, 35, 64, 0.08)",
      },
      maxWidth: {
        phone: "390px",
      },
    },
  },
  plugins: [],
};

export default config;
