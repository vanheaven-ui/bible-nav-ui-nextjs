import { useEffect, useState, useCallback } from "react";
import {
  fetchVerseOfTheDay,
  VerseDetails,
  VerseOfTheDay,
} from "@/lib/bibleApi";
import { useVerseStore } from "@/store/verseStore";

const useVerse = (initialVerse?: VerseDetails | null) => {
  const [verseData, setVerseData] = useState<VerseDetails | null>(
    initialVerse ?? null
  );
  const [loading, setLoading] = useState<boolean>(!initialVerse);
  const [error, setError] = useState<string | null>(null);
  const { setLastUpdated, clearNewVerse } = useVerseStore();

  const [fetchTrigger, setFetchTrigger] = useState(0);

  const refreshVerse = useCallback(() => {
    setFetchTrigger((prev) => prev + 1);
  }, []);

  useEffect(() => {
    // The server already rendered today's verse — no client fetch on first
    // load. Record it as "seen" (same net effect as a successful first fetch)
    // so the Navbar new-verse indicator keeps working.
    if (fetchTrigger === 0 && initialVerse) {
      clearNewVerse();
      setLastUpdated(new Date().toISOString().split("T")[0]);
      return;
    }

    const controller = new AbortController();

    const getVerse = async () => {
      setLoading(true);
      setError(null);


      try {
        const data: VerseOfTheDay | null = await fetchVerseOfTheDay(
          controller.signal
        );

        // A superseded fetch (refresh/unmount) must not write state — the
        // newer effect owns loading/error/verse now.
        if (controller.signal.aborted) return;

        if (data?.verse?.details) {
          setVerseData(data.verse.details);
          setError(null);

          if (fetchTrigger === 0) {
            const today = new Date().toISOString().split("T")[0];
            setLastUpdated(today);
          }
        } else {
          setVerseData(null);
          setError("Failed to load Verse of the Day. Please try again later.");
        }
      } catch (e: unknown) {
        // Type-safe narrowing
        if (
          e &&
          typeof e === "object" &&
          "name" in e &&
          (e as { name?: string }).name === "AbortError"
        ) {
          // fetch aborted on cleanup — expected, ignore
        } else {
          setVerseData(null);
          setError("An error occurred while fetching the verse.");
          console.error(e);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    getVerse();

    if (fetchTrigger === 0) {
      clearNewVerse();
    }

    return () => {
      controller.abort();
    };
  }, [setLastUpdated, clearNewVerse, fetchTrigger, initialVerse]);

  return { verseData, loading, error, refreshVerse };
};

export default useVerse;
