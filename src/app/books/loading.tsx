export default function BooksLoading() {
  return (
    <div
      className="relative min-h-screen flex flex-col items-center py-16 px-4"
      role="status"
      aria-label="Loading Bible books"
    >
      <div className="max-w-7xl w-full p-8 sm:p-12 rounded-xl shadow-xl bg-[#f9f5e7]/50 border border-[#6b705c]/30">
        <div className="h-10 w-64 mx-auto rounded bg-[#6b705c]/20 animate-pulse" />
        <div className="mt-12 space-y-4">
          <div className="h-8 w-48 mx-auto rounded bg-[#6b705c]/20 animate-pulse" />
          <div className="flex flex-wrap justify-center gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="h-20 w-28 rounded-3xl bg-[#6b705c]/10 animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
