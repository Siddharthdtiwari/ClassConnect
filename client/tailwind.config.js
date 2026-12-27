/** Same design tokens as the EJS site (public/css/background.css), now compiled at build time
    instead of by the Tailwind CDN script in every visitor's browser. */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "sans-serif"], unbounded: ["Unbounded", "sans-serif"], mono: ["Space Mono", "monospace"] },
      colors: {
        theme: {
          bg: "var(--bg)", bg2: "var(--bg2)", bgc: "var(--bgc)", bgch: "var(--bgch)",
          fg: "var(--fg)", fd: "var(--fd)", fdd: "var(--fdd)", b: "var(--b)", bd: "var(--bd)",
          pt: "var(--pt)", lt: "var(--lt)", gt: "var(--gt)", rt: "var(--rt)", p: "var(--p)", pm: "var(--pm)",
        },
      },
    },
  },
  plugins: [],
};
