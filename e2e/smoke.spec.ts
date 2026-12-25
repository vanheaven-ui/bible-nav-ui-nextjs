import { test, expect } from "@playwright/test";

// SSR'd pages never hit the real Bible APIs: e2e/run-server.cjs starts the
// production server with e2e/mock-upstream.cjs preloaded, which stubs
// bible-api.com, api.biblesupersearch.com and beta.ourmanna.com.

const SUPERSEARCH_URL = "**/api.biblesupersearch.com/**";
const BIBLE_API_URL = "**/bible-api.com/**";

const searchResult = {
  results: [
    {
      book_name: "John",
      verses: {
        kjv: {
          "3": {
            "16": { text: "For God so loved the world, that he gave his only begotten Son." },
          },
        },
      },
    },
  ],
};

const bibleApiSearchResult = {
  verses: [
    {
      book_name: "John",
      chapter: 3,
      verse: 16,
      text: "For God so loved the world, that he gave his only begotten Son.",
    },
  ],
};

test.describe("guest smoke", () => {
  test("home renders hero, verse of the day and Quick Search card", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Sacred Narrative/ })
    ).toBeVisible();

    // Verse-of-day card: server fallback guarantees a verse is present.
    const card = page.locator("section", { hasText: "Verse of the Day" });
    await expect(card).toBeVisible();
    await expect(card).toContainText(/\d+:\d+/);

    await expect(
      page.getByRole("link", { name: /Quick Search/ })
    ).toHaveAttribute("href", "/search");
  });

  test("books list splits OT/NT and chapter navigation works", async ({
    page,
  }) => {
    await page.goto("/books");

    await expect(
      page.getByRole("heading", { name: "Old Testament" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "New Testament" })
    ).toBeVisible();

    // Each book/chapter link is rendered twice (mobile scroll row + desktop
    // grid); only one copy is visible at the desktop viewport.
    await page.locator('a[href="/books/Genesis"]:visible').click();
    await expect(
      page.getByRole("heading", { name: "Genesis", exact: true })
    ).toBeVisible();
    await expect(page.getByText("Select a chapter")).toBeVisible();

    await page.locator('a[href="/books/Genesis/1"]:visible').click();
    await expect(
      page.getByRole("heading", { name: "Genesis 1" })
    ).toBeVisible();
    await expect(page.locator("#verse-1")).toContainText("Mock verse 1");

    // Cross-book next link: Genesis 50 -> Exodus 1.
    await page.goto("/books/Genesis/50");
    await expect(
      page.getByRole("heading", { name: "Genesis 50" })
    ).toBeVisible();
    // ChapterNav renders at the top and bottom of the chapter — same link twice.
    await page
      .getByRole("link", { name: "Next chapter: Exodus 1" })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Exodus 1" })
    ).toBeVisible();
  });

  test("search: reference shows Go to card, keyword results, error + retry", async ({
    page,
  }) => {
    // Client-side upstream calls are intercepted in the browser.
    await page.route(BIBLE_API_URL, (route) =>
      route.fulfill({ json: bibleApiSearchResult })
    );
    await page.route(SUPERSEARCH_URL, (route) =>
      route.fulfill({ json: searchResult })
    );

    await page.goto("/search");
    const input = page.getByLabel(/Search for a Bible verse/);

    // Reference query -> "Go to" deep-link card.
    await input.fill("John 3:16");
    const goTo = page.getByRole("link", { name: /Go to/ });
    await expect(goTo).toBeVisible();
    await expect(goTo).toHaveAttribute("href", "/books/John/3#verse-16");
    await expect(
      page.getByText("For God so loved the world")
    ).toBeVisible();

    // Keyword query -> mocked SuperSearch results.
    await input.fill("love");
    await expect(
      page.getByText("For God so loved the world").first()
    ).toBeVisible();
  });

  test("search: upstream 500 shows error state and Retry recovers", async ({
    page,
  }) => {
    let fail = true;
    await page.route(SUPERSEARCH_URL, (route) =>
      fail
        ? route.fulfill({ status: 500, body: "upstream error" })
        : route.fulfill({ json: searchResult })
    );

    await page.goto("/search");
    await page.getByLabel(/Search for a Bible verse/).fill("love");

    // Next.js also renders an empty route-announcer with role="alert".
    const alert = page.locator('[role="alert"]', {
      hasText: /went wrong/i,
    });
    await expect(alert).toBeVisible();
    const retry = page.getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();

    fail = false;
    await retry.click();
    await expect(
      page.getByText("For God so loved the world").first()
    ).toBeVisible();
  });

  test("login and signup pages render their forms", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /Log in to your account/ })
    ).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Log In" })
    ).toBeVisible();

    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: /Create your account/ })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign Up", exact: true })
    ).toBeVisible();
  });

  test("unknown chapter returns the 404 page", async ({ page }) => {
    await page.goto("/books/John/999");
    // The chapter route is ISR (revalidate + dynamicParams): Next.js serves
    // the not-found UI with a 200 status here, so assert the page itself.
    await expect(page.getByText("404")).toBeVisible();
    await expect(page.getByText(/Unwritten/)).toBeVisible();
  });

  test("guest chapter read makes no favorites/notes API calls", async ({
    page,
  }) => {
    const userDataRequests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("/api/favorites") || url.includes("/api/notes")) {
        userDataRequests.push(url);
      }
    });

    await page.goto("/books/Genesis/1");
    await expect(
      page.getByRole("heading", { name: "Genesis 1" })
    ).toBeVisible();
    await expect(page.locator("#verse-1")).toContainText("Mock verse 1");

    expect(userDataRequests).toEqual([]);
  });
});

test.describe("reference jump", () => {
  // Only one variant is visible per viewport (the other nav is display:none),
  // so getByRole("search") resolves to exactly one landmark.
  test("desktop navbar jump navigates to the referenced passage", async ({
    page,
  }) => {
    await page.goto("/books");

    const form = page.getByRole("search");
    await form.getByLabel("Go to Bible reference").fill("John 3:16");
    await form.getByRole("button", { name: "Go" }).click();

    await expect(page).toHaveURL(/\/books\/John\/3/);
    await expect(
      page.getByRole("heading", { name: "John 3" })
    ).toBeVisible();
  });

  test("invalid reference shows an explanatory inline error and stays put", async ({
    page,
  }) => {
    await page.goto("/books");

    const form = page.getByRole("search");
    await form.getByLabel("Go to Bible reference").fill("John 45");
    await form.getByRole("button", { name: "Go" }).click();

    await expect(form.getByRole("alert")).toContainText("21 chapters");
    await expect(page).toHaveURL(/\/books$/);
  });

  test("abbreviated reference navigates to the chapter", async ({ page }) => {
    await page.goto("/books");

    const form = page.getByRole("search");
    await form.getByLabel("Go to Bible reference").fill("Jn 3:16");
    await form.getByRole("button", { name: "Go" }).click();

    await expect(page).toHaveURL(/\/books\/John\/3/);
    await expect(
      page.getByRole("heading", { name: "John 3" })
    ).toBeVisible();
  });

  test("keyword quick search goes to /search results", async ({ page }) => {
    await page.goto("/books");

    const form = page.getByRole("search");
    await form.getByLabel("Go to Bible reference").fill("love");
    await form.getByRole("button", { name: "Go" }).click();

    await expect(page).toHaveURL(/\/search\?q=love/);
  });

  test("mobile menu jump navigates and closes the menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/books");

    await page
      .locator('button[aria-controls="mobile-nav-panel"]')
      .click();

    const form = page.getByRole("search");
    await form.getByLabel("Go to Bible reference").fill("Genesis 1");
    await form.getByRole("button", { name: "Go" }).click();

    await expect(page).toHaveURL(/\/books\/Genesis\/1/);
    await expect(
      page.getByRole("heading", { name: "Genesis 1" })
    ).toBeVisible();
    // Menu closed on navigate.
    await expect(
      page.locator('button[aria-controls="mobile-nav-panel"]')
    ).toHaveAttribute("aria-expanded", "false");
  });
});
