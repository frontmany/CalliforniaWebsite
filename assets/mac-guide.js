(function () {
  const guide = document.getElementById("mac-guide");
  if (!guide || guide.hidden) return;
  const list = guide.querySelector("ol");
  const back = guide.querySelector("#mac-back");
  const screens = new Map(Array.from(list.children, el => [el.dataset.screen, el]));
  const path = [];
  let current = screens.get("install");
  let resize;
  guide.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const reverse = button === back;
    const next = reverse ? path.pop() : screens.get(button.dataset.next);
    if (!next || next === current) return;
    if (!reverse) path.push(current);
    const height = list.getBoundingClientRect().height;
    if (resize) resize.cancel();
    current.hidden = true;
    current = next;
    current.hidden = false;
    back.hidden = !path.length;
    const heading = current.querySelector("h2");
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (motion && list.animate) {
      const easing = "cubic-bezier(.22, 1, .36, 1)";
      resize = list.animate([{height: height + "px"}, {height: list.offsetHeight + "px"}],
        {duration: 380, easing});
      Array.from(current.children).forEach((part, i) => {
        const shift = (reverse ? -1 : 1) * (i ? 26 : 16);
        part.animate([{opacity: 0, transform: "translateX(" + shift + "px)"},
          {opacity: 1, transform: "translateX(0)"}],
          {duration: 400, delay: i * 55, easing, fill: "backwards"});
      });
    }
    if (list.getBoundingClientRect().top < 0)
      list.scrollIntoView({block: "start", behavior: motion ? "smooth" : "instant"});
  });
})();
