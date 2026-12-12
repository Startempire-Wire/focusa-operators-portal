import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createPortalLiveEvents } from "../server/portal-live-events.mjs";
class Response extends EventEmitter {
  chunks = [];
  writeHead() {}
  flushHeaders() {}
  write(v) {
    this.chunks.push(v);
  }
  end() {
    this.emit("close");
  }
}
test("real deployment subscription is separately event-driven and retains authorization/cleanup", () => {
  let subscriptions = 0,
    stops = 0,
    emit;
  const live = createPortalLiveEvents({
    canRead: (a) => a === "owner",
    readKey: () => 1,
    subscribeDeployment: (actor, fn) => {
      assert.equal(actor, "owner");
      subscriptions++;
      emit = fn;
      fn({ schema: "pwa-deployment.v1", appId: "alpha", version: "v1" });
      return () => stops++;
    },
  });
  assert.equal(live.open({}, new Response(), "foreign"), false);
  assert.equal(subscriptions, 0);
  const res = new Response();
  assert.equal(live.open({}, res, "owner"), true);
  assert.equal(subscriptions, 1);
  emit({ schema: "pwa-deployment.v1", appId: "alpha", version: "v2" });
  emit({
    schema: "pwa-deployment.v1",
    appId: "alpha",
    version: "v3",
    privatePath: "/secret",
  });
  const all = res.chunks.join("");
  assert.equal((all.match(/event: deployment-version/g) || []).length, 2);
  assert(!all.includes("/secret"));
  assert.equal((all.match(/event: office-changed/g) || []).length, 1);
  res.end();
  assert.equal(stops, 1);
  const count = res.chunks.length;
  emit({ schema: "pwa-deployment.v1", appId: "alpha", version: "v4" });
  assert.equal(res.chunks.length, count);
  live.close();
});
test("missing optional deployment source preserves existing stream; failing source is honest", () => {
  const plain = new Response(),
    bad = new Response();
  const a = createPortalLiveEvents({ canRead: () => true, readKey: () => 1 });
  a.open({}, plain, "owner");
  assert(!plain.chunks.join("").includes("deployment-version"));
  plain.end();
  a.close();
  const b = createPortalLiveEvents({
    canRead: () => true,
    readKey: () => 1,
    subscribeDeployment: () => {
      throw Error("binding unavailable");
    },
  });
  b.open({}, bad, "owner");
  assert(bad.chunks.join("").includes("event: pwa-update-unavailable"));
  assert(bad.chunks.join("").includes("event: office-changed"));
  bad.end();
  b.close();
});
