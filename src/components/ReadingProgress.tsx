"use client";

import React, { useEffect, useState } from "react";

// Thin scroll-progress bar fixed to the top of the viewport. Decorative —
// aria-hidden; tracks the window scroll position (the chapter page scrolls
// with the document) via a passive listener so it never causes layout shift.
const ReadingProgress: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const el = document.scrollingElement;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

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
