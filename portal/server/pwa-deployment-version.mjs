import {
  watch as nativeWatch,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import path from "node:path";

export const DEPLOYMENT_SCHEMA = "pwa-deployment.v1";
const identifier = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
export function validateDeployment(value, appId) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    value.schema !== DEPLOYMENT_SCHEMA ||
    value.appId !== appId ||
    typeof value.appId !== "string" ||
    typeof value.version !== "string" ||
    !identifier.test(value.appId) ||
    !identifier.test(value.version) ||
    Object.keys(value).some((k) => !["schema", "appId", "version"].includes(k))
  )
    throw Error("invalid_deployment_descriptor");
  return Object.freeze({
    schema: DEPLOYMENT_SCHEMA,
    appId: value.appId,
    version: value.version,
  });
}
function within(root, file) {
  const rel = path.relative(root, file);
  return (
    rel !== "" &&
    !rel.startsWith(".." + path.sep) &&
    rel !== ".." &&
    !path.isAbsolute(rel)
  );
}
/** Config is an installation-owned binding, never browser/request input. */
export function createDeploymentVersionSource({
  appId,
  releasePointer,
  allowedReleaseRoot,
  versionFile = "pwa-version.json",
  watch = nativeWatch,
  read = readFileSync,
  realpath = realpathSync,
  stat = statSync,
  now = Date.now,
} = {}) {
  if (
    typeof appId !== "string" ||
    !identifier.test(appId || "") ||
    !path.isAbsolute(releasePointer || "") ||
    !path.isAbsolute(allowedReleaseRoot || "") ||
    !versionFile ||
    path.isAbsolute(versionFile) ||
    versionFile.split(/[\\/]/).includes("..")
  )
    throw Error("invalid_deployment_source_binding");
  const listeners = new Set();
  let handle = null,
    closed = false,
    last = null,
    available = false;
  const root = realpath(allowedReleaseRoot);
  function current() {
    if (closed) return null;
    try {
      const release = realpath(releasePointer);
      if (!within(root, release)) throw Error("foreign_release");
      const file = realpath(path.join(release, versionFile));
      if (!within(release, file)) throw Error("foreign_descriptor");
      const metadata = stat(file);
      if (!metadata.isFile() || metadata.size < 2 || metadata.size > 2048)
        throw Error("invalid_descriptor_file");
      const value = validateDeployment(JSON.parse(read(file, "utf8")), appId);
      available = true;
      return value;
    } catch {
      available = false;
      return null;
    }
  }
  function publish() {
    const value = current();
    if (!value) {
      last = null;
      return;
    }
    if (last === value.version) return;
    last = value.version;
    for (const fn of listeners) {
      try {
        fn(value);
      } catch {
        /* One disconnected consumer cannot damage the source. */
      }
    }
  }
  function start() {
    if (handle || closed) return;
    handle = watch(path.dirname(releasePointer), (event, name) => {
      if (name === null || String(name) === path.basename(releasePointer))
        publish();
    });
    handle.on?.("error", () => {
      available = false;
      last = null;
      handle?.close();
      handle = null;
    });
    handle.unref?.();
  }
  return {
    current,
    subscribe(_actor, listener) {
      if (closed || typeof listener !== "function")
        throw Error("deployment_source_unavailable");
      start();
      listeners.add(listener);
      const value = current();
      if (value) {
        if (last !== value.version) {
          last = value.version;
          for (const fn of listeners) {
            try {
              fn(value);
            } catch {}
          }
        } else listener(value);
      }
      return () => listeners.delete(listener);
    },
    status() {
      return {
        configured: true,
        available,
        watching: Boolean(handle),
        observedAt: new Date(now()).toISOString(),
      };
    },
    dispose() {
      closed = true;
      handle?.close();
      handle = null;
      listeners.clear();
    },
  };
}
