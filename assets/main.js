// Shared scroll effects and platform-aware downloads.
// The installer itself is hosted on Yandex Object Storage at a stable,
// versionless path (…/stable/CalliforniaSetup.exe) — the Download button's href
// points straight at it, so downloads work with no JS at all. Everything in
// this file is enhancement.

(function () {
  "use strict";

  // Retire the former browser-only acknowledgement record.
  try { localStorage.removeItem("callifornia-accepted"); } catch (_e) {}

  // `html.js` is set by the inline head script on every page, early enough
  // that the language control is never absent from a painted frame.

  // The few strings this file writes at runtime come from the dictionary in
  // i18n.js. Should that file be missing, t() returns nothing and every write
  // below is skipped, leaving the English the markup already carries.
  var i18n = window.CalliforniaI18n;
  function t(key, vars) {
    return i18n ? i18n.t(key, vars) : null;
  }

  // Looping media can leave and re-enter the viewport many times. Keep this
  // separate from the one-shot reveal so the animations resume in place.
  var activeMedia = new Map();
  var viewport = "IntersectionObserver" in window && new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var media = activeMedia.get(entry.target);
      media.visible = entry.isIntersecting;
      media.update(media.visible && !document.hidden);
    });
  });
  function watchMedia(element, update) {
    activeMedia.set(element, { visible: !viewport, update: update });
    if (viewport) viewport.observe(element);
    else update(!document.hidden);
  }
  document.addEventListener("visibilitychange", function () {
    activeMedia.forEach(function (media) { media.update(media.visible && !document.hidden); });
  });
  document.querySelectorAll(".tour-demo, .seal, .wave").forEach(function (element) {
    watchMedia(element, function (visible) {
      element.classList.toggle("motion-paused", !visible);
    });
  });

  (function preview() {
    var demo = document.querySelector("video.preview");
    if (!demo) return;
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var visible = false;
    var source;

    function syncPlayback() {
      var current = demo.getAttribute("src");
      if (!visible || reducedMotion.matches) {
        // Keep the playhead on ordinary scrolls, and restore the localized
        // poster instead of leaving a stale frame when preferences change.
        if (current && (reducedMotion.matches || current !== source)) {
          demo.removeAttribute("src");
          demo.load();
        } else if (!demo.paused) {
          demo.pause();
        }
        return;
      }
      if (current !== source) {
        demo.src = source;
      } else if (demo.paused && demo.currentTime > 0 && demo.currentTime < demo.duration - .3) {
        // WebKit can reset to zero on the first update after resuming.
        // Let genuine loops through and avoid a seek on normal resumes.
        var position = demo.currentTime;
        demo.addEventListener("timeupdate", function () {
          if (!demo.paused && demo.currentTime === 0 && current === source) demo.currentTime = position;
        }, { once: true });
      }
      demo.play().catch(function () {}); // Autoplay may be disabled.
    }

    function showDemo(lang) {
      var suffix = "-" + (lang === "ru" ? "ru" : "en");
      var imageSuffix = suffix + ".webp?v=graphite4";
      document.querySelectorAll("[data-tour-image]").forEach(function (image) {
        image.src = "assets/tour/" + image.dataset.tourImage + imageSuffix;
      });
      demo.poster = "assets/tour/demo" + imageSuffix;
      source = "assets/tour/demo" + suffix + ".mp4?v=graphite2";
      syncPlayback();
    }
    showDemo(i18n ? i18n.language() : "en");
    if (i18n) i18n.onChange(showDemo);
    watchMedia(demo, function (inView) {
      visible = inView;
      syncPlayback();
    });
    reducedMotion.addEventListener("change", syncPlayback);
  })();

  var MAC_HREF = "https://callifornia-download.storage.yandexcloud.net/mac/preview/Callifornia-Preview.dmg";
  var WIN_HREF = "https://callifornia-download.storage.yandexcloud.net/stable/CalliforniaSetup.exe";
  // Fallback while latest.json hasn't loaded (or failed): always has both
  // packages attached, unlike the bucket paths which have no versionless alias.
  var GITHUB_RELEASES_URL = "https://github.com/frontmany/CalliforniaDesktop/releases/latest";
  // NOTE: must match the bucket (or CDN domain) the release workflow uploads to.
  var META_URL = "https://callifornia-download.storage.yandexcloud.net/stable/latest.json";

  // --- Scroll reveal --------------------------------------------------------
  (function revealSections() {
    var sections = document.querySelectorAll("[data-reveal]");
    if (!sections.length) return;
    if (!("IntersectionObserver" in window)) {
      sections.forEach(function (el) { el.classList.add("revealed"); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        entry.target.classList.add("revealed");
      });
    }, { rootMargin: "300px 0px" });

    // Decode each section independently. A missing image must never hide
    // its caption, and a slow one must not hold up the sections below.
    sections.forEach(function (section) {
      var images = section.querySelectorAll("img");
      if (!images.length) {
        observer.observe(section);
        return;
      }
      var ready = Array.from(images, function (image) {
        return image.decode && image.decode();
      });
      Promise.allSettled(ready).then(function () { observer.observe(section); });
    });
  })();

  // --- Footer year ----------------------------------------------------------
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // --- The burger, on every page --------------------------------------------
  // A details element opens and closes on its own summary and on nothing else:
  // it does not close when a click lands outside it, and it does not close on
  // Escape either, whatever its resemblance to a menu suggests. Three lines
  // below give it the three ways out a menu is expected to have.
  //
  // The page still works without this. The panel opens either way; unhandled,
  // it just stays open until the summary is pressed again, which is what it was
  // doing.
  var burger = document.querySelector(".burger");
  if (burger) {
    function closeIfOutside(event) {
      if (burger.open && !burger.contains(event.target)) burger.open = false;
    }
    // pointerdown, not click alone. A tap on something that is not interactive
    // does not reliably reach the document as a click in Safari, which is
    // exactly the case here: everything outside this panel is prose. pointerdown
    // fires for a finger and for a mouse alike and does not care what it landed
    // on. click stays as well, for anything old enough to lack pointer events;
    // closing an already closed panel costs nothing.
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("click", closeIfOutside);

    // A link inside closes it too, because most of them are fragments on the
    // page you are already on: nothing navigates, and the panel would sit over
    // the thing it just scrolled to.
    //
    // On click rather than on pointerdown, and that is not a preference. Taking
    // the panel out of the layout while the finger is still down means the
    // click lands where the link no longer is, and the navigation is lost.
    document.addEventListener("click", function (event) {
      if (!burger.open || !event.target.closest) return;
      if (event.target.closest(".burger-menu a")) burger.open = false;
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !burger.open) return;
      burger.open = false;
      var summary = burger.querySelector("summary");
      if (summary) summary.focus();
    });
  }

  // --- The network on the download page -------------------------------------
  // Everything else on this site animates in CSS, and says so. This one cannot:
  // the edges have to follow the nodes, and a CSS keyframe moves a path but
  // cannot recompute where its ends are. So the nodes wander, and every frame
  // the edges are redrawn between wherever they now are.
  //
  // Without this script the markup is still a graph and the stylesheet still
  // runs the simpler version of it, so nothing here is load-bearing: the class
  // below is what switches the CSS animations off and hands over.
  (function network() {
    var svg = document.querySelector(".net");
    if (!svg || !window.requestAnimationFrame) return;

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce && reduce.matches) return;

    var nodes = [].slice.call(svg.querySelectorAll(".net-node"));
    var edges = [].slice.call(svg.querySelectorAll(".net-base path"));
    var flow = svg.querySelector(".net-flow");
    if (!nodes.length || !edges.length || !flow) return;

    svg.classList.add("net--live");

    // Where each node belongs when nothing is pulling on it, and the two
    // frequencies and phases that make its wander its own. Primes-ish ratios so
    // they do not fall into step and start looking choreographed.
    var home = nodes.map(function (c, i) {
      return {
        x: +c.getAttribute("cx"),
        y: +c.getAttribute("cy"),
        // Frequencies with no small common multiple between them, so the
        // thirteen never come back into step and start looking choreographed.
        fx: 0.19 + (i % 7) * 0.031 + i * 0.006,
        fy: 0.26 + (i % 5) * 0.043 + i * 0.005,
        px: i * 1.73,
        py: i * 2.39,
        // Its own reach, too. One amplitude for all of them left the rest
        // positions showing through as a grid, because every node was drawing
        // the same shape around its own point.
        //
        // The ceilings are a budget, not a taste: two sines reach 1.35 of the
        // x amplitude and 1.4 of the y, a node is 8 in radius, and the box is
        // 320 by 212. At 20 and 16 the furthest any node ever gets is 6 short
        // of the edge. Raise them and nodes clip against it.
        ax: 14 + (i % 4) * 2,
        ay: 10 + (i % 3) * 3
      };
    });

    // What they collect into: a shaft of seven and two arms of four, an arrow
    // pointing down. Fifteen points for fifteen nodes, so every node has
    // somewhere to be and none is left over.
    //
    // Seven in the shaft and not four: the shaft is the longest run in the
    // shape, and four points across it left holes between them once the nodes
    // arrived. These sit about seventeen apart against a gathered node roughly
    // sixteen across, which closes the line without overlapping it.
    var ARROW = [
      // The shaft, seven of them, 19.5 apart. A gathered node is 16 across, so
      // that is a little under 3 of daylight between one and the next: they
      // read as a run of separate marks rather than as a drawn line.
      //
      // Centred on 138 rather than on the middle of the box. The block is left
      // aligned on the page, and an arrow centred in its own canvas sat right
      // of the column it points down.
      { x: 138, y: 47.5 }, { x: 138, y: 67 }, { x: 138, y: 86.5 }, { x: 138, y: 106 },
      { x: 138, y: 125.5 }, { x: 138, y: 145 }, { x: 138, y: 164.5 },
      // Three to a wing, leaving the point at 32 degrees at the same spacing.
      // The angle is a constraint rather than a look: steeper, and the first
      // wing node comes closer to the shaft node above the point than any two
      // neighbours in a run are, which is the one place in this shape where
      // two runs pass near each other. Across all 78 pairs the tightest is
      // 18.89, so the gap never closes anywhere.
      { x: 121.5, y: 154.2 }, { x: 104.9, y: 143.8 }, { x: 88.4, y: 133.5 },
      { x: 154.5, y: 154.2 }, { x: 171.1, y: 143.8 }, { x: 187.6, y: 133.5 }
    ];

    // Which node goes to which point. Every pair is measured, the shortest are
    // taken first, and each side is used once: assigning in node order instead
    // would send nodes across each other on the way in, and ten paths crossing
    // is what the gather is supposed to resolve, not create.
    var target = new Array(home.length);
    (function assign() {
      var pairs = [];
      home.forEach(function (h, i) {
        ARROW.forEach(function (p, k) {
          pairs.push({ i: i, k: k, d: (p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y) });
        });
      });
      pairs.sort(function (a, b) { return a.d - b.d; });
      var tookNode = {}, tookPoint = {};
      pairs.forEach(function (p) {
        if (tookNode[p.i] || tookPoint[p.k]) return;
        tookNode[p.i] = tookPoint[p.k] = true;
        target[p.i] = ARROW[p.k];
      });

      // Nearest-first is not the shortest set of paths, and it left two nodes
      // crossing at fifteen. The shortest set has no crossings in it at all,
      // because two paths that cross can always be swapped for a shorter pair
      // that does not. So the greedy pass is only a start, and pairs are
      // swapped until no swap is an improvement. A hundred and five pairs a
      // pass, settled in a few, once, before the first frame.
      // Real distance, not the square of it. The swap only removes crossings
      // under the triangle inequality, and that holds for lengths: for two
      // paths that cross, the two ways of re-pairing their ends give a shorter
      // total. Squared, it does not, and a crossing survived every pass.
      function cost(i, p) {
        return Math.sqrt((p.x - home[i].x) * (p.x - home[i].x) +
                         (p.y - home[i].y) * (p.y - home[i].y));
      }
      for (var pass = 0; pass < 12; pass++) {
        var swapped = false;
        for (var i = 0; i < target.length; i++) {
          for (var j = i + 1; j < target.length; j++) {
            if (cost(i, target[j]) + cost(j, target[i]) <
                cost(i, target[i]) + cost(j, target[j]) - 0.001) {
              var tmp = target[i]; target[i] = target[j]; target[j] = tmp;
              swapped = true;
            }
          }
        }
        if (!swapped) break;
      }
    })();

    // One pulse per edge, drawn as a dot rather than a dash: a dash needs a
    // path length, and these paths change length every frame.
    var pulses = edges.map(function (_, i) {
      var c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("r", "2.6");
      c.setAttribute("class", "net-pulse");
      flow.appendChild(c);
      return { at: (i * 0.13) % 1 };
    });
    // The stylesheet's own pulses would otherwise run underneath these.
    [].slice.call(flow.querySelectorAll("path")).forEach(function (p) { p.remove(); });

    var CYCLE = 13;          // seconds for wander, gather, hold, let go
    var pos = home.map(function (h) { return { x: h.x, y: h.y }; });
    var frameId, last = 0;

    // Not zero. The clock only runs while the block is on screen, and from a
    // standing start the arrow would not form until the sixth second, which is
    // longer than anyone waits on a download page. It starts 1.2s short of the
    // gather instead: long enough to read as a network first, then it collects.
    var t = CYCLE * 0.42 - 1.2;

    // Ease in and out of the gather so the pull has weight at both ends.
    function ease(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }

    // How hard everything is being pulled toward the middle, and how fast the
    // whole thing is moving, both as functions of where we are in the cycle.
    // The tempo is the point: it drifts, then hurries as it collects, holds
    // still for a beat, and lets go slowly.
    function phase(u) {
      if (u < 0.42) return { g: 0, speed: 0.55 };                          // wander
      if (u < 0.60) { var a = ease((u - 0.42) / 0.18);
                      return { g: a, speed: 0.55 + a * 2.2 }; }            // gather
      if (u < 0.78) return { g: 1, speed: 0.3 };                           // hold the arrow
      var b = ease((u - 0.78) / 0.22);
      return { g: 1 - b, speed: 0.3 + b * 0.45 };                          // let go
    }

    function frame(now) {
      var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      t += dt;

      var u = (t % CYCLE) / CYCLE;
      var ph = phase(u);

      for (var i = 0; i < home.length; i++) {
        var h = home[i];
        // Wander first, then pull whatever that produced onto the place this
        // node has been given in the arrow.
        // Two sines per axis rather than one: a single sine traces an ellipse
        // and thirteen ellipses read as a pattern. Two of different periods
        // trace something that does not close, which is what stops the whole
        // thing looking like it is on rails.
        var wx = h.x + Math.sin(t * h.fx + h.px) * h.ax
                     + Math.sin(t * h.fy * 1.7 + h.py) * (h.ax * 0.35);
        var wy = h.y + Math.sin(t * h.fy + h.py) * h.ay
                     + Math.sin(t * h.fx * 1.3 + h.px) * (h.ay * 0.4);
        pos[i].x = wx + (target[i].x - wx) * ph.g;
        pos[i].y = wy + (target[i].y - wy) * ph.g;
        nodes[i].setAttribute("cx", pos[i].x.toFixed(2));
        nodes[i].setAttribute("cy", pos[i].y.toFixed(2));
        // Firmer once they are in formation, so the shape reads as something
        // drawn rather than as ten dots that happen to be near each other.
        // 8.0 once gathered, which is the radius the arrow above is spaced
        // against. Change one and the other stops being right.
        nodes[i].setAttribute("r", (6.5 + ph.g * 1.5).toFixed(2));
      }

      // The web fades as the arrow comes together. Twenty one lines drawn
      // across a shape stop it being the shape, so by the time it has formed
      // there is nothing left on the canvas but the arrow.
      var web = Math.max(0, 1 - ph.g * 1.25);

      for (var e = 0; e < edges.length; e++) {
        var a = +edges[e].getAttribute("data-a");
        var b = +edges[e].getAttribute("data-b");
        var p = pos[a];
        var q = pos[b];
        edges[e].setAttribute("d", "M" + p.x.toFixed(2) + " " + p.y.toFixed(2) +
                                   "L" + q.x.toFixed(2) + " " + q.y.toFixed(2));
        edges[e].setAttribute("opacity", web.toFixed(3));

        // The pulse rides the same edge, at the tempo of the moment.
        var pu = pulses[e];
        pu.at += dt * ph.speed * 0.72;
        if (pu.at > 1) pu.at -= 1;
        var k = pu.at;
        pu.el = pu.el || flow.children[e];
        pu.el.setAttribute("cx", (p.x + (q.x - p.x) * k).toFixed(2));
        pu.el.setAttribute("cy", (p.y + (q.y - p.y) * k).toFixed(2));
        // Fades in and out rather than appearing at an end and vanishing.
        pu.el.setAttribute("opacity", (Math.sin(k * Math.PI) * web).toFixed(3));
      }

      frameId = requestAnimationFrame(frame);
    }
    watchMedia(svg, function (visible) {
      if (visible && frameId == null) frameId = requestAnimationFrame(frame);
      if (!visible && frameId != null) {
        cancelAnimationFrame(frameId);
        frameId = null;
        last = 0;
      }
    });
  })();

  // --- The page after the click ---------------------------------------------
  var pack = document.getElementById("thanks-pack");
  if (pack) {
    var poses = ["cheer", "hi", "oops", "sit", "wave"];
    for (var i = poses.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = poses[i];
      poses[i] = poses[j];
      poses[j] = swap;
    }
    Array.prototype.forEach.call(pack.querySelectorAll("img"), function (img, n) {
      img.src = "assets/mascot-" + poses[n] + ".webp";
    });
    return;
  }

  // Downloads remain ordinary links. Policy acknowledgement happens in the
  // Windows installer, including for files downloaded directly from storage.
  function setHref(el, url) {
    if (!el) return;
    el.setAttribute("data-href", url);
    el.setAttribute("href", url);
  }
  document.addEventListener("click", function (event) {
    var el = event.target.closest && event.target.closest("[data-href]");
    if (!el) return;
    // The releases page is a page, not a file: following it navigates away, and
    // a thank you screen nobody arrives at is worse than saying nothing. Every
    // other destination is a type the browser saves, so the click has committed
    // the download and this page is free to become the next one.
    var url = el.getAttribute("data-href");
    if (!url || url === GITHUB_RELEASES_URL) return;
    window.setTimeout(function () {
      window.location.href = url === MAC_HREF ? "mac.html" : "thanks.html";
    }, 900);
  });

  var buttons = document.querySelectorAll("#download-btn, [data-download]");
  if (!buttons.length) return;
  var labels = document.querySelectorAll("#download-label, [data-download-label]");
  function detectPlatform() {
    var ua = navigator.userAgent || "";
    var os = navigator.userAgentData && navigator.userAgentData.platform;
    var mac = /Macintosh|Mac OS X/i.test(ua) || (!/Windows|Linux/i.test(ua) && /^Mac/i.test(navigator.platform || ""));
    // iPadOS can request a desktop site and report itself as macOS.
    if (/iPad|iPhone|iPod|Android|Mobile|IEMobile|Opera Mini/i.test(ua)
        || (navigator.userAgentData && navigator.userAgentData.mobile)
        || /^(Android|iOS)$/i.test(os || "") || (mac && navigator.maxTouchPoints > 1)) return "mobile";
    if (os === "macOS" || mac) return "macos";
    return /Linux/.test(ua) ? "linux" : "windows";
  }

  function enableDesktopLink(button) {
    var label = button.firstElementChild;
    var copied = button.lastElementChild;
    var hint = button.parentElement.nextElementSibling;
    var reset;
    button.hidden = false;
    button.setAttribute("aria-live", "polite");
    button.addEventListener("click", async function () {
      try {
        await navigator.clipboard.writeText("https://callifornia.online/download.html");
        hint.hidden = true;
        label.hidden = true;
        copied.hidden = false;
        window.clearTimeout(reset);
        reset = window.setTimeout(function () {
          label.hidden = false;
          copied.hidden = true;
        }, 2000);
      } catch (_error) {
        copied.hidden = true;
        label.hidden = false;
        hint.hidden = false;
      }
    });
  }

  var state = {
    platform: null,
    pkg: null,
  };
  state.platform = detectPlatform();
  if (state.platform === "mobile") {
    buttons.forEach(function (button) { button.remove(); });
    document.documentElement.classList.add("mobile-device");
    document.querySelectorAll(".copy-desktop-link").forEach(enableDesktopLink);
    return;
  }
  document.documentElement.classList.add("desktop-device");
  state.pkg = /Fedora|Red Hat|CentOS/i.test(navigator.userAgent) ? "rpm" : "deb";
  try {
    var savedPkg = localStorage.getItem("callifornia-pkg");
    if (savedPkg === "deb" || savedPkg === "rpm") state.pkg = savedPkg;
  } catch (_e) {}

  var packages = {};
  function render() {
    var linux = state.platform === "linux";
    var target = linux ? state.pkg : state.platform;
    function url(key) {
      if (key === "macos") return MAC_HREF;
      return key === "windows" ? WIN_HREF : packages[key] || GITHUB_RELEASES_URL;
    }
    buttons.forEach(function (button) { setHref(button, url(target)); });
    var text = linux ? t("download.linux", { pkg: state.pkg }) : t("download." + target);
    if (target === "macos") text = text || "Download for macOS Beta";
    if (text) labels.forEach(function (label) { label.textContent = text; });
  }
  if (i18n) i18n.onChange(render);
  render();

  // Only Linux packages have versioned URLs.
  if (state.platform !== "linux") return;
  fetch(META_URL, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("storage returned " + res.status);
      return res.json();
    })
    .then(function (data) {
      packages = (data.platforms && data.platforms["linux-x64"]) || {};
      render();
    })
    .catch(function () {
      // Keep the GitHub Releases fallback for Linux.
    });
})();
