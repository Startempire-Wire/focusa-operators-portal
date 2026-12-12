import { isIdentifier } from "./contract.mjs";
/** Browser worker-only protocol. No private caching, storage or write replay. */
export function installUpdateSafety(
  worker,
  { appId, version, cachePrefix, cacheName, timeoutMs = 3000 } = {},
) {
  if (
    !isIdentifier(appId) ||
    !isIdentifier(version) ||
    !cachePrefix ||
    !cacheName?.startsWith(cachePrefix)
  )
    throw Error("invalid_worker_update_binding");
  let activating = null,
    pruning = null;
  const inScope = (client) => {
    try {
      const u = new URL(client.url),
        scope = new URL(worker.registration.scope);
      return u.origin === scope.origin && u.pathname.startsWith(scope.pathname);
    } catch {
      return false;
    }
  };
  const clients = async () =>
    (
      await worker.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      })
    ).filter(inScope);
  function ask(client, type, detail = {}) {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        channel.port1.close();
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      channel.port1.onmessage = (e) => finish(e.data);
      try {
        client.postMessage({ type, appId, version, ...detail }, [
          channel.port2,
        ]);
      } catch {
        finish(null);
      }
    });
  }
  async function barrier(automatic, reason) {
    const open = await clients();
    const states = await Promise.all(
      open.map((c) => ask(c, "PWA_QUERY_SAFETY", { automatic, reason })),
    );
    return states.every(
      (v) =>
        v?.schema === "pwa-client-safety.v1" &&
        v.appId === appId &&
        v.safetyRevision === 2 &&
        isIdentifier(v.version) &&
        v.safe === true &&
        (!automatic || v.allowAutomatic === true),
    );
  }
  async function activate({ automatic = false, reason = "manual" } = {}) {
    if (activating) return activating;
    activating = (async () => {
      if (!(await barrier(automatic, reason)))
        return {
          schema: "pwa-activation.v1",
          state: "blocked",
          reason: "open-work-or-unknown-window",
        };
      await worker.skipWaiting();
      return { schema: "pwa-activation.v1", state: "activating", version };
    })();
    try {
      return await activating;
    } finally {
      activating = null;
    }
  }
  async function prune() {
    if (pruning) return pruning;
    pruning = (async () => {
      const open = await clients();
      const states = await Promise.all(
        open.map((c) => ask(c, "PWA_QUERY_VERSION")),
      );
      if (
        !states.every(
          (v) =>
            v?.schema === "pwa-client-version.v1" &&
            v.appId === appId &&
            v.version === version,
        )
      )
        return { retired: 0, waitingForClients: true };
      const keys = await worker.caches.keys();
      const old = keys.filter(
        (k) => k.startsWith(cachePrefix) && k !== cacheName,
      );
      await Promise.all(old.map((k) => worker.caches.delete(k)));
      return { retired: old.length, waitingForClients: false };
    })();
    try {
      return await pruning;
    } finally {
      pruning = null;
    }
  }
  worker.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "GET_VERSION") {
      event.ports?.[0]?.postMessage({ version, cache: cacheName, appId });
      return;
    }
    if (data.appId !== appId && data.type !== "SKIP_WAITING") return;
    if (data.type === "PWA_ACTIVATE" || data.type === "SKIP_WAITING") {
      const promise = activate({
        automatic: data.type === "PWA_ACTIVATE" && data.automatic === true,
        reason: data.reason === "interval" ? "interval" : "manual",
      }).then((result) => event.ports?.[0]?.postMessage(result));
      event.waitUntil?.(promise);
      return;
    }
    if (data.type === "PWA_CLIENT_READY") event.waitUntil?.(prune());
  });
  return { activate, prune };
}

/** Only public hashed interface assets may be read from retained owned caches. */
export async function findOwnedAsset(caches, cachePrefix, request, origin) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return undefined;
  }
  if (
    request.method !== "GET" ||
    url.origin !== origin ||
    !url.pathname.startsWith("/_app/immutable/")
  )
    return undefined;
  for (const name of await caches.keys()) {
    if (!name.startsWith(cachePrefix)) continue;
    const response = await (await caches.open(name)).match(request);
    if (response) return response;
  }
  return undefined;
}
