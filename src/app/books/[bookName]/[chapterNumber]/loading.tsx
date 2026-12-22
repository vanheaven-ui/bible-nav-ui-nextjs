export default function ChapterLoading() {
  return (
    <div
      className="relative flex h-[calc(100dvh-17.25rem)] sm:h-[calc(100dvh-17.75rem)] lg:h-[calc(100dvh-18.75rem)] shrink-0 text-taupe"
      role="status"
      aria-label="Loading chapter"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 bg-parchment/95 p-6 border-b border-olive/20">
          <div className="h-9 w-48 rounded bg-olive/20 animate-pulse" />
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-parchment/70 border border-olive/20 animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
