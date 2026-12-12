/** Migration adapter for source-diverged static shells. Attaches to their existing
 * same-origin EventSource instead of opening a second stream. New shells should
 * dispatch the browser event directly from their transport owner. */
export function bridgeExistingEventSource({
  window: win = globalThis.window,
  path,
  event = "deployment-version",
  targetEvent = "pwa:deployment-version",
} = {}) {
  if (
    !win ||
    typeof win.EventSource !== "function" ||
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//")
  )
    throw Error("invalid_event_stream_binding");
  const Native = win.EventSource;
  let stopped = false;
  const attached = new Set();
  class BoundEventSource extends Native {
    constructor(url, options) {
      super(url, options);
      const endpoint = new URL(url, win.location.href);
      if (endpoint.origin !== win.location.origin || endpoint.pathname !== path)
        return;
      const forward = (message) => {
        try {
          win.dispatchEvent(
            new win.CustomEvent(targetEvent, {
              detail: JSON.parse(message.data),
            }),
          );
        } catch {}
      };
      this.addEventListener(event, forward);
      attached.add({ source: this, forward });
    }
  }
  win.EventSource = BoundEventSource;
  return () => {
    if (stopped) return;
    stopped = true;
    for (const { source, forward } of attached)
      source.removeEventListener(event, forward);
    attached.clear();
    if (win.EventSource === BoundEventSource) win.EventSource = Native;
  };
}
