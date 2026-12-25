// E2E webServer entry: builds and starts Next.js in this process tree with
// the upstream Bible API mock preloaded via --require (see
// mock-upstream.cjs). Uses an isolated distDir (.next-e2e) so mock ISR/fetch
// cache entries can never leak into the dev/prod `.next` directory.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const mock = path.join(root, "e2e", "mock-upstream.cjs");

// Isolated distDir: the mock's ISR/fetch cache must never leak into the
// dev/prod `.next` directory (a following `pnpm dev` would serve "Mock
// verse …" HTML otherwise).
const e2eEnv = {
  ...process.env,
  BIBLE_NAV_DIST_DIR: ".next-e2e",
};
rmSync(path.join(root, ".next-e2e"), { recursive: true, force: true });

function run(args) {
  const result = spawnSync(
    process.execPath,
    ["--require", mock, nextBin, ...args],
    { cwd: root, stdio: "inherit", env: e2eEnv }
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["build"]);
run(["start"]);
