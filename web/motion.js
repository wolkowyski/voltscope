/* ---------- how things go from one state to another ---------- */
/** Slower towards the end. */
const eased = (k) => 1 - (1 - k) ** 3;

/**
 * Changes the page with its look before and after melting into one another. `way`: "next" or "back" for a page beside
 * the other one, "looks" for the same page with another look.
 */
function melt(way, change) {
  if (!document.startViewTransition || !motionOn() || document.hidden) {
    change();
    return;
  }
  document.documentElement.dataset.way = way;
  // It is left halfway if another one begins, or if the window is hidden: the change is done all the same.
  document.startViewTransition(change).ready.catch(() => {});
}

const DIGITS = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
/** Writes a figure whose digits turn, like the ones of a meter. */
function spin(node, text) {
  if (node.dataset.says === text) return;
  const shape = (said) => said?.replace(/\d/g, "0"),
    same = shape(node.dataset.says) === shape(text);
  node.dataset.says = text;
  if (!same)
    node.replaceChildren(
      el("span", { className: "unseen" }),
      el(
        "span",
        { "aria-hidden": "true" },
        [...text].map((c) =>
          /\d/.test(c)
            ? el("span", { className: "reel" }, "0", el("span", { className: "strip" }, DIGITS))
            : c,
        ),
      ),
    );
  node.firstChild.textContent = text;
  const digits = text.match(/\d/g) ?? [];
  node.querySelectorAll(".reel").forEach((reel, i) => reel.style.setProperty("--digit", digits[i]));
}

/** What is chosen among some buttons or links has a mark behind that slides from one to another. */
function slideMark(box) {
  const on = box.querySelector('[aria-pressed="true"], [aria-current]');
  if (!on) box.style.setProperty("--mark-wide", "0px");
  if (!on?.offsetWidth) return;
  for (const [name, value] of [
    ["x", on.offsetLeft],
    ["y", on.offsetTop],
    ["wide", on.offsetWidth],
    ["tall", on.offsetHeight],
  ])
    box.style.setProperty(`--mark-${name}`, `${value}px`);
  // The first time it is just there.
  if (!box.dataset.slides) requestAnimationFrame(() => (box.dataset.slides = "yes"));
}
const SLIDING = ".choice, #menu, #side";
const slidingSizes = new ResizeObserver((all) => {
  for (const { target } of all) slideMark(target);
});
for (const box of document.querySelectorAll(SLIDING)) slidingSizes.observe(box);
new MutationObserver((all) => {
  for (const box of new Set(all.map(({ target }) => target.closest(SLIDING)))) if (box) slideMark(box);
}).observe(document.body, { subtree: true, attributeFilter: ["aria-pressed", "aria-current"] });

/** Calls `step` with how much of `ms` went by, from 0 to 1 and slower towards the end. */
function glide(ms, step) {
  if (!motionOn()) {
    step(1);
    return;
  }
  const from = performance.now();
  requestAnimationFrame(function go(now) {
    const k = Math.min(Math.max((now - from) / ms, 0), 1);
    step(eased(k));
    if (k < 1) requestAnimationFrame(go);
  });
}
