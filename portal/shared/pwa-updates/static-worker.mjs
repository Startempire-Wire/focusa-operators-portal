import { installUpdateSafety } from "./worker.mjs";
import { deploymentFor } from "./contract.mjs";
importScripts("/pwa-version.js");
const descriptor = deploymentFor(
  self.__PWA_DEPLOYMENT__,
  self.__PWA_DEPLOYMENT__?.appId,
);
if (!descriptor) throw Error("immutable_deployment_binding_missing");
const CACHE_PREFIX = "pwa-public-offline:" + descriptor.appId + ":",
  CACHE = CACHE_PREFIX + descriptor.version;
const safety = installUpdateSafety(self, {
  appId: descriptor.appId,
  version: descriptor.version,
  cachePrefix: CACHE_PREFIX,
  cacheName: CACHE,
});
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const response = await fetch("/offline.html", {
        cache: "reload",
        redirect: "error",
      });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("text/html")
      )
        throw Error("offline_notice_unavailable");
      await (await caches.open(CACHE)).put("/offline.html", response);
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await safety.prune();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.mode !== "navigate" ||
    new URL(request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    fetch(request).catch(async () => {
      const saved = await (await caches.open(CACHE)).match("/offline.html");
      return (
        saved ||
        new Response(
          "Reconnect to continue / Vuelva a conectarse para continuar",
          {
            status: 503,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "no-store",
            },
          },
        )
      );
    }),
  );
});
