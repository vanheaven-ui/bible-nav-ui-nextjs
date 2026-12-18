import { describe, expect, it } from "vitest";
import { FEATURE_CARDS, getVisibleFeatureCards } from "./homeFeatures";

describe("getVisibleFeatureCards", () => {
  it("shows Quick Search and Explore Books to guests", () => {
    const titles = getVisibleFeatureCards(false).map((c) => c.title);
    expect(titles).toContain("Quick Search");
    expect(titles).toContain("Explore Books");
  });

  it("hides auth-required cards from guests", () => {
    const titles = getVisibleFeatureCards(false).map((c) => c.title);
    expect(titles).not.toContain("Manage Favorites");
  });

  it("shows every card to signed-in users", () => {
    expect(getVisibleFeatureCards(true)).toHaveLength(FEATURE_CARDS.length);
  });

  it("Quick Search links to the public /search route", () => {
    const search = FEATURE_CARDS.find((c) => c.title === "Quick Search");
    expect(search?.href).toBe("/search");
    expect(search?.authRequired).toBe(false);
  });
});
