(function () {
  const guide = document.getElementById("mac-guide");
  if (!guide || guide.hidden) return;
  const steps = Array.from(guide.querySelectorAll("li[data-screen]"));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer;
  let index = 1;

  function reveal() {
    const step = steps[index++];
    step.hidden = false;
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (reduced.matches) {
      while (index < steps.length) steps[index++].hidden = false;
    } else if (!document.hidden && index < steps.length) {
      timer = setTimeout(reveal, 4200);
    }
  }

  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  schedule();
})();
