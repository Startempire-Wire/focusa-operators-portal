import { deploymentFor } from "./contract.mjs";
function descriptor(value) {
  const checked = deploymentFor(value, value?.appId);
  if (!checked) throw Error("invalid_public_deployment");
  return checked;
}
export function deploymentResponse(value) {
  return new Response(JSON.stringify(descriptor(value)), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
/** Version-only stream. A service deployment closes the old process stream;
 * reconnect emits its actual new build. This lease is transport cleanup only:
 * it does not poll providers, business state, files or a version scheduler. */
export function deploymentEventsResponse(
  value,
  { signal, leaseMs = 45000 } = {},
) {
  const current = descriptor(value);
  if (!Number.isInteger(leaseMs) || leaseMs < 1000 || leaseMs > 60000)
    throw Error("invalid_stream_lease");
  let close = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let closed = false,
        timer;
      const finish = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        try {
          controller.close();
        } catch {}
      };
      close = finish;
      if (signal?.aborted) {
        finish();
        return;
      }
      controller.enqueue(
        new TextEncoder().encode(
          "retry: 3000\nevent: deployment-version\ndata: " +
            JSON.stringify(current) +
            "\n\n",
        ),
      );
      signal?.addEventListener("abort", finish, { once: true });
      timer = setTimeout(finish, leaseMs);
      timer.unref?.();
    },
    cancel() {
      close();
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
      "x-content-type-options": "nosniff",
    },
  });
}
