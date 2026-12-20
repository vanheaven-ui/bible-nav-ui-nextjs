// E2E webServer entry: wipes .next (avoids dev/prod manifest clashes), then
// runs `next build` and `next start` in this process tree with the upstream
// Bible API mock preloaded via --require (see mock-upstream.cjs).
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const mock = path.join(root, "e2e", "mock-upstream.cjs");

rmSync(path.join(root, ".next"), { recursive: true, force: true });

function run(args) {
  const result = spawnSync(
    process.execPath,
    ["--require", mock, nextBin, ...args],
    { cwd: root, stdio: "inherit", env: process.env }
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["build"]);
run(["start"]);
