import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchVerseOfTheDay, VerseOfTheDay } from "@/lib/bibleApi";
import useVerse from "./useVerse";

// No DOM test libs in this repo, so drive the hook with a minimal React
// primitive harness: useState cells persist across "renders", useEffect
// callbacks are queued and run manually (with cleanup) per commit.
const states: unknown[] = [];
let stateCursor = 0;
const pendingEffects: Array<() => void | (() => void)> = [];
let effectCleanup: (() => void) | undefined;

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: <T>(initial: T | (() => T)) => {
      const i = stateCursor++;
      if (!(i in states)) {
        states[i] =
          typeof initial === "function" ? (initial as () => T)() : initial;
      }
      const setState = (value: T | ((prev: T) => T)) => {
        states[i] =
          typeof value === "function"
            ? (value as (prev: T) => T)(states[i] as T)
            : value;
      };
      return [states[i], setState] as const;
    },
    useEffect: (fn: () => void | (() => void)) => {
      pendingEffects.push(fn);
    },
    useCallback: <T>(fn: T) => fn,
  };
});

vi.mock("@/lib/bibleApi", () => ({
  fetchVerseOfTheDay: vi.fn(),
}));

vi.mock("@/store/verseStore", () => ({
  useVerseStore: () => ({
    setLastUpdated: vi.fn(),
    clearNewVerse: vi.fn(),
  }),
}));

function useRenderedVerse() {
  stateCursor = 0;
  return useVerse();
}

// Mirrors React: run the previous effect's cleanup, then the new effects.
function commitEffects() {
  effectCleanup?.();
  for (const fn of pendingEffects.splice(0)) {
    const cleanup = fn();
    if (cleanup) effectCleanup = cleanup;
  }
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const verseDetails = {
  text: "For God so loved the world",
  reference: "John 3:16",
  version: "web",
};

describe("useVerse", () => {
  beforeEach(() => {
    states.length = 0;
    pendingEffects.length = 0;
    effectCleanup = undefined;
    vi.clearAllMocks();
  });

  it("does not surface an error when a refresh aborts the in-flight fetch", async () => {
    // First fetch stays pending until its signal aborts, like a real fetch
    // cancelled mid-flight by fetchJson's AbortSignal.any composition.
    vi.mocked(fetchVerseOfTheDay)
      .mockImplementationOnce(
        (signal?: AbortSignal) =>
          new Promise<VerseOfTheDay | null>((resolve) => {
            signal?.addEventListener("abort", () => resolve(null));
          })
      )
      .mockResolvedValueOnce({ verse: { details: verseDetails } });

    const first = useRenderedVerse();
    commitEffects();
    expect(first.loading).toBe(true);

    first.refreshVerse();
    useRenderedVerse();
    commitEffects(); // aborts fetch 1, starts fetch 2
    await flush();
    await flush();

    const final = useRenderedVerse();
    expect(fetchVerseOfTheDay).toHaveBeenCalledTimes(2);
    expect(final.error).toBeNull();
    expect(final.verseData).toEqual(verseDetails);
    expect(final.loading).toBe(false);
  });
});
