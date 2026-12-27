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
    remove() { this.removed = true; },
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
    const copy = element();
    copy.firstElementChild = { hidden: false };
    copy.lastElementChild = { hidden: true };
    copy.parentElement = { nextElementSibling: { hidden: true } };
    let copiedLink;
    const storage = new Map([["callifornia-accepted", "2026-09-30"]]);
    const documentEvents = {};
    const page = {
      "download-btn": button,
      "download-label": element(),
    };
    let metadataRequested = false;
    const timers = [];
    const context = {
      window: { clearTimeout() {}, setTimeout(fn) { timers.push(fn); }, location: {} },
      navigator: {
        clipboard: { async writeText(link) {
          if (offline) throw new Error("Clipboard unavailable");
          copiedLink = link;
        } },
        userAgent: platform === "Macintosh iPad" ? "Macintosh" : platform,
        platform: platform === "MacIntel" ? platform : "",
        userAgentData: platform === "macOS" ? { platform } : undefined,
        maxTouchPoints: platform.includes("iPad") ? 5 : 0,
      },
      document: {
        documentElement: { classList: { add(name) { page.device = name; } } },
        getElementById(id) { return page[id] ?? null; },
        querySelector() { return null; },
        querySelectorAll(selector) {
          if (selector === ".copy-desktop-link") return [copy];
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
    if (/Android|iPad|iPhone/.test(platform)) {
      assert.equal(page.device, "mobile-device");
      assert.ok(button.removed && second.removed);
      assert.equal(metadataRequested, false);
      assert.equal(timers.length, 0);
      await copy.events.click();
      assert.equal(copiedLink, offline ? undefined : "https://callifornia.online/download.html");
      assert.equal(copy.parentElement.nextElementSibling.hidden, !offline);
      assert.equal(copy.lastElementChild.hidden, offline);
      if (!offline) {
        timers[0]();
        assert.equal(copy.firstElementChild.hidden, false);
      }
      continue;
    }
    assert.equal(page.device, "desktop-device");
    assert.ok(metadataRequested, "initialization must reach the metadata request");
    assert.ok(!storage.has("callifornia-accepted"));
    const mac = ["Macintosh", "Mac OS X", "MacIntel", "macOS"].includes(platform);
    if (mac) assert.equal(page["download-label"].textContent, "Download for macOS Preview");
    assert.equal(button.getAttribute("href"), mac ? macUrl : !platform.startsWith("Linux") ? windowsUrl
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
const steps = Array.from(html.matchAll(/<li data-screen="(\w+)">/g), match => match[1]);
assert.deepEqual(steps, ["install", "launch", "warning", "settings", "confirm", "keys"]);
assert.doesNotMatch(html, /mac-guide\.js/);
console.log("macOS guide: six steps ending with keychain access");
