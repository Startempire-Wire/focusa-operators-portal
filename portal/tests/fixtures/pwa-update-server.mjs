import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const bundle = process.env.PWA_FIXTURE_BUNDLE;
const port = Number(process.env.PORT || 18884);
if (!bundle) throw Error("PWA_FIXTURE_BUNDLE required");
const versions = new Map(),
  streams = new Map();
const descriptor = (host) => ({
  schema: "pwa-deployment.v1",
  appId: "test-app",
  version: versions.get(host) || "v1",
});
const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host || "localhost",
      url = new URL(req.url, "http://" + host);
    res.setHeader("Cache-Control", "no-store");
    if (url.pathname === "/fixture/deploy" && req.method === "POST") {
      const version = url.searchParams.get("version");
      if (!/^v\d+$/.test(version || "")) {
        res.writeHead(400).end();
        return;
      }
      versions.set(host, version);
      for (const reply of streams.get(host) || [])
        reply.write(
          "event: deployment-version\ndata: " +
            JSON.stringify(descriptor(host)) +
            "\n\n",
        );
      res.end("changed");
      return;
    }
    if (url.pathname === "/pwa-version.json") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(descriptor(host)));
      return;
    }
    if (url.pathname === "/pwa-version.js") {
      res.setHeader("Content-Type", "text/javascript");
      res.end(
        "self.__PWA_DEPLOYMENT__=" + JSON.stringify(descriptor(host)) + ";",
      );
      return;
    }
    if (url.pathname === "/events") {
      res.setHeader("Content-Type", "text/event-stream");
      res.write(
        "event: deployment-version\ndata: " +
          JSON.stringify(descriptor(host)) +
          "\n\n",
      );
      const list = streams.get(host) || new Set();
      streams.set(host, list);
      list.add(res);
      req.on("close", () => list.delete(res));
      return;
    }
    if (url.pathname === "/shell.js" || url.pathname === "/service-worker.js") {
      res.setHeader("Content-Type", "text/javascript");
      res.end(await readFile(resolve(bundle, url.pathname.slice(1))));
      return;
    }
    if (url.pathname === "/offline.html") {
      res.setHeader("Content-Type", "text/html");
      res.end("<!doctype html><p>Offline / Sin conexión</p>");
      return;
    }
    if (url.pathname === "/legacy") {
      res.setHeader("Content-Type", "text/html");
      res.end(
        "<!doctype html><main><h1>Legacy open page</h1><input aria-label=Draft value=keep></main>",
      );
      return;
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      '<!doctype html><html lang="' +
        (url.searchParams.get("lang") === "es" ? "es" : "en") +
        '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Portable update proof</title><script src="/shell.js" data-app-id="test-app" data-build-version="' +
        descriptor(host).version +
        '" data-events-bridge="/events"></script><style>body{font:16px system-ui;margin:24px;color:#173f35;background:#f7fbfa}main{max-width:720px;margin:auto}input,textarea{font:inherit;min-height:44px;max-width:100%}a{display:inline-block;padding:12px}</style></head><body><main><h1>Portable update proof</h1><a href="/settings">Settings</a><form id="work"><label>Unfinished draft<textarea id="draft"></textarea></label><input type="file" id="file"><button type="submit">Submit</button><button type="reset">Reset</button></form><div id="busy"></div></main><script>document.querySelector("form").addEventListener("submit",e=>e.preventDefault());window.fixtureEvents=new EventSource("/events");</script></body></html>',
    );
  } catch {
    res.writeHead(500).end("fixture failed");
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log("fixture-listening:" + port),
);
process.on("SIGTERM", () => {
  for (const list of streams.values()) for (const stream of list) stream.end();
  server.close();
});
