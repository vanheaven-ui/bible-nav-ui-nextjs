import React from "react";
import dynamic from "next/dynamic";
import PageBackground from "@/components/PageBackground";
import { searchBibleVerses, SearchResult } from "@/lib/bibleApi";

// ssr stays enabled: ?q= results must remain in the server HTML.
const SearchExplorer = dynamic(() => import("@/components/SearchExplorer"));

interface Props {
  searchParams: Promise<{ q?: string | string[] }>;
}

const NO_RESULTS_ERROR = "No results found for this reference or keyword.";
const SEARCH_ERROR =
  "Something went wrong with the connection. Please try again.";

const SearchPage = async ({ searchParams }: Props) => {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";

  // Server-render results for ?q=... so shared/search-engine links show
  // verses without JS; the client island skips its first fetch for the same query.
  let results: SearchResult[] = [];
  let error: string | null = null;
  if (query) {
    try {
      results = await searchBibleVerses(query);
      if (!results.length) error = NO_RESULTS_ERROR;
    } catch {
      error = SEARCH_ERROR;
    }
  }

  return (
    <div className="relative min-h-screen bg-[#f9f5e7] text-[#2d2a26] p-4 md:p-8 pt-24 md:pt-32 overflow-hidden">
      <PageBackground />
      <SearchExplorer
        initialQuery={query}
        initialResults={results}
        initialError={error}
      />
    </div>
  );
};

export default SearchPage;
