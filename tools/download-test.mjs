import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/main.js", import.meta.url), "utf8");
const macUrl = "https://callifornia-download.storage.yandexcloud.net/mac/preview/Callifornia-Preview.dmg";
const windowsUrl = "https://callifornia-download.storage.yandexcloud.net/stable/CalliforniaSetup.exe";
const releasesUrl = "https://github.com/frontmany/CalliforniaDesktop/releases/latest";

function element(attributes = {}) {
  return {
    attributes: { ...attributes },
    events: {},
    classList: { toggle() {} },
    getAttribute(name) { return this.attributes[name] ?? null; },
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector() { return null; },
    addEventListener(name, handler) { this.events[name] = handler; },
  };
}

for (const platform of ["Windows", "Linux", "Linux Fedora", "Linux Android", "Macintosh", "Macintosh iPad", "Mac OS X", "MacIntel", "macOS", "iPhone like Mac OS X"]) {
  for (const offline of [true, false]) {
    const button = element({ href: windowsUrl });
    const second = element({ href: windowsUrl });
    const storage = new Map([["callifornia-accepted", "2026-09-30"]]);
    const documentEvents = {};
    const page = {
      "download-btn": button,
      "download-label": element(),
    };
    let metadataRequested = false;
    const timers = [];
    const context = {
      window: { setTimeout(fn) { timers.push(fn); }, location: {} },
      navigator: {
        userAgent: platform === "Macintosh iPad" ? "Macintosh" : platform,
        platform: platform === "MacIntel" ? platform : "",
        userAgentData: platform === "macOS" ? { platform } : undefined,
        maxTouchPoints: platform.includes("iPad") ? 5 : 0,
      },
      document: {
        getElementById(id) { return page[id] ?? null; },
        querySelector() { return null; },
        querySelectorAll(selector) {
          if (selector === "#download-btn, [data-download]") return [button, second];
          if (selector === "#download-label, [data-download-label]") return [page["download-label"], element()];
          return [];
        },
        addEventListener(name, fn) { documentEvents[name] = fn; },
      },
      localStorage: {
        getItem(key) { return storage.get(key) ?? null; },
        setItem(key, value) { storage.set(key, value); },
        removeItem(key) { storage.delete(key); },
      },
      fetch() {
        metadataRequested = true;
        return offline ? Promise.reject(new Error("offline")) : Promise.resolve({
          ok: true,
          json: async () => ({ version: "1.0.0", size: 1234, platforms: {
            "linux-x64": { version: "1.0.0", deb: "https://example.com/app.deb", rpm: "https://example.com/app.rpm" },
          } }),
        });
      },
    };
    vm.runInNewContext(source, context);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(metadataRequested, "initialization must reach the metadata request");
    assert.ok(!storage.has("callifornia-accepted"));
    const mac = ["Macintosh", "Mac OS X", "MacIntel", "macOS"].includes(platform);
    if (mac) assert.equal(page["download-label"].textContent, "Download for macOS Preview");
    assert.equal(button.getAttribute("href"), mac ? macUrl : !platform.startsWith("Linux") || platform.includes("Android") ? windowsUrl
      : offline ? releasesUrl : platform.includes("Fedora") ? "https://example.com/app.rpm" : "https://example.com/app.deb");
    assert.equal(second.getAttribute("href"), button.getAttribute("href"));
    documentEvents.click({ target: { closest: () => second },
      preventDefault() { assert.fail("downloads must not require browser consent"); } });
    if (button.getAttribute("href") === releasesUrl) {
      assert.equal(timers.length, 0);
      continue;
    }
    assert.equal(timers.length, 1);
    timers[0]();
    assert.equal(context.window.location.href, mac ? "thanks.html?mac" : "thanks.html");
    const thanks = { hidden: false };
    const guide = { hidden: true };
    page["thanks-pack"] = { closest: () => thanks, querySelectorAll: () => [] };
    page["mac-guide"] = guide;
    context.URLSearchParams = URLSearchParams;
    context.window.location.search = new URL(context.window.location.href, "https://example.com").search;
    vm.runInNewContext(source, context);
    assert.equal(guide.hidden, !mac);
    assert.equal(thanks.hidden, mac);
  }
}
console.log("download: 20 platform/network scenarios passed");

const html = await readFile(new URL("../thanks.html", import.meta.url), "utf8");
const guideScript = await readFile(new URL("../assets/mac-guide.js", import.meta.url), "utf8");
for (const reduced of [false, true]) {
  const steps = Array.from(html.matchAll(/<li data-screen="(\w+)"( hidden)?>/g),
    ([, name, hidden]) => ({ name, hidden: !!hidden, animate() {}, children: [] }));
  assert.equal(steps.length, 7);
  const timers = new Map();
  const document = {
    hidden: false,
    getElementById: () => ({ querySelectorAll: () => steps }),
    addEventListener(_, fn) { this.schedule = fn; },
  };
  vm.runInNewContext(guideScript, {
    document, window: {matchMedia: () => ({matches: reduced, addEventListener() {}})},
    setTimeout(fn) { timers.set(fn, fn); return fn; },
    clearTimeout(id) { timers.delete(id); },
  });
  const visible = () => steps.filter(step => !step.hidden);
  if (!reduced) {
    assert.equal(visible().length, 1);
    document.hidden = true;
    document.schedule();
    assert.equal(timers.size, 0);
    document.hidden = false;
    document.schedule();
    for (let i = 2; i <= steps.length; i++) {
      timers.values().next().value();
      assert.deepEqual(visible(), steps.slice(0, i));
    }
  }
  assert.equal(visible().length, 7);
  assert.equal(timers.size, 0);
}
console.log("macOS guide: sequential reveal, hidden tab and reduced motion passed");
