import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  createDeploymentVersionSource,
  validateDeployment,
} from "./pwa-deployment-version.mjs";
function fixture(appId) {
  const base = mkdtempSync(path.join(os.tmpdir(), "pwa-version-")),
    root = path.join(base, "releases"),
    pointer = path.join(base, "current");
  mkdirSync(root);
  let notify;
  const handles = [];
  const watch = (_p, fn) => {
    notify = fn;
    const h = {
      closed: false,
      on() {},
      unref() {},
      close() {
        this.closed = true;
      },
    };
    handles.push(h);
    return h;
  };
  function version(v) {
    const dir = path.join(root, v);
    mkdirSync(dir);
    writeFileSync(
      path.join(dir, "pwa-version.json"),
      JSON.stringify({ schema: "pwa-deployment.v1", appId, version: v }),
    );
    try {
      unlinkSync(pointer);
    } catch {}
    symlinkSync(dir, pointer);
    notify?.("rename", "current");
  }
  version("v1");
  return {
    root,
    pointer,
    version,
    handles,
    source: createDeploymentVersionSource({
      appId,
      releasePointer: pointer,
      allowedReleaseRoot: root,
      watch,
    }),
  };
}
test("descriptor is data-free and foreign apps/additional fields are rejected", () => {
  assert.deepEqual(
    validateDeployment(
      { schema: "pwa-deployment.v1", appId: "alpha", version: "v1" },
      "alpha",
    ),
    { schema: "pwa-deployment.v1", appId: "alpha", version: "v1" },
  );
  assert.throws(() =>
    validateDeployment(
      { schema: "pwa-deployment.v1", appId: "beta", version: "v1" },
      "alpha",
    ),
  );
  assert.throws(() =>
    validateDeployment(
      {
        schema: "pwa-deployment.v1",
        appId: "alpha",
        version: "v1",
        path: "/private",
      },
      "alpha",
    ),
  );
});
test("two installations emit only their own real pointer changes and share one watcher", () => {
  const a = fixture("alpha"),
    b = fixture("beta"),
    ae = [],
    be = [];
  const close = a.source.subscribe("actor", (v) => ae.push(v.version));
  a.source.subscribe("actor", () => {});
  b.source.subscribe("actor", (v) => be.push(v.version));
  assert.deepEqual(ae, ["v1"]);
  assert.deepEqual(be, ["v1"]);
  assert.equal(a.handles.length, 1);
  a.version("v2");
  assert.deepEqual(ae, ["v1", "v2"]);
  assert.deepEqual(be, ["v1"]);
  close();
  a.version("v3");
  assert.deepEqual(ae, ["v1", "v2"]);
  a.source.dispose();
  b.source.dispose();
  assert.equal(a.handles[0].closed, true);
});
test("missing/foreign/replaced descriptors become unavailable, never unchanged-success", () => {
  const a = fixture("alpha");
  const seen = [];
  a.source.subscribe(null, (v) => seen.push(v.version));
  const outside = mkdtempSync(path.join(os.tmpdir(), "pwa-foreign-"));
  writeFileSync(
    path.join(outside, "pwa-version.json"),
    JSON.stringify({
      schema: "pwa-deployment.v1",
      appId: "alpha",
      version: "secret-looking",
    }),
  );
  unlinkSync(a.pointer);
  symlinkSync(outside, a.pointer);
  assert.equal(a.source.current(), null);
  assert.equal(a.source.status().available, false);
  assert.deepEqual(seen, ["v1"]);
  a.version("v2");
  assert.deepEqual(seen, ["v1", "v2"]);
  a.source.dispose();
});
test("invalid bindings never watch a default tenant or arbitrary path", () => {
  assert.throws(() => createDeploymentVersionSource({}));
  assert.throws(() =>
    createDeploymentVersionSource({
      appId: "alpha",
      releasePointer: "/tmp/current",
      allowedReleaseRoot: "/tmp",
      versionFile: "../private",
    }),
  );
});

test("descriptor identifiers must be real strings, not coercible values",()=>{for(const value of [{schema:"pwa-deployment.v1",appId:undefined,version:undefined},{schema:"pwa-deployment.v1",appId:123,version:"v1"},{schema:"pwa-deployment.v1",appId:"one",version:null}])assert.throws(()=>validateDeployment(value,value.appId));});
