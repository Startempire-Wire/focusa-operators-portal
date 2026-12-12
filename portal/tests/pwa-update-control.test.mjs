import test from "node:test";
import assert from "node:assert/strict";
import {
  createUpdateControl,
  installUpdateControl,
} from "../shared/pwa-updates/control.mjs";
import { bridgeExistingEventSource } from "../shared/pwa-updates/legacy-stream-bridge.mjs";
import {
  deploymentResponse,
  deploymentEventsResponse,
} from "../shared/pwa-updates/server.mjs";
const binding = {
  appId: "one",
  contextId: "https://one.test/",
  storage: "browser-device",
  context: "browser-device",
};
let changes = 0;
const controller = {
  binding: () => ({
    appId: binding.appId,
    contextId: binding.contextId,
    storage: binding.storage,
  }),
  getPolicy: () => ({
    schema: "pwa-update-policy.v1",
    mode: "automatic",
    intervalMinutes: 180,
  }),
  getState: () => ({ phase: "current" }),
  setPolicy: (policy) => {
    changes++;
    return { policy, persisted: true };
  },
  check: async () => null,
  apply: async () => ({ state: "blocked" }),
};
test("browser capability catalog is local, strictly bound and uses one update owner", async () => {
  const owner = createUpdateControl(controller);
  assert.equal(owner.catalog().operations.length, 5);
  for (const other of [
    { ...binding, contextId: "https://two.test/" },
    { ...binding, unknown: true },
    undefined,
  ])
    await assert.rejects(() =>
      owner.execute({
        binding: other,
        operation: "updates.policy.set",
        policy: controller.getPolicy(),
      }),
    );
  await assert.rejects(() =>
    owner.execute({ binding, operation: "updates.status", policy: {} }),
  );
  assert.equal(changes, 0);
  await owner.execute({
    binding,
    operation: "updates.policy.set",
    policy: { ...controller.getPolicy(), mode: "manual" },
  });
  assert.equal(changes, 1);
  assert.equal(
    (await owner.execute({ binding, operation: "updates.activate" })).result
      .state,
    "blocked",
  );
});
test("native WebMCP is feature detected without faking a missing browser API", () => {
  const win = {};
  const no = installUpdateControl(controller, { window: win, navigator: {} });
  assert.equal(no.webMcpRegistered, false);
  assert.equal(typeof win.pwaUpdateControl.execute, "function");
  no.dispose();
  assert.equal(win.pwaUpdateControl, undefined);
  const names = [];
  const yes = installUpdateControl(controller, {
    window: win,
    navigator: {
      modelContext: {
        registerTool: (t) => names.push(t.name),
        unregisterTool: (n) => names.splice(names.indexOf(n), 1),
      },
    },
  });
  assert.equal(yes.webMcpRegistered, true);
  assert.equal(names.length, 5);
  yes.dispose();
  assert.equal(names.length, 0);
});
test("legacy bridge reuses only the explicitly bound existing stream and restores native constructor", () => {
  let opened = 0;
  class Source extends EventTarget {
    static OPEN = 1;
    constructor(url) {
      super();
      this.url = url;
      opened++;
    }
  }
  class Custom extends Event {
    constructor(type, { detail }) {
      super(type);
      this.detail = detail;
    }
  }
  const win = new EventTarget();
  Object.assign(win, {
    EventSource: Source,
    CustomEvent: Custom,
    location: { href: "https://one.test/settings", origin: "https://one.test" },
  });
  let received = 0;
  win.addEventListener("pwa:deployment-version", () => received++);
  const stop = bridgeExistingEventSource({ window: win, path: "/events" });
  const source = new win.EventSource("/events"),
    foreign = new win.EventSource("https://other.test/events");
  assert.equal(opened, 2);
  assert.equal(win.EventSource.OPEN, 1);
  for (const stream of [source, foreign])
    stream.dispatchEvent(
      new MessageEvent("deployment-version", {
        data: '{"schema":"pwa-deployment.v1","appId":"one","version":"v2"}',
      }),
    );
  assert.equal(received, 1);
  stop();
  assert.equal(win.EventSource, Source);
  source.dispatchEvent(new MessageEvent("deployment-version", { data: "{}" }));
  assert.equal(received, 1);
});
test("public deployment transports emit only a validated build and end on disconnect", async () => {
  const value = { schema: "pwa-deployment.v1", appId: "one", version: "v1" };
  assert.deepEqual(await deploymentResponse(value).json(), value);
  assert.throws(() => deploymentResponse({ ...value, email: "private" }));
  assert.throws(() => deploymentResponse({ schema: "pwa-deployment.v1", version: "v1" }));
  assert.throws(() => deploymentResponse({ ...value, appId: 123 }));
  const abort = new AbortController();
  const reply = deploymentEventsResponse(value, { signal: abort.signal });
  assert.equal(reply.headers.get("cache-control"), "no-store");
  const reader = reply.body.getReader();
  assert.match(
    new TextDecoder().decode((await reader.read()).value),
    /event: deployment-version/,
  );
  abort.abort();
  assert.equal((await reader.read()).done, true);
  assert.throws(() => deploymentEventsResponse(value, { leaseMs: 0 }));
});
