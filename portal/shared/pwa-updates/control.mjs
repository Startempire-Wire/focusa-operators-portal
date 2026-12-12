import { validatePolicy } from "./contract.mjs";
export const UPDATE_OPERATIONS = Object.freeze([
  "updates.policy.get",
  "updates.policy.set",
  "updates.status",
  "updates.check",
  "updates.activate",
]);
/** This facade controls this bound browser/device only, never server authority. */
export function createUpdateControl(controller) {
  const binding = Object.freeze({
    ...controller.binding(),
    context: "browser-device",
  });
  const same = (value) =>
    value &&
    Object.keys(binding).every((k) => value[k] === binding[k]) &&
    Object.keys(value).length === Object.keys(binding).length;
  return Object.freeze({
    catalog() {
      return {
        schema: "pwa-update-control.v1",
        binding,
        operations: UPDATE_OPERATIONS.map((name) => ({
          name,
          scope: "current-browser-device",
          readOnly: name === "updates.policy.get" || name === "updates.status",
        })),
      };
    },
    async execute(request) {
      if (
        !request ||
        !same(request.binding) ||
        !UPDATE_OPERATIONS.includes(request.operation) ||
        Object.keys(request).some(
          (k) => !["binding", "operation", "policy"].includes(k),
        )
      )
        throw Error("foreign_or_invalid_update_control");
      if (request.operation !== "updates.policy.set" && "policy" in request)
        throw Error("unexpected_policy");
      if (request.operation === "updates.policy.get")
        return { binding, policy: controller.getPolicy() };
      if (request.operation === "updates.status")
        return { binding, state: controller.getState() };
      if (request.operation === "updates.policy.set")
        return {
          binding,
          ...controller.setPolicy(validatePolicy(request.policy)),
        };
      if ("policy" in request) throw Error("unexpected_policy");
      if (request.operation === "updates.check")
        return { binding, result: await controller.check() };
      return { binding, result: await controller.apply() };
    },
  });
}
export function installUpdateControl(
  controller,
  {
    window: win = globalThis.window,
    navigator: nav = globalThis.navigator,
  } = {},
) {
  const control = createUpdateControl(controller);
  const previous = win.pwaUpdateControl;
  win.pwaUpdateControl = control;
  const installed = [];
  const context = nav?.modelContext;
  if (typeof context?.registerTool === "function") {
    for (const operation of UPDATE_OPERATIONS) {
      const name = operation.replaceAll(".", "_");
      try {
        context.registerTool({
          name,
          description:
            "App update " +
            operation +
            " in this browser/device only. Does not change business records or another device.",
          inputSchema: {
            type: "object",
            properties: {
              binding: { type: "object" },
              policy: { type: "object" },
            },
            required: ["binding"],
            additionalProperties: false,
          },
          execute: async (input) => ({
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  await control.execute({ ...input, operation }),
                ),
              },
            ],
          }),
        });
        installed.push(name);
      } catch {
        /* Unsupported native registration stays unavailable. */
      }
    }
  }
  return {
    control,
    webMcpRegistered: installed.length === UPDATE_OPERATIONS.length,
    dispose() {
      for (const name of installed) context?.unregisterTool?.(name);
      if (win.pwaUpdateControl === control) {
        if (previous) win.pwaUpdateControl = previous;
        else delete win.pwaUpdateControl;
      }
    },
  };
}
