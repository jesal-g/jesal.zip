/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./tracker/**/*.html", "./insta-dashboards/**/*.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // Grays and blues are Tailwind's own: gray-800 title bars, gray-600 or darker for text on white,
      // blue-600 for what's selected. Category and rating colors are in src/ui/colors.js.
      colors: {
        desktop: "#ffef9b", // behind the moving pixels until they load
        light: { red: "#ef4444", yellow: "#eab308", green: "#68d391" }, // a window's three dots
      },
      fontSize: {
        small: ["13px", "20px"], // the smallest text there is
      },
      fontFamily: {
        title: ['"Mona Sans"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
