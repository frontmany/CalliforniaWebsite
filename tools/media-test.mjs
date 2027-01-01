import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/main.js", import.meta.url), "utf8");
const image = { dataset: { tourImage: "appearance" } };
const pip = { classList: { toggle(name, value) { pip.paused = value; } } };
function section(images) {
  return {
    classList: { add(name) { assert.equal(name, "revealed"); } },
    querySelectorAll(selector) { return selector === "img" ? images : []; },
  };
}
let finishDecode;
const pending = new Promise(resolve => { finishDecode = resolve; });
const illustrated = section([
  { decode: () => pending },
  { decode: () => Promise.reject(new Error("image unavailable")) },
]);
const textOnly = section([]);
const video = Object.assign(new EventTarget(), {
  paused: true, duration: 28, currentTime: 0,
  getAttribute(name) { return this[name] ?? null; },
  removeAttribute(name) { delete this[name]; },
  load() { this.paused = true; this.currentTime = 0; },
  async play() { this.paused = false; },
  pause() { this.paused = true; },
});
const document = Object.assign(new EventTarget(), {
  hidden: false,
  getElementById() { return null; },
  querySelector(selector) { return selector === "video.preview" ? video : null; },
  querySelectorAll(selector) {
    if (selector === "[data-reveal]") return [illustrated, textOnly];
    if (selector === "[data-tour-image]") return [image];
    if (selector.includes(".tour-demo")) return [pip];
    return [];
  },
});
const observers = new Map();
class IntersectionObserver {
  constructor(callback) { this.callback = callback; }
  observe(target) {
    observers.set(target, isIntersecting => this.callback([{ target, isIntersecting }]));
  }
  unobserve(target) { observers.delete(target); }
}
const motion = Object.assign(new EventTarget(), { matches: false });
let changeLanguage;
const window = {
  IntersectionObserver,
  matchMedia: () => motion,
  CalliforniaI18n: { language: () => "ru", onChange(fn) { changeLanguage = fn; } },
};
vm.runInNewContext(source, { window, document, IntersectionObserver });

await new Promise(resolve => setImmediate(resolve));
assert.ok(observers.has(textOnly), "other blocks do not wait for images");
assert.ok(!observers.has(illustrated), "wait for every image in this block to settle");
finishDecode();
await new Promise(resolve => setImmediate(resolve));
assert.ok(observers.has(illustrated), "a failed image does not hide the block");
observers.get(illustrated)(true);
assert.ok(!observers.has(illustrated), "reveal each block only once");

async function checkLocale(lang) {
  for (const url of [image.src, video.poster, video.src]) {
    assert.ok(url.includes("-" + lang + "."));
    await access(new URL("../" + url, import.meta.url));
  }
}

assert.equal(video.src, undefined, "wait for viewport visibility before fetching video");
observers.get(video)(true);
await checkLocale("ru");
assert.equal(video.paused, false);
video.currentTime = 5;
observers.get(video)(false);
observers.get(pip)(true);
assert.ok(video.paused && !pip.paused);

document.hidden = true;
document.dispatchEvent(new Event("visibilitychange"));
assert.ok(video.paused && pip.paused);
document.hidden = false;
document.dispatchEvent(new Event("visibilitychange"));
assert.ok(video.paused && !pip.paused);
observers.get(pip)(false);
observers.get(video)(true);
assert.ok(!video.paused && pip.paused);
assert.equal(video.currentTime, 5);
video.currentTime = 0;
video.dispatchEvent(new Event("timeupdate"));
assert.equal(video.currentTime, 5, "recover from a WebKit resume reset");
video.currentTime = 0;
video.dispatchEvent(new Event("timeupdate"));
assert.equal(video.currentTime, 0, "a normal loop still starts at zero");

motion.matches = true;
motion.dispatchEvent(new Event("change"));
changeLanguage("en");
assert.ok(video.paused && !video.src && video.poster.includes("demo-en."));
motion.matches = false;
motion.dispatchEvent(new Event("change"));
await checkLocale("en");
assert.equal(video.paused, false);
console.log("media: visibility, resume, loop, reduced motion and both locales passed");
