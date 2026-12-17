"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";

const featureCards = [
  {
    href: "/books",
    title: "Explore Books",
    description: "Find any book, chapter, or verse with ease.",
    color: "bg-[#6b705c]/30",
    accent: "text-[#6b705c]",
    icon: "📜",
    authRequired: false,
  },
  {
    href: "/favorites",
    title: "Manage Favorites",
    description:
      "Keep track of your most cherished verses and revisit them anytime.",
    color: "bg-[#a4161a]/30",
    accent: "text-[#a4161a]",
    icon: "❤️",
    authRequired: false,
  },
  {
    href: "/search",
    title: "Quick Search",
    description: "Find a specific verse or passage quickly.",
    color: "bg-[#d4af37]/30",
    accent: "text-[#d4af37]",
    icon: "🔍",
    authRequired: true,
  },
];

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
          className="relative inline-flex items-center gap-3 px-10 py-2 text-lg font-semibold text-white bg-[#a4161a] rounded-full shadow-xl hover:bg-[#822121] transition-all duration-300"
        >
          Explore Your Journey
          <span className="text-2xl">↓</span>
        </button>
      </div>

      {/* Features Section */}
      <div
        ref={contentRef}
        className="relative z-10 w-full max-w-7xl mx-auto py-20 px-6 sm:px-10 lg:px-16"
      >
        <h2 className="text-4xl font-bold text-center mb-16 text-[#6b705c]">
          Discover Our Features
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {featureCards
            .filter((card) => !card.authRequired || isAuthenticated)
            .map((card, index) => (
              <Link
                key={card.title}
                href={card.href}
                className={`group relative p-8 rounded-3xl shadow-xl border border-[#6b705c]/20
                  ${card.color} backdrop-blur-sm transition-all duration-500 hover:scale-[1.02] hover:shadow-2xl`}
                style={{ animationDelay: `${index * 200}ms` }}
              >
                <div className="relative z-10">
                  <span className={`text-5xl block`}>{card.icon}</span>
                  <h3 className={`mt-4 text-2xl font-bold ${card.accent}`}>
                    {card.title}
                    <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </h3>
                  <p className="mt-2 text-[#495057]">{card.description}</p>
                </div>
              </Link>
            ))}
        </div>
      </div>
    </>
  );
};

export default HomeFeatures;
