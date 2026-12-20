import { afterEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "./siteUrl";

const ENV_KEYS = [
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

function clearEnv() {
  for (const k of ENV_KEYS) vi.stubEnv(k, "");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL and strips trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://bible.example.com///");
    expect(siteUrl()).toBe("https://bible.example.com");
  });

  it("falls back to the Vercel production host", () => {
    clearEnv();
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.vercel.app");
    expect(siteUrl()).toBe("https://app.vercel.app");
  });

  it("defaults to localhost", () => {
    clearEnv();
    expect(siteUrl()).toBe("http://localhost:3000");
  });
});
