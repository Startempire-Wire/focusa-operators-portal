import test from "node:test";
import assert from "node:assert/strict";
import { createUpdateController } from "../shared/pwa-updates/browser.mjs";
import {
  DEFAULT_POLICY,
  validatePolicy,
} from "../shared/pwa-updates/contract.mjs";
import {
  installUpdateSafety,
  findOwnedAsset,
} from "../shared/pwa-updates/worker.mjs";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Events extends EventTarget {}
function fixture({
  mode = "automatic",
  candidate = null,
  current = "v1",
  origin = "https://alpha.test",
  scope = "/",
} = {}) {
  const memory = new Map([["unrelated-draft", "KEEP"]]),
    storage = {
      getItem: (k) => memory.get(k) || null,
      setItem: (k, v) => memory.set(k, v),
    };
  let reloads = 0,
    updates = 0,
    activations = 0,
    remote = current;
  const win = new Events();
  Object.assign(win, {
    location: { href: origin + scope, origin, reload: () => reloads++ },
    setTimeout,
    clearTimeout,
  });
  const doc = new Events();
  Object.assign(doc, {
    hidden: false,
    querySelector: () => null,
    querySelectorAll: () => [],
    activeElement: null,
  });
  const worker = (v) => ({
    postMessage: (m, ports) => {
      if (m.type === "GET_VERSION") ports?.[0]?.postMessage({ version: v });
      if (m.type === "PWA_ACTIVATE") {
        activations++;
        ports[0].postMessage({ state: "activating", version: v });
      }
      ports?.[0]?.close();
    },
  });
  const reg = new Events();
  Object.assign(reg, {
    waiting: candidate ? worker(candidate) : null,
    installing: null,
    update: async () => {
      updates++;
    },
  });
  const sw = new Events();
  Object.assign(sw, { controller: worker("v1"), register: async () => reg });
  const nav = { onLine: true, serviceWorker: sw };
  const fetcher = async () => ({
    ok: true,
    headers: { get: () => "application/json" },
    json: async () => ({
      schema: "pwa-deployment.v1",
      appId: "sample",
      version: remote,
    }),
  });
  const controller = createUpdateController({
    appId: "sample",
    buildVersion: "v1",
    window: win,
    document: doc,
    navigator: nav,
    storage,
    fetch: fetcher,
    idleMs: 0,
    scope,
    defaultPolicy: { ...DEFAULT_POLICY, mode },
    autoStart: false,
  });
  return {
    controller,
    win,
    doc,
    sw,
    reg,
    worker,
    memory,
    remote: (v) => (remote = v),
    counts: () => ({ reloads, updates, activations }),
  };
}
test("policy defaults are automatic3h; invalid/extra values fail closed", () => {
  assert.equal(DEFAULT_POLICY.mode, "automatic");
  assert.equal(DEFAULT_POLICY.intervalMinutes, 180);
  assert.throws(() =>
    validatePolicy({ ...DEFAULT_POLICY, intervalMinutes: 0 }),
  );
  assert.throws(() => validatePolicy({ ...DEFAULT_POLICY, cache: "/private" }));
});
test("unchanged deployment never reloads; actual version event triggers one checked update", async (t) => {
  const f = fixture();
  t.after(() => f.controller.dispose());
  await f.controller.start();
  assert.equal(f.counts().activations, 0);
  assert.equal(f.controller.getState().phase, "current");
  f.remote("v2");
  f.reg.waiting = f.worker("v2");
  f.win.dispatchEvent(
    new CustomEvent("pwa:deployment-version", {
      detail: { schema: "pwa-deployment.v1", appId: "foreign", version: "v2" },
    }),
  );
  await wait(10);
  assert.equal(f.counts().activations, 0);
  f.win.dispatchEvent(
    new CustomEvent("pwa:deployment-version", {
      detail: { schema: "pwa-deployment.v1", appId: "sample", version: "v2" },
    }),
  );
  await wait(25);
  assert.equal(f.counts().activations, 1);
  f.sw.dispatchEvent(new Event("controllerchange"));
  assert.equal(f.counts().reloads, 1);
});
test("manual and interval modes do not auto-activate on launch or ordinary change", async (t) => {
  for (const mode of ["manual", "interval"]) {
    const f = fixture({ mode, candidate: "v2", current: "v2" });
    t.after(() => f.controller.dispose());
    await f.controller.start();
    await wait(10);
    assert.equal(f.counts().activations, 0);
    assert.equal(f.controller.getState().phase, "ready");
    await f.controller.apply();
    assert.equal(f.counts().activations, 1);
  }
});
test("dirty/pending work blocks even explicit activation and survives the check", async (t) => {
  const f = fixture({ mode: "manual", candidate: "v2", current: "v2" });
  t.after(() => f.controller.dispose());
  await f.controller.start();
  f.controller.markDirty("draft", true);
  assert.equal((await f.controller.apply()).state, "blocked");
  assert.equal(f.counts().activations, 0);
  f.controller.markDirty("draft", false);
  f.controller.setBusy("upload", true);
  assert.equal((await f.controller.apply()).state, "blocked");
  assert.equal(f.memory.get("unrelated-draft"), "KEEP");
  f.controller.setBusy("upload", false);
  await f.controller.apply();
  assert.equal(f.counts().activations, 1);
});
test("app scope and two installations cannot inherit each other preference or foreign endpoints", async (t) => {
  const a = fixture({ origin: "https://one.test" }),
    b = fixture({ origin: "https://two.test" });
  t.after(() => {
    a.controller.dispose();
    b.controller.dispose();
  });
  a.controller.setPolicy({ ...DEFAULT_POLICY, mode: "manual" });
  assert.equal(b.controller.getPolicy().mode, "automatic");
  assert.notEqual(
    a.controller.binding().contextId,
    b.controller.binding().contextId,
  );
  assert.throws(() =>
    createUpdateController({
      appId: "sample",
      buildVersion: "v1",
      window: a.win,
      document: a.doc,
      navigator: {},
      versionUrl: "https://foreign.test/version",
    }),
  );
});
test("candidate must match the actual current deployment before activation", async (t) => {
  const f = fixture({ candidate: "v2", current: "v3" });
  t.after(() => f.controller.dispose());
  await f.controller.start();
  await wait(20);
  assert.equal(f.counts().activations, 0);
  assert.equal(
    f.controller.getState().reason,
    "waiting-for-current-deployment",
  );
});
function workerFixture(states) {
  let skips = 0;
  const names = new Set(["own-v1", "own-v2", "other-private"]),
    deletes = [];
  const worker = new Events();
  const clients = states.map((s, i) => ({
    url: "https://one.test/app/" + i,
    postMessage: (m, ports) => {
      if (s !== null)
        ports[0].postMessage(
          m.type === "PWA_QUERY_SAFETY"
            ? {
                schema: "pwa-client-safety.v1",
                safetyRevision: s.safetyRevision ?? 2,
                appId: "sample",
                version: s.version,
                safe: s.safe,
                allowAutomatic: s.allowAutomatic,
              }
            : {
                schema: "pwa-client-version.v1",
                appId: "sample",
                version: s.version,
              },
        );
      ports[0].close();
    },
  }));
  Object.assign(worker, {
    registration: { scope: "https://one.test/app/" },
    clients: { matchAll: async () => clients },
    skipWaiting: async () => skips++,
    caches: {
      keys: async () => [...names],
      delete: async (n) => {
        deletes.push(n);
        names.delete(n);
      },
    },
  });
  return {
    owner: installUpdateSafety(worker, {
      appId: "sample",
      version: "v2",
      cachePrefix: "own-",
      cacheName: "own-v2",
      timeoutMs: 10,
    }),
    deletes,
    names,
    skips: () => skips,
  };
}
test("all tabs must be known safe, and another manual tab blocks automatic takeover", async () => {
  for (const states of [
    [{ version: "v1", safe: true, allowAutomatic: true }, null],
    [{ version: "v1", safe: false, allowAutomatic: true }],
    [{ version: "v1", safe: true, allowAutomatic: false }],
  ]) {
    const f = workerFixture(states);
    assert.equal(
      (await f.owner.activate({ automatic: true })).state,
      "blocked",
    );
    assert.equal(f.skips(), 0);
  }
});
test("old client/unknown state retains assets; only obsolete owned UI caches retire", async () => {
  const state = { version: "v1", safe: true, allowAutomatic: true };
  const f = workerFixture([state]);
  assert.equal(
    (await f.owner.activate({ automatic: true })).state,
    "activating",
  );
  assert.equal((await f.owner.prune()).waitingForClients, true);
  assert.equal(f.deletes.length, 0);
  state.version = "v2";
  assert.equal((await f.owner.prune()).retired, 1);
  assert.deepEqual(f.deletes, ["own-v1"]);
  assert(f.names.has("other-private"));
});
test("retained cache lookup never serves private, cross-origin or write requests", async () => {
  let opens = 0;
  const cache = {
    keys: async () => ["other", "own-v1"],
    open: async () => {
      opens++;
      return { match: async () => new Response("public asset") };
    },
  };
  for (const req of [
    new Request("https://one.test/api/client"),
    new Request("https://foreign.test/_app/immutable/a.js"),
    new Request("https://one.test/_app/immutable/a.js", { method: "POST" }),
  ])
    assert.equal(
      await findOwnedAsset(cache, "own-", req, "https://one.test"),
      undefined,
    );
  assert.equal(opens, 0);
  assert.equal(
    await (
      await findOwnedAsset(
        cache,
        "own-",
        new Request("https://one.test/_app/immutable/a.js"),
        "https://one.test",
      )
    ).text(),
    "public asset",
  );
  assert.equal(opens, 1);
});

test("an older safety protocol cannot approve new media/write-aware takeover", async () => {
  const f = workerFixture([
    { version: "v1", safe: true, allowAutomatic: true, safetyRevision: 1 },
  ]);
  assert.equal((await f.owner.activate({ automatic: true })).state, "blocked");
  assert.equal(f.skips(), 0);
});

test("initial claim of the current build is not advertised as another available update", async (t) => {
  const f = fixture();
  t.after(() => f.controller.dispose());
  await f.controller.start();
  f.sw.dispatchEvent(new Event("controllerchange"));
  await wait(15);
  assert.equal(f.controller.getState().phase, "current");
  assert.equal(f.controller.getState().activeWorkerVersion, "v1");
  assert.equal(f.controller.getState().availableVersion, null);
  assert.equal(f.counts().reloads, 0);
});

test("browser fallback checks actual changes at the chosen interval and catches up after visibility resumes", async (t) => {
  for (const hidden of [false, true]) {
    const f = fixture({ mode: "interval" }),
      queued = [];
    const native = f.win.setTimeout;
    f.win.setTimeout = (fn, ms) => {
      if (ms >= 900000) {
        const token = { fn, cancelled: false };
        queued.push(token);
        return token;
      }
      return native(fn, ms);
    };
    f.win.clearTimeout = (id) => {
      if (id && typeof id === "object" && "cancelled" in id)
        id.cancelled = true;
      else clearTimeout(id);
    };
    t.after(() => f.controller.dispose());
    await f.controller.start();
    f.remote("v2");
    f.reg.waiting = f.worker("v2");
    f.doc.hidden = hidden;
    const timer = queued.find((x) => !x.cancelled);
    assert(timer);
    timer.fn();
    await wait(15);
    if (hidden) {
      assert.equal(f.counts().activations, 0);
      f.doc.hidden = false;
      f.doc.dispatchEvent(new Event("visibilitychange"));
      await wait(15);
    }
    assert.equal(f.counts().activations, 1);
  }
});
