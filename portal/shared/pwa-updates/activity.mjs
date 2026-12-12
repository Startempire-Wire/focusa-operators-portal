/** Conservatively track existing browser work without reading request bodies or
 * media content. Transparent hooks are restored only if still owned by us. */
export function guardBrowserActivity(
  controller,
  {
    window: win = globalThis.window,
    navigator: nav = globalThis.navigator,
  } = {},
) {
  const cleanup = [];
  let disposed = false;
  const original = win?.fetch;
  if (typeof original === "function") {
    function guarded(input, init) {
      let protect = false;
      try {
        const method = String(
            init?.method || input?.method || "GET",
          ).toUpperCase(),
          url = new URL(
            typeof input === "string" || input instanceof URL
              ? input
              : input.url,
            win.location.href,
          );
        protect =
          url.origin === win.location.origin &&
          !["GET", "HEAD", "OPTIONS"].includes(method);
      } catch {
        /* Native fetch retains validation ownership. */
      }
      const token = Symbol("inflight-write");
      if (protect) controller.setBusy(token, true);
      const finish = () => {
        if (protect && !disposed) controller.setBusy(token, false);
      };
      try {
        return Promise.resolve(
          Reflect.apply(original, this, arguments),
        ).finally(finish);
      } catch (error) {
        finish();
        throw error;
      }
    }
    win.fetch = guarded;
    cleanup.push(() => {
      if (win.fetch === guarded) win.fetch = original;
    });
  }
  const devices = nav?.mediaDevices;
  for (const name of ["getUserMedia", "getDisplayMedia"]) {
    const native = devices?.[name];
    if (typeof native !== "function") continue;
    function capture() {
      const token = Symbol("active-media");
      controller.setBusy(token, true);
      return Promise.resolve()
        .then(() => Reflect.apply(native, this, arguments))
        .then(
          (stream) => {
            if (disposed) return stream;
            const tracks = stream.getTracks();
            const check = () => {
              if (tracks.every((t) => t.readyState === "ended"))
                controller.setBusy(token, false);
            };
            for (const track of tracks) {
              track.addEventListener?.("ended", check);
              cleanup.push(() => track.removeEventListener?.("ended", check));
              const stop = track.stop;
              if (typeof stop === "function") {
                function guardedStop() {
                  try {
                    return Reflect.apply(stop, this, arguments);
                  } finally {
                    check();
                  }
                }
                try {
                  track.stop = guardedStop;
                  cleanup.push(() => {
                    if (track.stop === guardedStop) track.stop = stop;
                  });
                } catch {
                  /* A non-writable native stop stays conservatively busy until close. */
                }
              }
            }
            check();
            return stream;
          },
          (error) => {
            if (!disposed) controller.setBusy(token, false);
            throw error;
          },
        );
    }
    try {
      devices[name] = capture;
      cleanup.push(() => {
        if (devices[name] === capture) devices[name] = native;
      });
    } catch {
      /* An immutable browser API is not overridden. */
    }
  }
  return () => {
    disposed = true;
    for (const stop of cleanup.reverse()) stop();
  };
}
