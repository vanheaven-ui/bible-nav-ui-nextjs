export default function SearchLoading() {
  return (
    <div
      className="relative z-10 max-w-3xl mx-auto pt-8"
      role="status"
      aria-label="Loading search"
    >
      <div className="p-3 bg-parchment/95 rounded-2xl shadow-2xl border border-olive/10">
        <div className="h-12 rounded-full bg-olive/10 animate-pulse" />
      </div>
      <div className="mt-12 grid grid-cols-6 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="col-span-full sm:col-span-3 lg:col-span-2 h-32 rounded-xl bg-parchment/60 border border-olive/10 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
