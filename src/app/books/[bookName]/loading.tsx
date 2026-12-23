export default function BookLoading() {
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col items-center pt-10 pb-12 px-4"
      role="status"
      aria-label="Loading chapters"
    >
      <div className="max-w-6xl w-full p-6 sm:p-10 rounded-xl shadow-xl bg-parchment/50 border border-olive/30">
        <div className="h-10 w-56 mx-auto rounded bg-olive/20 animate-pulse" />
        <div className="mt-4 h-6 w-40 mx-auto rounded bg-olive/10 animate-pulse" />
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className="h-20 w-24 rounded-3xl bg-olive/10 animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
