import { startPwaUpdates } from "./bootstrap.mjs";
import { bridgeExistingEventSource } from "./legacy-stream-bridge.mjs";
// Data attributes are supplied by each immutable installation, not this code.
const script = document.currentScript,
  config = {
    appId: script?.dataset.appId,
    buildVersion: script?.dataset.buildVersion,
    settingsPaths: (script?.dataset.settingsPaths || "/settings").split(","),
  };
const bridge = script?.dataset.eventsBridge;
if (bridge) bridgeExistingEventSource({ path: bridge });
const start = () => startPwaUpdates(config);
if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", start, { once: true });
else start();
