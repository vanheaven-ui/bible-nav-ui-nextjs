// Homepage feature cards. `authRequired` cards are hidden from guests;
// public destinations (books, search) must stay visible to everyone.
export interface FeatureCard {
  href: string;
  title: string;
  description: string;
  color: string;
  accent: string;
  icon: string;
  authRequired: boolean;
}

export const FEATURE_CARDS: FeatureCard[] = [
  {
    href: "/books",
    title: "Explore Books",
    description: "Find any book, chapter, or verse with ease.",
    color: "bg-olive/30",
    accent: "text-olive",
    icon: "📜",
    authRequired: false,
  },
  {
    href: "/favorites",
    title: "Manage Favorites",
    description:
      "Keep track of your most cherished verses and revisit them anytime.",
    color: "bg-crimson/30",
    accent: "text-crimson",
    icon: "❤️",
    authRequired: true,
  },
  {
    href: "/search",
    title: "Quick Search",
    description: "Find a specific verse or passage quickly.",
    color: "bg-gold/30",
    accent: "text-gold",
    icon: "🔍",
    authRequired: false,
  },
];

export function getVisibleFeatureCards(isAuthenticated: boolean): FeatureCard[] {
  return FEATURE_CARDS.filter((card) => !card.authRequired || isAuthenticated);
}
