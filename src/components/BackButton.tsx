"use client";

import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";

export default function BackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    setShowButton(pathname !== "/");
  }, [pathname]);

  if (!showButton) return null;

  // Absolute chip floating in the header gap: it overlays the wrapper's top
  // padding (empty space) instead of consuming a layout row, and scrolls away
  // with the page. Pages keep >= pt-10 so content always starts below it.
  return (
    <div className="absolute left-4 top-[calc(var(--header-h)+0.25rem)] z-30 sm:left-6 lg:left-8">
      <button
        onClick={() => router.back()}
        className="
          flex h-9 items-center gap-1.5 px-3
          bg-gradient-to-r from-gold/40 via-crimson/30 to-olive/30
          text-ink text-sm font-semibold rounded-full shadow-lg
          backdrop-blur-md hover:shadow-xl transition-shadow duration-300
          border border-gold/40
        "
        title="Go Back"
      >
        <ChevronLeft size={18} className="text-ink" aria-hidden="true" />
        Back
      </button>
    </div>
  );
}
