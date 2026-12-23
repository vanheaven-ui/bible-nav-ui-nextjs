import React from "react";
import dynamic from "next/dynamic";
import PageBackground from "@/components/PageBackground";
import { searchBibleVerses, SearchResult } from "@/lib/bibleApi";

// ssr stays enabled: ?q= results must remain in the server HTML.
const SearchExplorer = dynamic(() => import("@/components/SearchExplorer"));

interface Props {
  searchParams: Promise<{ q?: string | string[] }>;
}

const SEARCH_ERROR =
  "Something went wrong with the connection. Please try again.";

// This route is dynamic (it reads searchParams), so Next streams the
// metadata API output into <body> rather than <head> — search engines and
// Lighthouse only honor head metadata. Rendering the tags directly lets
// React float them into <head> during SSR. The ?q= noindex rule is handled
// by src/middleware.ts via X-Robots-Tag.
const SEARCH_METADATA = {
  title: "Search · Bible Nav",
  description:
    "Search the Bible by keyword or reference, such as John 3:16.",
};

const SearchPage = async ({ searchParams }: Props) => {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";

  // Server-render results for ?q=... so shared/search-engine links show
  // verses without JS; the client island skips its first fetch for the same query.
  let results: SearchResult[] = [];
  let error: string | null = null;
  let empty = false;
  if (query) {
    try {
      results = await searchBibleVerses(query);
      empty = results.length === 0;
    } catch {
      error = SEARCH_ERROR;
    }
  }

  return (
    <div className="relative min-h-0 flex-1 bg-parchment text-ink p-4 md:p-8 pt-10 md:pt-10 overflow-hidden">
      <title>{SEARCH_METADATA.title}</title>
      <meta name="description" content={SEARCH_METADATA.description} />
      <PageBackground />
      <SearchExplorer
        initialQuery={query}
        initialResults={results}
        initialError={error}
        initialEmpty={empty}
      />
    </div>
  );
};

export default SearchPage;
