import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bible Nav — Read, Search & Study the Bible",
    short_name: "Bible Nav",
    description:
      "Browse every book, chapter and verse. Search scripture, save favorites and notes, and study with AI.",
    start_url: "/",
    display: "standalone",
    background_color: "#f9f5e7",
    theme_color: "#6b705c",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
