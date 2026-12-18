// Single source of truth for the app palette.
// Imported by tailwind.config.ts (generates bg-*/text-*/etc. utilities) and by
// non-className usages (SVG fills, component color props). Do not add colors
// here that are not already used — this file defines tokens, it does not
// design new ones.
export const colors = {
  // Core brand palette
  olive: "#6b705c",
  crimson: "#a4161a",
  gold: "#d4af37",
  parchment: "#f9f5e7",
  taupe: "#495057",
  wine: "#822121",
  ink: "#2d2a26",

  // Extended palette (exact existing values, grouped by usage)
  cocoa: "#6b2e2e",
  blush: "#f4e7e0",
  camel: "#cfa06b",
  maroon: "#800000",
  cream: "#fdf6e3",
  sand: "#d4bfa3",
  wheat: "#f2e2d2",
  bronze: "#b5834c",
  ivory: "#fffaf0",
  petal: "#ffe6e6",
  linen: "#fdfbf6",
  "petal-soft": "#fceaea",
  "google-yellow": "#fbbc04",
  ecru: "#f8f1e7",
  "google-red": "#ea4335",
  harvest: "#c89f2e",
  mauve: "#a17373",
  claret: "#7a1c1c",
  "google-blue": "#4285f4",
  "google-green": "#34a853",
  primrose: "#fff8e1",
  russet: "#8b3d3d",
} as const;
