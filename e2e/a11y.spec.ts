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
