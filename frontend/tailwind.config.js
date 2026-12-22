// Satu palet untuk seluruh aplikasi: hijau rambu jalan, abu kehijauan, kuning dan merah untuk tenggat.
const green = {
  50: "#eef5f1", 100: "#dcebe3", 200: "#bcd8c9", 300: "#8dbca4", 400: "#4d9172", 500: "#1f7550",
  600: "#0a5c3a", 700: "#0a5c3a", 800: "#07432b", 900: "#052f1e", 950: "#031f14",
};
const gray = {
  50: "#f5f8f6", 100: "#eff3f1", 200: "#dbe2de", 300: "#c0cbc5", 400: "#7b8a82", 500: "#526058",
  600: "#48564e", 700: "#33413a", 800: "#223029", 900: "#14211b", 950: "#0b1410",
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: { slate: gray, gray, sky: green, blue: green, indigo: green, purple: green, emerald: green, green },
      fontFamily: { sans: ["var(--font-sans)"] },
      fontSize: { xs: ["14px", "20px"], sm: ["15px", "22px"] },
      borderRadius: { md: "4px", lg: "4px", xl: "4px", "2xl": "6px" },
      boxShadow: { sm: "none", md: "none" },
    },
  },
  plugins: [],
};
