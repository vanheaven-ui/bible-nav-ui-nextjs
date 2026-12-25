import React from "react";
import Link from "next/link";

const Footer: React.FC = () => {
  return (
    <footer className="flex items-center justify-center w-full h-16 border-t border-olive/15 bg-parchment/70 text-taupe backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 text-center text-xs sm:text-sm">
        <Link
          href="/"
          className="font-serif font-bold text-olive underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          Bible Nav
        </Link>
        <span aria-hidden="true" className="text-olive/40">
          ·
        </span>
        <a
          href="https://github.com/vanheaven-ui"
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          Built by vanheaven-ui
        </a>
        <span aria-hidden="true" className="hidden text-olive/40 sm:inline">
          ·
        </span>
        <span className="hidden sm:inline">
          Powered by Bible Nav API & Next.js
        </span>
      </div>
    </footer>
  );
};

export default Footer;
