// frontend/src/app/not-found.tsx (or 404.tsx in older Next.js)

"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BookOpen, Search, Home, Frown } from "lucide-react";

const NotFoundPage: React.FC = () => {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center p-4 md:p-8 pt-14 md:pt-14 overflow-hidden text-ink">
      {/* Background parchment and soft glows (Consistent Theme) */}
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/parchment-bg.webp')" }}
      />
      <div className="absolute inset-0 -z-10 bg-parchment/85" />

      {/* Main Content Card with Animation */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 10 }}
        className="relative z-10 p-10 sm:p-16 max-w-2xl w-full text-center
                   bg-parchment/90 backdrop-blur-sm rounded-2xl shadow-xl
                   border border-olive/30"
      >
        {/* Title/Error Code */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-9xl font-extrabold text-crimson drop-shadow-md"
        >
          404
        </motion.h1>

        {/* Thematic Message */}
        <h2 className="text-3xl sm:text-4xl font-extrabold text-olive mt-4 mb-4 leading-snug">
          The Scroll is <span className="text-crimson">Unwritten</span> Here
        </h2>
        <p className="text-lg font-light text-taupe mb-8">
          Alas, this verse or chapter does not exist in our current Scripture
          Canvas. The path you sought appears to be an apocryphal route.
        </p>

        {/* Suggested Actions (Modern Grid Layout) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
          {/* Action 1: Go Home */}
          <Link
            href="/"
            className="flex flex-col items-center p-4 rounded-xl border border-olive/20 bg-parchment hover:bg-olive/5 transition-colors shadow-sm hover:shadow-md group"
          >
            <Home className="w-8 h-8 text-olive" />
            <span className="mt-2 text-sm font-semibold text-olive">
              Go to Homepage
            </span>
          </Link>

          {/* Action 2: Start a Search */}
          <Link
            href="/search"
            className="flex flex-col items-center p-4 rounded-xl border border-olive/20 bg-parchment hover:bg-olive/5 transition-colors shadow-sm hover:shadow-md group"
          >
            <Search className="w-8 h-8 text-olive" />
            <span className="mt-2 text-sm font-semibold text-olive">
              Start a New Search
            </span>
          </Link>

          {/* Action 3: Explore Books */}
          <Link
            href="/books"
            className="flex flex-col items-center p-4 rounded-xl border border-olive/20 bg-parchment hover:bg-olive/5 transition-colors shadow-sm hover:shadow-md group"
          >
            <BookOpen className="w-8 h-8 text-olive" />
            <span className="mt-2 text-sm font-semibold text-olive">
              Explore Bible Books
            </span>
          </Link>
        </div>

        <p className="mt-8 text-xs text-olive/70 flex items-center justify-center italic">
          <Frown className="w-3 h-3 mr-1" /> If you believe this is an error,
          please check the URL or contact support.
        </p>
      </motion.div>
    </div>
  );
};

export default NotFoundPage;
