/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B0E14",
        panel: "#131722",
        edge: "#1F2633",
        mist: "#8A93A6",
        cloud: "#E8EAF0",
        teal: "#2DD4BF",
        indigo: "#6366F1",
        violet: "#A855F7",
        signal: "#F5B544",
        red: "#F2686C",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      keyframes: {
        gradientShift: {
          "0%,100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
        pulseDot: {
          "0%,100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: ".4", transform: "scale(.7)" },
        },
        radar: {
          "0%": { transform: "scale(.4)", opacity: ".7" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        sheen: {
          "0%": { transform: "translateX(-120%) skewX(-18deg)" },
          "100%": { transform: "translateX(220%) skewX(-18deg)" },
        },
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(14px) scale(.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        flashRing: {
          "0%": { boxShadow: "0 0 0 0 rgba(245,181,68,.55)" },
          "100%": { boxShadow: "0 0 0 14px rgba(245,181,68,0)" },
        },
        floaty: {
          "0%,100%": { transform: "translate(0,0)" },
          "50%": { transform: "translate(18px,-22px)" },
        },
        spinSlow: { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        gradientShift: "gradientShift 7s ease infinite",
        pulseDot: "pulseDot 1.4s ease-in-out infinite",
        radar: "radar 2.6s ease-out infinite",
        sheen: "sheen 1.1s ease",
        riseIn: "riseIn .5s cubic-bezier(.2,.7,.2,1) both",
        flashRing: "flashRing 1s ease-out",
        floaty: "floaty 16s ease-in-out infinite",
        spinSlow: "spinSlow .9s linear infinite",
      },
    },
  },
  plugins: [],
};
