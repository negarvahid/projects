/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Nunito", "Avenir Next", "sans-serif"],
      },
      fontSize: {
        small: ["0.875rem", "1.35"],
        title: ["1.3125rem", "1.3"],
      },
      // Same palette as thepathintegral.org
      colors: {
        ink: "#1F2731",
        mute: "#58636F",
        bg: "#FCFDFE",
        link: "#2A4172",
        deep: "#6A7BA3",
        main: "#94A2C2",
        mid: "#C0C9DD",
        pale: "#E0E6F0",
        faint: "#ECF0F6",
        panel: "#F5F7FB",
      },
    },
  },
  plugins: [],
};
