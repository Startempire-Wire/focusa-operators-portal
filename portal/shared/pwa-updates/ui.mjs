const copy = {
  en: {
    activating: "Opening the new version…",
    title: "App updates",
    intro:
      "Update automatically when a new version is ready and your open windows have finished their work.",
    mode: "Update mode",
    automatic: "Automatic",
    manual: "Manual while open",
    interval: "At an interval",
    minutes: "Fallback interval (minutes)",
    save: "Saved on this device",
    temporary:
      "Applied for this window only; this browser could not save the preference.",
    check: "Check for updates",
    apply: "Update now",
    manualNote:
      "Manual mode keeps an open window unchanged until you choose. Reopening the app can load the latest version.",
    current: "This interface is up to date.",
    ready: "A new version is ready.",
    blocked: "Save or finish work in every app window before updating.",
    checking: "Checking for a new version…",
    downloading: "A new version is downloading.",
    unavailable:
      "The update check could not finish. Your current work is unchanged.",
    offline: "Reconnect to check for updates.",
    unsupported:
      "This browser can use the online app but does not support its updater.",
    reloading: "Opening the new version…",
    starting: "Preparing update checks…",
    intervalNote:
      "Checks also run when the app opens. Browser sleep or offline mode may delay the fallback.",
    settings: "Change update settings",
  },
  es: {
    activating: "Abriendo la versión nueva…",
    title: "Actualizaciones de la app",
    intro:
      "Actualice automáticamente cuando haya una versión nueva y las ventanas abiertas hayan terminado su trabajo.",
    mode: "Modo de actualización",
    automatic: "Automático",
    manual: "Manual mientras está abierta",
    interval: "En un intervalo",
    minutes: "Intervalo de respaldo (minutos)",
    save: "Guardado en este dispositivo",
    temporary:
      "Aplicado solo en esta ventana; el navegador no pudo guardar la preferencia.",
    check: "Buscar actualizaciones",
    apply: "Actualizar ahora",
    manualNote:
      "El modo manual mantiene la ventana sin cambios hasta que usted elija. Al volver a abrir la app puede cargarse la versión más reciente.",
    current: "Esta interfaz está actualizada.",
    ready: "Hay una versión nueva lista.",
    blocked:
      "Guarde o termine el trabajo en todas las ventanas antes de actualizar.",
    checking: "Buscando una versión nueva…",
    downloading: "Se está descargando una versión nueva.",
    unavailable: "No se pudo completar la comprobación. Su trabajo no cambió.",
    offline: "Vuelva a conectarse para buscar actualizaciones.",
    unsupported:
      "Este navegador puede usar la app en línea, pero no admite su actualizador.",
    reloading: "Abriendo la versión nueva…",
    starting: "Preparando las comprobaciones…",
    intervalNote:
      "También se comprueba al abrir la app. El reposo o la falta de conexión pueden retrasar el respaldo.",
    settings: "Cambiar las actualizaciones",
  },
};
const style =
  ":host([hidden]){display:none!important}:host{display:block;box-sizing:border-box;font:inherit;color:inherit;max-width:100%}section{background:var(--surface,var(--panel,#fff));color:inherit;border:1px solid var(--border,#cbd9d5);border-radius:14px;padding:20px;margin:16px 0;box-sizing:border-box}h2{font:inherit;font-weight:700;margin:0 0 8px}p{line-height:1.5;margin:8px 0;overflow-wrap:break-word}.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:16px}label{display:grid;gap:7px;font-weight:600}select,input,button{box-sizing:border-box;min-height:44px;max-width:100%;font:inherit;color:inherit;border:1px solid var(--border,#9aacaa);border-radius:8px;background:var(--surface,var(--panel,#fff));padding:9px 12px}select,input{width:100%}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}button{cursor:pointer}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid var(--focus,#258176);outline-offset:3px}button:disabled{opacity:.6;cursor:default}[hidden]{display:none!important}.status{font-weight:600}.hint{font-size:var(--text-sm,1em)}";
export function mountUpdateUi(
  controller,
  {
    window: win = globalThis.window,
    document: doc = globalThis.document,
    settingsPaths = ["/settings", "/account"],
  } = {},
) {
  let disposed = false,
    settings = null,
    notice = null,
    last = controller.getState();
  const lang = () => (doc.documentElement.lang?.startsWith("es") ? "es" : "en");
  function host(kind) {
    const element = doc.createElement("section");
    element.setAttribute("data-pwa-update-controls", "");
    element.dataset.pwaWidget = kind;
    const shadow = element.attachShadow({ mode: "open" });
    shadow.innerHTML = "<style>" + style + "</style><section></section>";
    return element;
  }
  function renderSettings() {
    if (!settings) return;
    const t = copy[lang()],
      root = settings.shadowRoot.querySelector("section"),
      policy = controller.getPolicy();
    root.innerHTML =
      "<h2>" +
      t.title +
      "</h2><p>" +
      t.intro +
      '</p><div class="fields"><label>' +
      t.mode +
      '<select aria-label="' +
      t.mode +
      '"><option value="automatic">' +
      t.automatic +
      '</option><option value="manual">' +
      t.manual +
      '</option><option value="interval">' +
      t.interval +
      "</option></select></label><label>" +
      t.minutes +
      '<input type="number" min="15" max="10080" step="1" aria-label="' +
      t.minutes +
      '"></label></div><p class="hint">' +
      t.manualNote +
      '</p><p class="hint">' +
      t.intervalNote +
      '</p><p class="status" role="status"></p><div class="actions"><button type="button" data-check>' +
      t.check +
      '</button><button type="button" data-apply>' +
      t.apply +
      '</button></div><p data-save role="status"></p>';
    const select = root.querySelector("select"),
      input = root.querySelector("input");
    select.value = policy.mode;
    input.value = String(policy.intervalMinutes);
    const save = () => {
      if (!input.reportValidity()) return;
      try {
        const result = controller.setPolicy({
          schema: "pwa-update-policy.v1",
          mode: select.value,
          intervalMinutes: Number(input.value),
        });
        root.querySelector("[data-save]").textContent = result.persisted
          ? t.save
          : t.temporary;
      } catch {
        root.querySelector("[data-save]").textContent = t.unavailable;
      }
    };
    select.addEventListener("change", save);
    input.addEventListener("change", save);
    root.querySelector("[data-check]").onclick = () => void controller.check();
    root.querySelector("[data-apply]").onclick = () => void controller.apply();
    renderState();
  }
  function renderState() {
    const t = copy[lang()];
    if (settings) {
      const root = settings.shadowRoot.querySelector("section");
      root.querySelector(".status").textContent = t[last.phase] || t.ready;
      root.querySelector("[data-apply]").disabled =
        !last.availableVersion ||
        !["ready", "blocked", "activating"].includes(last.phase) ||
        last.phase === "activating";
    }
    if (notice) {
      const show =
        last.availableVersion &&
        ["ready", "blocked", "downloading", "unavailable"].includes(last.phase);
      notice.hidden = !show;
      const root = notice.shadowRoot.querySelector("section");
      root.innerHTML =
        '<p class="status" role="status">' +
        (t[last.phase] || t.ready) +
        '</p><div class="actions"><button type="button">' +
        t.apply +
        "</button></div>";
      root.querySelector("button").onclick = () => void controller.apply();
      root.querySelector("button").disabled = last.phase === "downloading";
    }
  }
  function mount() {
    if (disposed) return;
    const main = doc.querySelector("main");
    if (!main) return;
    if (!notice?.isConnected) {
      notice = host("notice");
      main.prepend(notice);
    }
    const wanted = settingsPaths.some(
      (p) => win.location.pathname === p || win.location.pathname === p + "/",
    );
    if (wanted && !settings?.isConnected) {
      settings = host("settings");
      main.append(settings);
      renderSettings();
    } else if (!wanted && settings) {
      settings.remove();
      settings = null;
    }
    renderState();
  }
  const observer = new (win.MutationObserver || MutationObserver)((records) => {
    if (
      !disposed &&
      records.some(
        (record) => !record.target.closest?.("[data-pwa-update-controls]"),
      )
    )
      mount();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  const language = new (win.MutationObserver || MutationObserver)(() => {
    renderSettings();
    renderState();
  });
  language.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  const stop = controller.subscribe((value) => {
    last = value;
    renderState();
  });
  win.addEventListener("popstate", mount);
  mount();
  return () => {
    disposed = true;
    observer.disconnect();
    language.disconnect();
    stop();
    win.removeEventListener("popstate", mount);
    settings?.remove();
    notice?.remove();
  };
}
