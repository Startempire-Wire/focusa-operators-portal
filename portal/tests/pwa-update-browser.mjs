import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { writeFile } from "node:fs/promises";
const { chromium } = await import(
  pathToFileURL(process.env.PWA_PLAYWRIGHT_MODULE).href
);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
});
const rows = [],
  page = await context.newPage();
let navigations = 0;
page.on("framenavigated", (frame) => {
  if (frame === page.mainFrame()) navigations++;
});
const base = "http://127.0.0.1:18884";
const check = (name, value) => {
  assert(value, name);
  rows.push({ name, passed: true });
};
const state = () =>
  page.evaluate(() => window.__boundPwaUpdates.controller.getState());
const waitVersion = (version) =>
  page.waitForFunction(
    (v) => window.__boundPwaUpdates?.controller.getState().version === v,
    version,
    { timeout: 20000 },
  );
const deploy = (version) =>
  context.request.post(base + "/fixture/deploy?version=" + version);
const setting = () => page.locator("[data-pwa-widget=settings]");
try {
  await deploy("v1");
  await page.goto(base + "/settings");
  await page.waitForFunction(
    () => window.__boundPwaUpdates?.controller.getState().phase === "current",
  );
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  check(
    "actual service worker controls fixture",
    await page.evaluate(() => !!navigator.serviceWorker.controller),
  );
  check(
    "current version has no redundant notice",
    !(await page.locator("[data-pwa-widget=notice]").isVisible()),
  );
  check("default mode automatic", (await state()).policy.mode === "automatic");
  check(
    "default interval 3hours",
    (await state()).policy.intervalMinutes === 180,
  );
  check("unchanged initial build current", (await state()).phase === "current");
  check(
    "English settings heading",
    await setting().getByRole("heading", { name: "App updates" }).isVisible(),
  );
  check(
    "English field label",
    await setting().getByLabel("Update mode").isVisible(),
  );
  check(
    "three update modes",
    (await setting().locator("select option").count()) === 3,
  );
  check(
    "interval validation15min",
    (await setting()
      .getByLabel("Fallback interval (minutes)")
      .getAttribute("min")) === "15",
  );
  check(
    "interval validation7days",
    (await setting()
      .getByLabel("Fallback interval (minutes)")
      .getAttribute("max")) === "10080",
  );
  check(
    "touch controls44px",
    await setting()
      .getByRole("button", { name: "Check for updates" })
      .evaluate((el) => el.getBoundingClientRect().height >= 44),
  );
  check(
    "desktop no horizontal overflow",
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const catalog = await page.evaluate(() => pwaUpdateControl.catalog());
  check("five typed local operations", catalog.operations.length === 5);
  check("device scope explicit", catalog.binding.context === "browser-device");
  check(
    "wrong installation rejected",
    await page.evaluate(async () => {
      const c = pwaUpdateControl.catalog();
      try {
        await pwaUpdateControl.execute({
          binding: { ...c.binding, contextId: "https://other.test/" },
          operation: "updates.status",
        });
        return false;
      } catch {
        return true;
      }
    }),
  );
  check(
    "unknown operation rejected",
    await page.evaluate(async () => {
      const c = pwaUpdateControl.catalog();
      try {
        await pwaUpdateControl.execute({
          binding: c.binding,
          operation: "business.delete",
        });
        return false;
      } catch {
        return true;
      }
    }),
  );
  check(
    "native WebMCP truthfully feature-detected",
    await page.evaluate(
      () =>
        window.__boundPwaUpdates.webMcpRegistered === !!navigator.modelContext,
    ),
  );
  await page.evaluate(() => {
    localStorage.setItem("protected-draft", "KEEP");
    return caches
      .open("protected-user-data")
      .then((c) => c.put("/private-fixture", new Response("KEEP")));
  });
  await setting().getByLabel("Update mode").selectOption("manual");
  check(
    "manual selector changes owner",
    (await state()).policy.mode === "manual",
  );
  check(
    "device save confirmed",
    await setting()
      .getByText("Saved on this device", { exact: true })
      .isVisible(),
  );
  await page.reload();
  await page.waitForFunction(
    () => window.__boundPwaUpdates?.controller.getState().phase === "current",
  );
  check(
    "manual persists on reopening",
    (await state()).policy.mode === "manual",
  );
  await deploy("v2");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "ready",
  );
  const manualNav = navigations;
  await page.waitForTimeout(800);
  check("manual actual event does not reload", navigations === manualNav);
  check(
    "manual ready notification visible",
    await page.locator("[data-pwa-widget=notice]").isVisible(),
  );
  check(
    "waiting worker version matches deployment",
    (await state()).availableVersion === "v2",
  );
  await setting().getByRole("button", { name: "Update now" }).click();
  await waitVersion("v2");
  check(
    "manual activation safely opens version2",
    (await state()).version === "v2",
  );
  check(
    "draft storage preserved",
    await page.evaluate(
      () => localStorage.getItem("protected-draft") === "KEEP",
    ),
  );
  check(
    "foreign cache preserved",
    await page.evaluate(
      async () =>
        (await (
          await (
            await caches.open("protected-user-data")
          ).match("/private-fixture")
        ).text()) === "KEEP",
    ),
  );
  await page.evaluate(() => (document.documentElement.lang = "es"));
  check(
    "Spanish heading updates",
    await setting()
      .getByRole("heading", { name: "Actualizaciones de la app" })
      .isVisible(),
  );
  check(
    "Spanish mode label",
    await setting().getByLabel("Modo de actualización").isVisible(),
  );
  check(
    "Spanish check label",
    await setting()
      .getByRole("button", { name: "Buscar actualizaciones" })
      .isVisible(),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  check(
    "phone no horizontal overflow",
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  check(
    "phone touch control44px",
    await setting()
      .getByRole("button", { name: "Buscar actualizaciones" })
      .evaluate((el) => el.getBoundingClientRect().height >= 44),
  );
  await page.screenshot({
    path: process.env.PWA_BROWSER_EVIDENCE + "/fixture-phone-es.png",
    fullPage: true,
  });
  await setting().getByLabel("Modo de actualización").selectOption("automatic");
  await page.locator("#draft").fill("unsaved sensitive text");
  await deploy("v3");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "blocked",
  );
  check(
    "actual event held for unsaved draft",
    (await state()).version === "v2",
  );
  check(
    "draft exact text preserved",
    (await page.locator("#draft").inputValue()) === "unsaved sensitive text",
  );
  const blockedNav = navigations;
  await setting().getByRole("button", { name: "Actualizar ahora" }).click();
  await page.waitForTimeout(300);
  check("explicit activation cannot discard draft", navigations === blockedNav);
  await page.locator("button[type=reset]").click();
  await waitVersion("v3");
  check(
    "safe reset permits automatic activation",
    (await state()).version === "v3",
  );
  const old = await context.newPage();
  await old.goto(base + "/legacy");
  await deploy("v4");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "blocked",
  );
  check(
    "unknown legacy window prevents takeover",
    (await state()).version === "v3",
  );
  check(
    "legacy window work unchanged",
    (await old.getByLabel("Draft").inputValue()) === "keep",
  );
  await old.close();
  await page.evaluate(() => window.__boundPwaUpdates.controller.apply());
  await waitVersion("v4");
  check(
    "closing legacy window permits safe apply",
    (await state()).version === "v4",
  );
  const sameNav = navigations;
  await deploy("v4");
  await page.evaluate(() => window.__boundPwaUpdates.controller.check());
  await page.waitForTimeout(300);
  check("unchanged event never reloads", navigations === sameNav);
  check("unchanged check is current", (await state()).phase === "current");
  check(
    "obsolete owned caches retired",
    await page.evaluate(async () =>
      (await caches.keys())
        .filter((k) => k.startsWith("pwa-public-offline:test-app:"))
        .every((k) => k.endsWith(":v4")),
    ),
  );
  await page.evaluate(() =>
    window.__boundPwaUpdates.controller.setBusy("upload", true),
  );
  await deploy("v5");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "blocked",
  );
  check("active upload guard blocks update", (await state()).version === "v4");
  await page.evaluate(() =>
    window.__boundPwaUpdates.controller.setBusy("upload", false),
  );
  await waitVersion("v5");
  check(
    "completed upload permits safe activation",
    (await state()).version === "v5",
  );
  await page.evaluate(() => {
    const n = document.querySelector("#busy");
    n.setAttribute("aria-busy", "true");
  });
  await deploy("v6");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "blocked",
  );
  check("ARIA busy form protects work", (await state()).version === "v5");
  await page.evaluate(() =>
    document.querySelector("#busy").removeAttribute("aria-busy"),
  );
  await page.evaluate(() => window.__boundPwaUpdates.controller.apply());
  await waitVersion("v6");
  check(
    "finished busy form permits explicit activation",
    (await state()).version === "v6",
  );
  await setting().getByLabel("Update mode").selectOption("interval");
  await setting().getByLabel("Fallback interval (minutes)").fill("30");
  await setting()
    .getByLabel("Fallback interval (minutes)")
    .dispatchEvent("change");
  check(
    "chosen interval persisted",
    (await state()).policy.intervalMinutes === 30,
  );
  await deploy("v7");
  await page.waitForFunction(
    () => window.__boundPwaUpdates.controller.getState().phase === "ready",
  );
  const intervalNav = navigations;
  await page.waitForTimeout(500);
  check(
    "interval mode event prepares without forced reload",
    navigations === intervalNav,
  );
  await page.screenshot({
    path: process.env.PWA_BROWSER_EVIDENCE + "/fixture-desktop-en.png",
    fullPage: true,
  });
  check(
    "private cache still intact after6versions",
    await page.evaluate(
      async () =>
        (await (
          await (
            await caches.open("protected-user-data")
          ).match("/private-fixture")
        ).text()) === "KEEP",
    ),
  );
  check(
    "private persistent draft still intact after6versions",
    await page.evaluate(
      () => localStorage.getItem("protected-draft") === "KEEP",
    ),
  );
  check(
    "network-only navigation not stored inUIcache",
    await page.evaluate(async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("pwa-public-offline:")) {
          const c = await caches.open(key);
          if (await c.match("/settings")) return false;
        }
      }
      return true;
    }),
  );
  await page.evaluate(() => {
    const c = window.__boundPwaUpdates;
    const p = Object.getOwnPropertyDescriptor(navigator, "onLine");
    window.fixturePriorOnline = p;
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      get: () => false,
    });
    return c.controller.check();
  });
  check(
    "offline check preserves interface",
    (await state()).phase === "offline",
  );
  check(
    "offline never removes protected storage",
    await page.evaluate(
      () => localStorage.getItem("protected-draft") === "KEEP",
    ),
  );
  const other = await context.newPage();
  await other.goto("http://localhost:18884/settings");
  await other.waitForFunction(
    () => window.__boundPwaUpdates?.controller.getState().phase === "current",
  );
  check(
    "second real installation keeps automatic default",
    await other.evaluate(
      () =>
        window.__boundPwaUpdates.controller.getPolicy().mode === "automatic",
    ),
  );
  check(
    "second real installation cannot inherit first interval",
    await other.evaluate(
      () =>
        window.__boundPwaUpdates.controller.getPolicy().intervalMinutes === 180,
    ),
  );
  check(
    "two real installation context bindings differ",
    await other.evaluate(
      () =>
        window.pwaUpdateControl.catalog().binding.contextId ===
        "http://localhost:18884/",
    ),
  );
  await other.close();
  await writeFile(
    process.env.PWA_BROWSER_EVIDENCE + "/fixture-browser.json",
    JSON.stringify(
      {
        route: "cloud-playwright-local-fixture",
        checks: rows.length,
        passed: rows.length,
        rows,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ checks: rows.length, passed: rows.length }));
} catch (error) {
  const other = await context.newPage();
  await other.goto("http://localhost:18884/settings");
  await other.waitForFunction(
    () => window.__boundPwaUpdates?.controller.getState().phase === "current",
  );
  check(
    "second real installation keeps automatic default",
    await other.evaluate(
      () =>
        window.__boundPwaUpdates.controller.getPolicy().mode === "automatic",
    ),
  );
  check(
    "second real installation cannot inherit first interval",
    await other.evaluate(
      () =>
        window.__boundPwaUpdates.controller.getPolicy().intervalMinutes === 180,
    ),
  );
  check(
    "two real installation context bindings differ",
    await other.evaluate(
      () =>
        window.pwaUpdateControl.catalog().binding.contextId ===
        "http://localhost:18884/",
    ),
  );
  await other.close();
  await writeFile(
    process.env.PWA_BROWSER_EVIDENCE + "/fixture-browser.json",
    JSON.stringify(
      { checks: rows.length, passed: rows.length, rows, error: String(error) },
      null,
      2,
    ),
  );
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
