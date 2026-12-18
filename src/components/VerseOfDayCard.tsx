"use client";

import React, { useState, useCallback } from "react";
import useVerse from "@/hooks/useVerse";
import type { VerseDetails } from "@/lib/bibleApi";

interface VerseOfDayCardProps {
  initialVerse: VerseDetails;
}

const VerseOfDayCard: React.FC<VerseOfDayCardProps> = ({ initialVerse }) => {
  const { verseData, loading, error, refreshVerse } = useVerse(initialVerse);
  // State to control the unique candle flicker animation
  const [isFlickering, setIsFlickering] = useState(false);

  // Unique Refresh Function
  const handleRefreshVerse = useCallback(() => {
    // Prevent multiple clicks while loading or animating
    if (loading || isFlickering) return;

    // 1. Start the unique visual feedback (Flickering)
    setIsFlickering(true);

    // 2. Refresh the verse data after a brief delay
    // The delay allows the user to see the "candle" light up/flicker
    setTimeout(() => {
      refreshVerse();

      // 3. Stop flickering animation
      setIsFlickering(false);
    }, 800);
  }, [loading, isFlickering, refreshVerse]);

  return (
    <section className="relative bg-gradient-to-br from-olive/20 to-gold/10 backdrop-blur-xl p-8 sm:p-10 rounded-3xl shadow-2xl border border-olive/20">
      <span className="absolute top-4 left-6 text-6xl opacity-10 select-none">
        ❝
      </span>
      <h2 className="text-2xl sm:text-3xl font-bold mb-6 flex items-center gap-2 text-crimson">
        <span className="text-gold">🕯️</span>
        Verse of the Day
      </h2>
      <div className="font-serif text-lg md:text-xl italic text-ink leading-relaxed min-h-[8rem] text-center">
        {loading || isFlickering ? (
          <p className="text-taupe animate-pulse">
            Lighting the candle for new guidance...
          </p>
        ) : error ? (
          <p className="text-crimson font-sans">{error}</p>
        ) : verseData ? (
          <>
            <p>&ldquo;{verseData.text}&rdquo;</p>
            <p className="mt-4 text-sm font-sans text-olive not-italic">
              – {verseData.reference} ({verseData.version})
            </p>
          </>
        ) : (
          <p className="text-olive font-sans">No verse available today.</p>
        )}
      </div>

      {/* Sacred Candle Flicker Button (Shown when there is an error or no verse) */}
      {(error || !verseData) && (
        <button
          onClick={handleRefreshVerse}
          disabled={loading || isFlickering}
          className={`
            absolute bottom-4 right-4 p-3 rounded-full shadow-lg transition-all duration-300
            font-bold text-sm flex items-center gap-2
            ${
              loading || isFlickering
                ? "bg-crimson/50 cursor-not-allowed"
                : "bg-gold text-ink hover:bg-crimson hover:text-white"
            }
            ${isFlickering ? "animate-flicker-pulse" : ""}
          `}
          title="Request a new verse"
        >
          <span className={`text-xl ${isFlickering ? "animate-spin-slow" : ""}`}>
            🕯️
          </span>
          {error ? "Retry Guidance" : "Find Verse"}
        </button>
      )}
    </section>
  );
};

export default VerseOfDayCard;
