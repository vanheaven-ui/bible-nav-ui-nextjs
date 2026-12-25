import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // e2e/*.spec.ts belongs to Playwright, not Vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
