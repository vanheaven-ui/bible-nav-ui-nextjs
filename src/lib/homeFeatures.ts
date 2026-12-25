// Homepage feature cards. `authRequired` cards are hidden from guests;
// public destinations (books, search) must stay visible to everyone.
import type { LucideIcon } from "lucide-react";
import { BookOpen, Heart, Search } from "lucide-react";

export interface FeatureCard {
  href: string;
  title: string;
  description: string;
  color: string;
  accent: string;
  icon: LucideIcon;
  authRequired: boolean;
}

export const FEATURE_CARDS: FeatureCard[] = [
  {
    href: "/books",
    title: "Explore Books",
    description: "Find any book, chapter, or verse with ease.",
    color: "bg-parchment/80",
    accent: "text-olive",
    icon: BookOpen,
    authRequired: false,
  },
  {
    href: "/favorites",
    title: "Manage Favorites",
    description:
      "Keep track of your most cherished verses and revisit them anytime.",
    color: "bg-parchment/80",
    accent: "text-crimson",
    icon: Heart,
    authRequired: true,
  },
  {
    href: "/search",
    title: "Quick Search",
    description: "Find a specific verse or passage quickly.",
    color: "bg-parchment/80",
    accent: "text-olive",
    icon: Search,
    authRequired: false,
  },
];

export function getVisibleFeatureCards(isAuthenticated: boolean): FeatureCard[] {
  return FEATURE_CARDS.filter((card) => !card.authRequired || isAuthenticated);
}
