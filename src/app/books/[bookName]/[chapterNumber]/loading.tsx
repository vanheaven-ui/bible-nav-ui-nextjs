export default function ChapterLoading() {
  return (
    <div
      className="relative min-h-screen flex text-[#495057]"
      role="status"
      aria-label="Loading chapter"
    >
      <div className="flex-1 overflow-y-auto h-screen">
        <div className="sticky top-0 z-10 bg-[#f9f5e7]/95 p-6 border-b border-[#6b705c]/20">
          <div className="h-9 w-48 rounded bg-[#6b705c]/20 animate-pulse" />
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-[#f9f5e7]/70 border border-[#6b705c]/20 animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
