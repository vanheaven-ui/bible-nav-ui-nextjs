import React from "react";
import PageBackground from "@/components/PageBackground";
import VerseOfDayCard from "@/components/VerseOfDayCard";
import HomeFeatures from "@/components/HomeFeatures";
import { fetchVerseOfTheDayServer } from "@/lib/bibleApi";

const HomePage = async () => {
  // Server-fetched with daily revalidate + static fallback — the verse is in
  // the HTML and the client never fetches on first load.
  const verse = await fetchVerseOfTheDayServer();

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden text-[#2d2a26]">
      <PageBackground />

      {/* Hero Section: two-column layout */}
      <main className="relative z-10 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 px-6 sm:px-10 lg:px-16 py-20 items-center">
        {/* Left side: Heading */}
        <header className="text-left space-y-6">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-[#6b705c] leading-tight">
            Navigate the{" "}
            <span className="text-[#a4161a]">Sacred Narrative</span>
          </h1>
          <p className="text-lg sm:text-xl font-light text-[#495057] max-w-lg">
            Unlock wisdom, find solace, and guide your spiritual path through
            scripture.
          </p>
        </header>

        {/* Right side: Verse of the Day (client island — SSR'd in 1.3) */}
        <VerseOfDayCard initialVerse={verse} />
      </main>

      <HomeFeatures />
    </div>
  );
};

export default HomePage;
