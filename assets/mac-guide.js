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
    if (step.animate && !reduced.matches) {
      const easing = "cubic-bezier(.22, 1, .36, 1)";
      step.animate([
        {height: "0px", paddingBlock: "0px", opacity: 0, overflow: "hidden"},
        {height: step.offsetHeight + "px", opacity: 1, overflow: "hidden"}
      ], {duration: 650, easing});
      Array.from(step.children).forEach((part, i) => {
        part.animate([{opacity: 0, transform: "translateY(14px)"},
          {opacity: 1, transform: "translateY(0)"}],
          {duration: 480, delay: 150 + i * 90, easing, fill: "backwards"});
      });
    }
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
