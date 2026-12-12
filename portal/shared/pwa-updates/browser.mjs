import {
  DEFAULT_POLICY,
  validatePolicy,
  policyOrDefault,
  deploymentFor,
  isIdentifier,
} from "./contract.mjs";
/** App-bound, device-local update owner. Injected URLs must be same-origin. */
export function createUpdateController({
  appId,
  buildVersion,
  versionUrl = "/pwa-version.json",
  eventsUrl = null,
  serviceWorkerUrl = "/service-worker.js",
  scope = "/",
  defaultPolicy = DEFAULT_POLICY,
  window: win = globalThis.window,
  document: doc = globalThis.document,
  navigator: nav = globalThis.navigator,
  storage = win?.localStorage,
  fetch: fetcher = globalThis.fetch,
  EventSource: EventSourceType = globalThis.EventSource,
  now = Date.now,
  idleMs = 3000,
  onChange = () => {},
  autoStart = true,
} = {}) {
  if (
    !isIdentifier(appId) ||
    !isIdentifier(buildVersion) ||
    !win ||
    !doc ||
    !nav
  )
    throw Error("invalid_browser_update_binding");
  for (const raw of [versionUrl, eventsUrl, serviceWorkerUrl, scope].filter(
    Boolean,
  )) {
    if (new URL(raw, win.location.href).origin !== win.location.origin)
      throw Error("foreign_update_endpoint");
  }
  const contextId = new URL(scope, win.location.href).href;
  const key =
    "pwa-update-policy:" + encodeURIComponent(contextId) + ":" + appId;
  let policy = policyOrDefault(null, defaultPolicy);
  try {
    const raw = storage?.getItem(key);
    if (raw) policy = policyOrDefault(JSON.parse(raw), defaultPolicy);
  } catch {}
  let state = {
    schema: "pwa-update-state.v1",
    safetyRevision: 2,
    appId,
    contextId,
    version: buildVersion,
    activeWorkerVersion: null,
    waitingWorkerVersion: null,
    phase: "starting",
    policy,
    availableVersion: null,
    checkedAt: null,
    reason: null,
  };
  let registration = null,
    stream = null,
    timer = null,
    idleTimer = null,
    disposed = false,
    checking = null,
    applying = null,
    requestedVersion = null,
    lastInteraction = -Infinity,
    controllerExpected = false,
    expectedUntil = 0,
    intervalDue = false,
    activationReason = "deployment",
    hadController = !!nav.serviceWorker?.controller,
    started = false;
  const dirty = new Set(),
    busy = new Set(),
    listeners = new Set(),
    cleanup = [];
  const emit = (patch) => {
    state = { ...state, ...patch, policy };
    try {
      onChange({ ...state });
    } catch {}
    for (const fn of listeners) {
      try {
        fn({ ...state });
      } catch {}
    }
  };
  const automaticFor = (reason) =>
    policy.mode === "automatic" ||
    (policy.mode === "interval" && reason === "interval");
  const safe = () =>
    doc.activeElement?.tagName !== "IFRAME" &&
    !Array.from(doc.querySelectorAll?.("iframe") || []).some(
      (frame) => frame.getClientRects?.().length !== 0,
    ) &&
    dirty.size === 0 &&
    busy.size === 0 &&
    now() - lastInteraction >= idleMs &&
    !doc.querySelector?.('[data-update-blocking="true"], [aria-busy="true"]') &&
    !Array.from(doc.querySelectorAll?.("audio,video") || []).some(
      (m) => m.paused === false && !m.ended,
    );
  function listen(target, name, fn, options) {
    target?.addEventListener?.(name, fn, options);
    cleanup.push(() => target?.removeEventListener?.(name, fn, options));
  }
  function rpc(worker, message, timeout = 4500) {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        win.clearTimeout(t);
        channel.port1.close();
        resolve(value);
      };
      const t = win.setTimeout(() => finish(null), timeout);
      channel.port1.onmessage = (e) => finish(e.data);
      try {
        worker.postMessage(message, [channel.port2]);
      } catch {
        finish(null);
      }
    });
  }
  function scheduleIdle() {
    if (idleTimer) win.clearTimeout(idleTimer);
    if (policy.mode === "automatic" && registration?.waiting && !disposed)
      idleTimer = win.setTimeout(() => {
        idleTimer = null;
        if (safe()) void apply({ automatic: true, reason: "idle" });
      }, idleMs + 50);
  }
  async function apply({ automatic = false, reason = "manual" } = {}) {
    if (disposed || applying) return applying || { state: "unavailable" };
    if (!registration?.waiting) {
      emit({ phase: "unavailable", reason: "no-waiting-version" });
      return { state: "unavailable" };
    }
    if (automatic && !automaticFor(reason)) return { state: "manual" };
    if (!safe()) {
      emit({ phase: "blocked", reason: "save-or-finish-current-work" });
      scheduleIdle();
      return { state: "blocked" };
    }
    const candidate = await rpc(
      registration.waiting,
      { type: "GET_VERSION" },
      2000,
    );
    const target = state.availableVersion || buildVersion;
    if (candidate?.version !== target) {
      emit({
        phase: "downloading",
        waitingWorkerVersion: candidate?.version || null,
        reason: "waiting-for-current-deployment",
      });
      return { state: "blocked" };
    }
    emit({
      phase: "activating",
      waitingWorkerVersion: candidate.version,
      reason: null,
    });
    controllerExpected = true;
    expectedUntil = now() + 8000;
    applying = rpc(registration.waiting, {
      type: "PWA_ACTIVATE",
      appId,
      automatic,
      reason,
    })
      .then((value) => {
        if (value?.state !== "activating") {
          controllerExpected = false;
          emit({
            phase: "blocked",
            reason: value?.reason || "activation-not-confirmed",
          });
        }
        return value || { state: "blocked" };
      })
      .finally(() => {
        applying = null;
      });
    return applying;
  }
  function waiting(reason = "deployment") {
    if (!registration?.waiting || !nav.serviceWorker.controller) return;
    emit({ phase: "ready", reason: null });
    if (automaticFor(reason)) void apply({ automatic: true, reason });
  }
  async function check(reason = "manual") {
    if (disposed || checking) return checking;
    if (nav.onLine === false) {
      emit({ phase: "offline", reason: "offline" });
      return null;
    }
    checking = (async () => {
      emit({ phase: "checking", reason: null });
      try {
        const response = await fetcher(versionUrl, {
          cache: "no-store",
          credentials: "same-origin",
          redirect: "error",
        });
        if (
          !response.ok ||
          !response.headers.get("content-type")?.includes("json")
        )
          throw Error("version-unavailable");
        const descriptor = deploymentFor(await response.json(), appId);
        if (!descriptor) throw Error("invalid-version");
        emit({
          checkedAt: new Date(now()).toISOString(),
          availableVersion:
            descriptor.version === buildVersion ? null : descriptor.version,
        });
        if (descriptor.version !== buildVersion) {
          activationReason = reason;
          if (requestedVersion !== descriptor.version) {
            await registration?.update();
            requestedVersion = descriptor.version;
          }
        }
        if (registration?.waiting) waiting(reason);
        else
          emit({
            phase:
              descriptor.version === buildVersion ? "current" : "downloading",
          });
        return descriptor;
      } catch {
        emit({ phase: "unavailable", reason: "version-check-unavailable" });
        return null;
      }
    })().finally(() => {
      checking = null;
    });
    return checking;
  }
  function schedule() {
    if (timer) win.clearTimeout(timer);
    timer = null;
    if (disposed || policy.mode === "manual") return;
    timer = win.setTimeout(() => {
      timer = null;
      if (!doc.hidden) {
        intervalDue = false;
        void check("interval");
      } else intervalDue = true;
      schedule();
    }, policy.intervalMinutes * 60000);
  }
  function setPolicy(value) {
    const candidate = validatePolicy(value);
    let persisted = false;
    try {
      if (storage) {
        storage.setItem(key, JSON.stringify(candidate));
        persisted = true;
      }
    } catch {}
    policy = candidate;
    emit({ reason: persisted ? null : "preference-for-this-window-only" });
    schedule();
    if (registration?.waiting && policy.mode === "automatic") waiting("policy");
    return { policy: { ...policy }, persisted };
  }
  function handleWork(event) {
    if (event.target?.closest?.("[data-pwa-update-controls]")) return;
    lastInteraction = now();
    if (event.type === "input" || event.type === "change") {
      const target = event.target;
      if (
        target?.matches?.('input,textarea,select,[contenteditable="true"]') &&
        !target.closest?.("[data-pwa-update-controls]")
      )
        dirty.add(target);
    }
    if (event.type === "pointerdown" && event.target?.tagName === "CANVAS")
      dirty.add(event.target);
    if (
      event.type === "submit" &&
      !event.target?.closest?.("[data-pwa-update-controls]")
    )
      busy.add(event.target);
    scheduleIdle();
  }
  function message(event) {
    const data = event.data;
    if (data?.appId !== appId) return;
    if (data.type === "PWA_QUERY_SAFETY") {
      if (safe() && (!data.automatic || automaticFor(data.reason))) {
        controllerExpected = true;
        expectedUntil = now() + 8000;
      }
      event.ports?.[0]?.postMessage({
        schema: "pwa-client-safety.v1",
        safetyRevision: 2,
        appId,
        version: buildVersion,
        safe: safe(),
        allowAutomatic: automaticFor(data.reason),
      });
    } else if (data.type === "PWA_QUERY_VERSION")
      event.ports?.[0]?.postMessage({
        schema: "pwa-client-version.v1",
        appId,
        version: buildVersion,
      });
  }
  async function start() {
    if (started || disposed) return;
    started = true;
    if (!nav.serviceWorker) {
      emit({ phase: "unsupported", reason: "service-worker-unavailable" });
      return;
    }
    listen(nav.serviceWorker, "message", message);
    listen(nav.serviceWorker, "controllerchange", async () => {
      if (
        controllerExpected &&
        hadController &&
        now() <= expectedUntil &&
        safe()
      ) {
        emit({ phase: "reloading" });
        win.location.reload();
      } else {
        controllerExpected = false;
        const active = nav.serviceWorker.controller
          ? await rpc(
              nav.serviceWorker.controller,
              { type: "GET_VERSION" },
              2000,
            )
          : null;
        if (disposed) return;
        emit({
          activeWorkerVersion: active?.version || null,
          phase: active?.version === buildVersion ? "current" : "ready",
          reason:
            active?.version === buildVersion
              ? null
              : "new-worker-active-page-preserved",
        });
        nav.serviceWorker.controller?.postMessage({
          type: "PWA_CLIENT_READY",
          appId,
          version: buildVersion,
        });
      }
      hadController = true;
    });
    for (const type of ["input", "change", "submit", "pointerdown", "keydown"])
      listen(doc, type, handleWork, true);
    listen(
      doc,
      "reset",
      (event) => {
        win.setTimeout(() => {
          if (event.defaultPrevented) return;
          for (const el of dirty)
            if (event.target?.contains?.(el)) dirty.delete(el);
          busy.delete(event.target);
          scheduleIdle();
        }, 0);
      },
      true,
    );
    for (const event of ["pause", "ended"])
      listen(doc, event, scheduleIdle, true);
    listen(win, "storage", (event) => {
      if (event.key !== key) return;
      try {
        policy = policyOrDefault(JSON.parse(event.newValue), defaultPolicy);
        emit({});
        schedule();
        scheduleIdle();
      } catch {}
    });
    listen(win, "online", () => {
      void check("online");
    });
    listen(doc, "visibilitychange", () => {
      if (!doc.hidden) {
        void check(intervalDue ? "interval" : "visible");
        intervalDue = false;
        nav.serviceWorker.controller?.postMessage({
          type: "PWA_CLIENT_READY",
          appId,
          version: buildVersion,
        });
      }
    });
    try {
      registration = await nav.serviceWorker.register(serviceWorkerUrl, {
        scope,
        updateViaCache: "none",
      });
      if (disposed) return;
      listen(registration, "updatefound", () => {
        const candidate = registration.installing;
        listen(candidate, "statechange", () => {
          if (candidate.state === "installed") waiting(activationReason);
          else if (candidate.state === "redundant") {
            requestedVersion = null;
            emit({ phase: "unavailable", reason: "download-not-installed" });
          }
        });
      });
      await registration.update();
      if (nav.serviceWorker.controller) {
        const active = await rpc(
          nav.serviceWorker.controller,
          { type: "GET_VERSION" },
          1000,
        );
        emit({ activeWorkerVersion: active?.version || null });
      }
      nav.serviceWorker.controller?.postMessage({
        type: "PWA_CLIENT_READY",
        appId,
        version: buildVersion,
      });
      await check("launch");
    } catch {
      emit({
        phase: "unavailable",
        reason: "service-worker-registration-unavailable",
      });
    }
    const versionEvent = (value) => {
      const descriptor = deploymentFor(value, appId);
      if (
        descriptor &&
        descriptor.version !== buildVersion &&
        descriptor.version !== requestedVersion
      )
        void check("deployment");
    };
    listen(win, "pwa:deployment-version", (event) =>
      versionEvent(event.detail),
    );
    const connectEvents = () => {
      if (disposed || doc.hidden || stream || !eventsUrl || !EventSourceType)
        return;
      try {
        stream = new EventSourceType(eventsUrl);
        stream.addEventListener("deployment-version", (event) => {
          try {
            versionEvent(JSON.parse(event.data));
          } catch {}
        });
      } catch {
        stream = null;
      }
    };
    connectEvents();
    listen(doc, "visibilitychange", () => {
      if (doc.hidden) {
        stream?.close();
        stream = null;
      } else connectEvents();
    });
    schedule();
  }
  const api = {
    binding: () => ({ appId, contextId, storage: "browser-device" }),
    start,
    getPolicy: () => ({ ...policy }),
    setPolicy,
    getState: () => ({ ...state }),
    subscribe(fn) {
      listeners.add(fn);
      fn({ ...state });
      return () => listeners.delete(fn);
    },
    check: () => check("manual"),
    apply: () => apply(),
    markDirty(id, value) {
      value ? dirty.add(id) : dirty.delete(id);
      scheduleIdle();
    },
    setBusy(id, value) {
      value ? busy.add(id) : busy.delete(id);
      scheduleIdle();
    },
    dispose() {
      disposed = true;
      for (const fn of cleanup) fn();
      stream?.close();
      if (timer) win.clearTimeout(timer);
      if (idleTimer) win.clearTimeout(idleTimer);
      listeners.clear();
    },
  };
  if (autoStart) void start();
  return api;
}
