import containerQueries from "@tailwindcss/container-queries";

/** @type {import('tailwindcss').Config} */
export default {
  // Phones keep a hover style on after a tap, so those only apply where there's a mouse
  future: { hoverOnlyWhenSupported: true },
  content: ["./index.html", "./tracker/**/*.html", "./dashboards/**/*.html", "./music/**/*.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // Grays and blues are Tailwind's own: gray-800 title bars, gray-600 or darker for text on white,
      // blue-600 for what's selected. Category and rating colors are in src/ui/colors.js.
      colors: {
        desktop: "#ffef9b", // behind the moving pixels until they load
        light: { red: "#ef4444", yellow: "#eab308", green: "#68d391" }, // a window's three dots
      },
      fontSize: {
        small: ["0.8125rem", "1.25rem"], // the smallest text there is: 13px, and more when the browser's text is larger
      },
      // What's in a window lays itself out by the window's width, not the browser's: @sm/window:, @lg/window:
      containers: { sm: "600px", lg: "960px", xl: "1400px" },
      fontFamily: {
        title: ['"Mona Sans"', "sans-serif"],
      },
    },
  },
  plugins: [containerQueries],
};
