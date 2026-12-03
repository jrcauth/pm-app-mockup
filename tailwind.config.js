/** Tailwind reads every value from tokens.css, so the tokens stay the single source (Design Bible, build rules). */
const v = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: v("usg-green"), dark: v("usg-green-dark"), light: v("usg-green-light"), tint: v("success-bg") },
        leaf: v("usg-leaf"),
        signal: v("usg-yellow"),
        slate: v("usg-slate"),
        ink: v("text-strong"),
        body: v("text"),
        muted: v("text-muted"),
        canvas: v("canvas"),
        surface: v("surface"),
        mist: v("surface-mist"),
        sunken: v("surface-sunken"),
        line: { DEFAULT: v("border"), strong: v("border-strong"), row: v("row-divider") },
        selected: v("row-selected"),
        hold: v("row-hold"),
        wheat: { DEFAULT: v("wheat-bg"), line: v("wheat-border") },
        danger: { DEFAULT: v("danger"), bg: v("danger-bg") },
      },
      fontFamily: { sans: v("font"), mono: v("font-mono") },
      fontSize: {
        stat: [v("fs-stat"), { lineHeight: "1.1", fontWeight: "700" }],
        page: [v("fs-page"), { lineHeight: "1.25", fontWeight: "700" }],
        section: [v("fs-section"), { lineHeight: "1.3", fontWeight: "700" }],
        body: [v("fs-body"), { lineHeight: "1.45" }],
        small: [v("fs-small"), { lineHeight: "1.4" }],
        label: [v("fs-label"), { lineHeight: "1.3", letterSpacing: ".08em", fontWeight: "700" }],
      },
      spacing: { "s-1": v("s-1"), "s-2": v("s-2"), "s-3": v("s-3"), "s-4": v("s-4"), "s-5": v("s-5"), "s-6": v("s-6") },
      borderRadius: { input: v("r-input"), card: v("r-card"), flag: "4px" },
      boxShadow: { popover: v("shadow-popover"), dialog: v("shadow-dialog") },
      height: { control: v("control-h"), "control-sm": v("control-h-sm"), topbar: v("topbar-h") },
    },
  },
  plugins: [],
};
