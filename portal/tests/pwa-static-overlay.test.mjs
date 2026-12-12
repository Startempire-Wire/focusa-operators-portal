import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  symlink,
  lstat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
const script = resolve("scripts/prepare-pwa-static-overlay.mjs");
const launch =
  "/* branding */\n(() => {\n  if ('serviceWorker' in navigator) window.addEventListener('load', () => {\n    navigator.serviceWorker.register('/service-worker.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});\n  }, { once: true });\n})();\n";
test("current-release symlink is resolved before copy: candidate independent, every original byte preserved", async () => {
  const root = await mkdtemp(join(tmpdir(), "pwa-copy-")),
    source = join(root, "release"),
    bundle = join(root, "bundle"),
    current = join(root, "current"),
    out = join(root, "candidate");
  await mkdir(source);
  await mkdir(bundle);
  await symlink(source, current);
  const original = {
    "settings.html":
      "<!doctype html><html><head><title>Current overlay</title></head><body>KEEP</body></html>",
    "launch.js": launch,
    "service-worker.js": "old-safe-worker",
    "offline.html": "<head></head><p>offline</p>",
    "overlay.js": "KEEP CURRENT USER WORK",
  };
  for (const [name, value] of Object.entries(original))
    await writeFile(join(source, name), value);
  for (const name of ["shell.js", "service-worker.js"])
    await writeFile(join(bundle, name), "fixture-" + name);
  const output = JSON.parse(
    execFileSync(
      process.execPath,
      [script, current, out, bundle, "portable", "v1"],
      { encoding: "utf8" },
    ),
  );
  assert.equal((await lstat(out)).isDirectory(), true);
  assert.equal((await lstat(out)).isSymbolicLink(), false);
  for (const [name, value] of Object.entries(original))
    assert.equal(await readFile(join(source, name), "utf8"), value);
  assert.equal(
    await readFile(join(out, "overlay.js"), "utf8"),
    original["overlay.js"],
  );
  assert.match(
    await readFile(join(out, "settings.html"), "utf8"),
    /data-build-version="v1"/,
  );
  assert.equal(output.source, source);
  assert.equal(
    JSON.parse(await readFile(out + ".receipt.json", "utf8"))
      .preservedExistingFiles,
    1,
  );
  await assert.rejects(() => lstat(join(out, "pwa-overlay-receipt.json")));
});
test("an existing destination symlink fails closed before touching its target", async () => {
  const root = await mkdtemp(join(tmpdir(), "pwa-existing-")),
    source = join(root, "source"),
    bundle = join(root, "bundle"),
    out = join(root, "out");
  await mkdir(source);
  await mkdir(bundle);
  await writeFile(join(source, "KEEP"), "intact");
  await symlink(source, out);
  assert.throws(() =>
    execFileSync(
      process.execPath,
      [script, source, out, bundle, "portable", "v1"],
      { stdio: "pipe" },
    ),
  );
  assert.equal(await readFile(join(source, "KEEP"), "utf8"), "intact");
});
