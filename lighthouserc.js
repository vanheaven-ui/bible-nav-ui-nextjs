// Lighthouse CI config — budgets and rationale in
// docs/pr-drafts/phase-5-lighthouse-ci.md. Reports stay on the filesystem
// (no public upload target, no GitHub app token required).
const isCI = !!process.env.CI;

// Same dummy values the e2e job uses — never real secrets. Only needed on CI
// where .env.local doesn't exist; locally the real env file is used.
const CI_ENV =
  "DATABASE_URL=postgresql://user:pass@localhost:5432/db " +
  "DIRECT_URL=postgresql://user:pass@localhost:5432/db " +
  "AUTH_SECRET=ci-placeholder-secret NEXTAUTH_SECRET=ci-placeholder-secret " +
  "NEXTAUTH_URL=http://localhost:3000 GOOGLE_CLIENT_ID=ci-placeholder " +
  "GOOGLE_CLIENT_SECRET=ci-placeholder GEMINI_API_KEY=ci-placeholder";

// Baseline (desktop preset, median of 3, measured locally): worst page perf
// 0.78, LCP <= ~700ms, CLS <= 0.05. Perf budget sits ~5pts under the floor;
// LCP/CLS use standard "good" thresholds with generous headroom.
const PERF_MIN_SCORE = 0.7;
const LCP_MAX_MS = 2500;
const CLS_MAX = 0.1;

const BASE = "http://localhost:3000";

// /login is intentionally non-indexable (robots.txt disallow) — a known
// finding, not fixed here. SEO is therefore enforced at 0.95 only on
// indexable pages; /login gets a warn-level floor so regressions still
// surface. /search was previously exempted for a missing meta description;
// that was fixed in fix/a11y-seo-cleanup, so it is back under the 0.95 error.
const INDEXABLE_PATTERN = "^(?!.*login).*$";
const EXCLUDED_PATTERN = "login";

module.exports = {
  ci: {
    collect: {
      // Requires `pnpm build` to have run first (CI does this as a step;
      // locally run `pnpm build && pnpm lhci`).
      startServerCommand: isCI ? `${CI_ENV} pnpm start` : "pnpm start",
      startServerReadyPattern: "Ready",
      url: [
        `${BASE}/`,
        `${BASE}/books`,
        `${BASE}/books/John/3`,
        `${BASE}/search`,
        `${BASE}/login`,
      ],
      numberOfRuns: 3,
      settings: {
        preset: "desktop",
      },
    },
    assert: {
      // assertMatrix cannot be combined with top-level assertions/preset.
      assertMatrix: [
        {
          matchingUrlPattern: ".*",
          assertions: {
            "categories:accessibility": ["error", { minScore: 0.9 }],
            "categories:best-practices": ["warn", { minScore: 0.9 }],
            "categories:performance": ["warn", { minScore: PERF_MIN_SCORE }],
            "largest-contentful-paint": [
              "warn",
              { maxNumericValue: LCP_MAX_MS },
            ],
            "cumulative-layout-shift": [
              "warn",
              { maxNumericValue: CLS_MAX },
            ],
          },
        },
        {
          matchingUrlPattern: INDEXABLE_PATTERN,
          assertions: {
            "categories:seo": ["error", { minScore: 0.95 }],
          },
        },
        {
          matchingUrlPattern: EXCLUDED_PATTERN,
          assertions: {
            "categories:seo": ["warn", { minScore: 0.6 }],
          },
        },
      ],
    },
    upload: {
      target: "filesystem",
      // Keep the dumped reports inside the gitignored collect dir instead of
      // the repo root.
      outputDir: ".lighthouseci",
    },
  },
};
