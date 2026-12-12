import { mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
// Reuse an explicitly supplied installed bundler; no package download or tenant path.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [out, bundler] = process.argv.slice(2);
if (!out || !bundler)
  throw Error(
    "Usage: node scripts/build-pwa-runtime.mjs OUTPUT_DIRECTORY ABSOLUTE_ROLLDOWN_MODULE",
  );
const { rolldown } = await import(pathToFileURL(resolve(bundler)).href);
await mkdir(out, { recursive: true });
for (const [entry, file] of [
  ["static-shell.mjs", "shell.js"],
  ["static-worker.mjs", "service-worker.js"],
]) {
  const bundle = await rolldown({
    input: resolve(root, "shared/pwa-updates", entry),
    treeshake: true,
  });
  await bundle.write({
    file: resolve(out, file),
    format: "iife",
    minify: true,
  });
  await bundle.close();
}
