import test from "node:test";
import assert from "node:assert/strict";
import { guardBrowserActivity } from "../shared/pwa-updates/activity.mjs";
test("pending same-origin writes block activation; reads/external calls do not; hook preserves outcome and ownership", async () => {
  let finish;
  const pending = new Promise((r) => (finish = r)),
    busy = new Set();
  const native = () => pending,
    win = {
      fetch: native,
      location: {
        href: "https://one.test/account",
        origin: "https://one.test",
      },
    };
  const stop = guardBrowserActivity(
    { setBusy: (id, on) => (on ? busy.add(id) : busy.delete(id)) },
    { window: win, navigator: {} },
  );
  const promise = win.fetch("/api/upload", {
    method: "POST",
    body: "private-not-read",
  });
  assert.equal(busy.size, 1);
  const read = win.fetch("/api/status");
  const other = win.fetch("https://other.test/api", { method: "POST" });
  assert.equal(busy.size, 1);
  finish("actual-response");
  assert.equal(await promise, "actual-response");
  await Promise.all([read, other]);
  assert.equal(busy.size, 0);
  stop();
  assert.equal(win.fetch, native);
});
test("microphone/share flows remain protected until every track stops; no audio is inspected", async () => {
  const busy = new Set();
  class Track extends EventTarget {
    readyState = "live";
    stop() {
      this.readyState = "ended";
    }
  }
  const tracks = [new Track(), new Track()],
    native = async () => ({ getTracks: () => tracks }),
    nav = { mediaDevices: { getUserMedia: native } };
  const stop = guardBrowserActivity(
    { setBusy: (id, on) => (on ? busy.add(id) : busy.delete(id)) },
    { window: {}, navigator: nav },
  );
  const stream = await nav.mediaDevices.getUserMedia({ audio: true });
  assert.equal(busy.size, 1);
  stream.getTracks()[0].stop();
  assert.equal(busy.size, 1);
  stream.getTracks()[1].stop();
  assert.equal(busy.size, 0);
  stop();
  assert.equal(nav.mediaDevices.getUserMedia, native);
});
