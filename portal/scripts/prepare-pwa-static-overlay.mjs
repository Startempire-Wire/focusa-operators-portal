import {
  cp,
  mkdir,
  readFile,
  writeFile,
  lstat,
  readdir,
  realpath,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative, join, dirname, basename } from "node:path";
import {
  isIdentifier,
  deploymentFor,
} from "../shared/pwa-updates/contract.mjs";
const [
  sourceArg,
  outArg,
  bundleArg,
  appId,
  version,
  eventPath = "/api/chat/portal-events",
  settingsPath = "/settings",
] = process.argv.slice(2);
if (
  !sourceArg ||
  !outArg ||
  !bundleArg ||
  !isIdentifier(appId) ||
  !isIdentifier(version) ||
  ![eventPath, settingsPath].every((p) => /^\/[A-Za-z0-9/_-]*$/.test(p))
)
  throw Error(
    "Usage: source new-output bundle appId immutableVersion [existing-event-path] [settings-path]",
  );
const source = await realpath(resolve(sourceArg)),
  out = join(
    await realpath(dirname(resolve(outArg))),
    basename(resolve(outArg)),
  ),
  bundle = await realpath(resolve(bundleArg));
if (source === out || out.startsWith(source + "/"))
  throw Error("candidate_must_be_separate");
try {
  await lstat(out);
  throw Error("candidate_already_exists");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const hash = (b) => createHash("sha256").update(b).digest("hex");
const manifest = [];
async function scan(root, dir = root) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, item.name),
      path = relative(root, file);
    if (item.isDirectory()) await scan(root, file);
    else if (item.isFile())
      manifest.push({ path, before: hash(await readFile(file)) });
    else throw Error("static_overlay_rejects_unreviewed_symlink:" + path);
  }
}
let previous = null;
try {
  previous = deploymentFor(
    JSON.parse(await readFile(join(source, "pwa-version.json"), "utf8")),
    appId,
  );
  if (!previous) throw Error("foreign_existing_update_binding");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
await scan(source);
await cp(source, out, { recursive: true, errorOnExist: true, force: false });
const copied = await lstat(out);
if (!copied.isDirectory() || copied.isSymbolicLink())
  throw Error("candidate_is_not_an_independent_directory");
const descriptor = { schema: "pwa-deployment.v1", appId, version };
await writeFile(
  join(out, "pwa-version.json"),
  JSON.stringify(descriptor) + "\n",
);
await writeFile(
  join(out, "pwa-version.js"),
  "self.__PWA_DEPLOYMENT__=" + JSON.stringify(descriptor) + ";\n",
);
const runtime = join(out, "pwa-runtime", version);
await mkdir(runtime, { recursive: true });
await cp(join(bundle, "shell.js"), join(runtime, "shell.js"));
await cp(join(bundle, "service-worker.js"), join(out, "service-worker.js"));
const launchFile = join(out, "launch.js");
const launch = await readFile(launchFile, "utf8");
const match =
  "  if ('serviceWorker' in navigator) window.addEventListener('load', () => {\n    navigator.serviceWorker.register('/service-worker.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});\n  }, { once: true });\n";
if (launch.includes(match))
  await writeFile(launchFile, launch.replace(match, ""));
else if (!previous || launch.includes("serviceWorker.register"))
  throw Error("unknown_legacy_registration_source");
const include =
  '<meta name="pwa-build-version" content="' +
  version +
  '" />\n    <script src="/pwa-runtime/' +
  version +
  '/shell.js" data-app-id="' +
  appId +
  '" data-build-version="' +
  version +
  '" data-events-bridge="' +
  eventPath +
  '" data-settings-paths="' +
  settingsPath +
  '"></script>\n    ';
let html = 0;
for (const record of manifest) {
  if (!record.path.endsWith(".html")) continue;
  const file = join(out, record.path),
    body = await readFile(file, "utf8");
  if (!body.includes("<head>")) continue;
  let updated;
  if (body.includes('name="pwa-build-version"')) {
    if (!previous) throw Error("unowned_existing_html_binding");
    const old = include.replaceAll(version, previous.version);
    const needle = "<head>\n    " + old;
    if (body.split(needle).length !== 2)
      throw Error("unknown_existing_html_binding");
    updated = body.replace(needle, "<head>\n    " + include);
  } else updated = body.replace("<head>", "<head>\n    " + include);
  await writeFile(file, updated);
  html++;
}
if (!html) throw Error("no_static_documents_bound");
for (const record of manifest) {
  record.after = hash(await readFile(join(out, record.path)));
  record.preserved = record.before === record.after;
}
const receipt = {
  schema: "pwa-static-overlay.v1",
  createdAt: new Date().toISOString(),
  source,
  out,
  descriptor,
  htmlDocumentsBound: html,
  modifiedExisting: manifest.filter((x) => !x.preserved).map((x) => x.path),
  preservedExistingFiles: manifest.filter((x) => x.preserved).length,
  manifest,
};
await writeFile(
  process.env.PWA_OVERLAY_RECEIPT || out + ".receipt.json",
  JSON.stringify(receipt, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    source,
    out,
    descriptor,
    htmlDocumentsBound: html,
    modifiedExisting: receipt.modifiedExisting.length,
    preservedExistingFiles: receipt.preservedExistingFiles,
  }),
);
