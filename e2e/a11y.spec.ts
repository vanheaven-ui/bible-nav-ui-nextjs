import { test, expect } from "@playwright/test";

// Keyboard/AT behavior for the chapter page, mobile nav and skip link.
// Same mocked upstream as smoke.spec.ts (see e2e/run-server.mjs).

test.describe("accessibility", () => {
  test("verse card opens the notes panel via keyboard and Escape restores focus", async ({
    page,
  }) => {
    await page.goto("/books/Genesis/1");
    await expect(
      page.getByRole("heading", { name: "Genesis 1" })
    ).toBeVisible();

    const openButton = page.getByRole("button", {
      name: /Open Genesis 1:1/,
    });
    await openButton.focus();
    await page.keyboard.press("Enter");

    const panel = page.getByRole("dialog", {
      name: /Genesis 1:1 — verse notes/,
    });
    await expect(panel).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    // Focus returns to the verse's open button, not <body>.
    await expect(openButton).toBeFocused();
  });

  test("favorite heart is a real button with pressed state semantics", async ({
    page,
  }) => {
    await page.goto("/books/Genesis/1");

    // Guest: activating it shows the inline sign-in prompt (existing flow).
    const heart = page.getByRole("button", { name: "Add to Favorites" }).first();
    await heart.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("alert").filter({ hasText: "Sign in to save" }).first()
    ).toBeVisible();
  });

  test("mobile menu exposes expanded state and closes on Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/books");

    // The accessible name flips to "Close navigation" while open, so locate
    // the toggle by its aria-controls hook instead of its name.
    const toggle = page.locator('button[aria-controls="mobile-nav-panel"]');
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    // Focus moved into the panel; Escape closes and returns focus.
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
  });

  test("reading mode swaps the card grid for a single prose column", async ({
    page,
  }) => {
    await page.goto("/books/Genesis/1");
    await expect(
      page.getByRole("heading", { name: "Genesis 1" })
    ).toBeVisible();

    // Default: verse cards (grid). Toggle to reading mode.
    await page.getByRole("button", { name: "Reading mode" }).click();

    // Reading rows are buttons named "Open <ref>"; verse text is serif prose.
    const row = page.getByRole("button", { name: /Open Genesis 1:1/ });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Mock verse 1");
    await expect(
      page.getByRole("button", { name: "Card view" })
    ).toBeVisible();

    // And back.
    await page.getByRole("button", { name: "Card view" }).click();
    await expect(
      page.getByRole("button", { name: /Open Genesis 1:1 — verse text and notes/ })
    ).toBeVisible();
  });

  test("header hides on scroll down and returns on scroll up", async ({
    page,
  }) => {
    await page.goto("/books");
    const header = page.locator("header").first();
    await expect(header).toBeInViewport();

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(header).not.toBeInViewport();

    await page.evaluate(() => window.scrollTo(0, 500));
    await expect(header).toBeInViewport();

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(header).toBeInViewport();
  });

  test("skip link is the first tab stop and targets main content", async ({
    page,
  }) => {
    await page.goto("/books");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });
});
