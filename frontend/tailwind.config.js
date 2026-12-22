/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Tinta dan oranye tampilan warga (src/regu.css), supaya layar petugas satu identitas
        slate: { 900: "#1d1440" },
        sky: { 700: "#35286b", 800: "#1d1440" },
        indigo: { 600: "#35286b", 700: "#1d1440" },
        civic: {
          navy: "#0f2942",
          "navy-dark": "#0a1b2b",
          blue: "#1e3a8a",
          "blue-hover": "#1e40af",
          cyan: "#0284c7",
          "cyan-light": "#e0f2fe",
          orange: "#ea580c",
          "orange-light": "#ffedd5",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [],
};
