"use client";

import React, { RefObject, useEffect, useState } from "react";

interface ReadingProgressProps {
  // The chapter's own scroll container (not window).
  scrollRef: RefObject<HTMLElement | null>;
}

// Thin scroll-progress bar fixed to the top of the viewport. Decorative —
// aria-hidden; it tracks the chapter scroll container via a passive
// listener + ResizeObserver so it never causes layout shift.
const ReadingProgress: React.FC<ReadingProgressProps> = ({ scrollRef }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const update = () => {
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0);
    };

    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [scrollRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-30 h-1"
    >
      <div
        className="h-full bg-olive motion-reduce:transition-none"
        style={{
          width: `${progress * 100}%`,
          transition: "width 150ms linear",
        }}
      />
    </div>
  );
};

export default ReadingProgress;
