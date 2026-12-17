import type { MetadataRoute } from "next";
import { BOOK_CHAPTERS, BOOK_ORDER } from "@/lib/bibleApi";
import { siteUrl } from "@/lib/siteUrl";

const BASE = siteUrl();

export default function sitemap(): MetadataRoute.Sitemap {
  const urls: MetadataRoute.Sitemap = [
    { url: BASE, changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/books`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/search`, changeFrequency: "monthly", priority: 0.5 },
  ];

  for (const book of BOOK_ORDER) {
    const bookSlug = encodeURIComponent(book);
    urls.push({
      url: `${BASE}/books/${bookSlug}`,
      changeFrequency: "monthly",
      priority: 0.7,
    });

    const chapters = BOOK_CHAPTERS[book] ?? 0;
    for (let chapter = 1; chapter <= chapters; chapter++) {
      urls.push({
        url: `${BASE}/books/${bookSlug}/${chapter}`,
        changeFrequency: "yearly",
        priority: 0.6,
      });
    }
  }

  return urls;
}
