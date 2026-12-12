import { guardBrowserActivity } from "./activity.mjs";
import { createUpdateController } from "./browser.mjs";
import { mountUpdateUi } from "./ui.mjs";
import { installUpdateControl } from "./control.mjs";
export function startPwaUpdates(config) {
  const win = config.window || globalThis.window;
  if (!win) return null;
  const prior = win.__boundPwaUpdates;
  if (prior) {
    if (
      prior.appId === config.appId &&
      prior.contextId === new URL(config.scope || "/", win.location.href).href
    )
      return prior;
    throw Error("another_update_owner_is_bound");
  }
  const controller = createUpdateController({ ...config, autoStart: false });
  const stopActivity = guardBrowserActivity(controller, config);
  const stopUi = mountUpdateUi(controller, config);
  const controls = installUpdateControl(controller, config);
  const result = {
    appId: config.appId,
    contextId: controller.binding().contextId,
    controller,
    control: controls.control,
    webMcpRegistered: controls.webMcpRegistered,
    dispose() {
      stopActivity();
      controller.dispose();
      stopUi();
      controls.dispose();
      if (win.__boundPwaUpdates === result) delete win.__boundPwaUpdates;
    },
  };
  win.__boundPwaUpdates = result;
  void controller.start();
  return result;
}
