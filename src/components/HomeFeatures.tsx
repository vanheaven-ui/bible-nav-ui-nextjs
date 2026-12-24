"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { getVisibleFeatureCards } from "@/lib/homeFeatures";

const HomeFeatures: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const contentRef = useRef<HTMLDivElement>(null);

  const scrollToContent = () => {
    if (contentRef.current) {
      contentRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      {/* CTA Below Hero */}
      <div className="flex justify-center mb-16">
        <button
          onClick={scrollToContent}
          className="relative inline-flex items-center gap-3 px-10 py-2 text-lg font-semibold text-parchment bg-olive rounded-full shadow-md hover:bg-ink transition-colors duration-300"
        >
          Explore Your Journey
        </button>
      </div>

      {/* Features Section */}
      <div
        ref={contentRef}
        className="relative z-10 w-full max-w-7xl mx-auto py-20 px-6 sm:px-10 lg:px-16"
      >
        <h2 className="text-4xl font-bold text-center mb-16 text-olive">
          Discover Our Features
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {getVisibleFeatureCards(isAuthenticated).map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className={`group relative p-8 rounded-2xl shadow-sm border border-olive/20
                  ${card.color} transition-all duration-300 hover:border-olive/40 hover:shadow-md`}
              >
                <div className="relative z-10">
                  <card.icon size={40} className={card.accent} aria-hidden="true" />
                  <h3 className={`mt-4 text-2xl font-bold ${card.accent}`}>
                    {card.title}
                  </h3>
                  <p className="mt-2 text-taupe">{card.description}</p>
                </div>
              </Link>
            ))}
        </div>
      </div>
    </>
  );
};

export default HomeFeatures;
