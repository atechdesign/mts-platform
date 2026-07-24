/** @type {import('tailwindcss').Config} */
module.exports = {
  // Class-based dark mode. Without this, Tailwind defaults to the `media`
  // strategy where `dark:` classes activate whenever the OS reports
  // `prefers-color-scheme: dark` — which is what was causing the portal to
  // flip into dark mode by itself when the user's macOS auto-switched to
  // dark at sundown. With `class`, dark mode only activates when the
  // <html class="dark"> attribute is set, which only happens when the user
  // explicitly clicks the toggle (see admin-app/src/lib/useTheme.ts).
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/shared/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./admin-app/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          light: "#4F46E5",
          DEFAULT: "#4F46E5",
          dark: "#4F46E5",
        },
        secondary: {
          light: "#fbbf24",
          DEFAULT: "#fbbf24",
          dark: "#fbbf24",
        },
        success: {
          light: "#34C759",
          DEFAULT: "#34C759",
          dark: "#34C759",
        },
        error: {
          light: "#f87171",
          DEFAULT: "#f87171",
          dark: "#f87171",
        },
        warning: {
          light: "#FC0",
          DEFAULT: "#FC0",
          dark: "#FC0",
        },
        info: {
          light: "#60a5fa",
          DEFAULT: "#60a5fa",
          dark: "#60a5fa",
        },
      },
    },
  },
  plugins: [],
};
