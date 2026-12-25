// Single source of truth for the app palette.
// Imported by tailwind.config.ts (generates bg-*/text-*/etc. utilities) and by
// non-className usages (SVG fills, component color props). Do not add colors
// here that are not already used — this file defines tokens, it does not
// design new ones.
export const colors = {
  // Direction B ("Modern Lectionary"): warm paper surfaces, slate ink text,
  // deep green as the single interactive accent. Crimson stays as the oxblood
  // scripture/error accent; gold stays (Google sign-in brand color).
  olive: "#2f5d3f",
  crimson: "#a4161a",
  gold: "#d4af37",
  parchment: "#faf8f4",
  taupe: "#57534e",
  wine: "#822121",
  ink: "#1c1917",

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
