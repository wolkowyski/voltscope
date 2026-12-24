/* ---------- other drawings of the UPS ---------- */
// The big one is always there. The rest begin when they are seen for the first time and are let go with their page: each
// one keeps a good piece of the video card.
/** Lets a drawing go. A canvas that lost its drawing for good does not get another one, so it leaves a new one in its place. */
function letGo(canvas) {
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  const clean = canvas.cloneNode();
  canvas.replaceWith(clean);
  return clean;
}
const stills = [];
/**
 * A drawing on the canvas with that name. `on`: its page. `look(time, drawing)`: how it is seen after so many seconds, as `drawUps` wants
 * it, or nothing if there is nothing to draw yet. `after(drawing)`: what goes over it. What it gives draws it again.
 */
function stillOf(id, on, look, after) {
  const still = { on, drawing: null, failed: false, seen: false, time: 0, at: 0, going: false, turned: 0 };
  let canvas = $(id),
    drag = null;
  function paint() {
    const how = S.config && still.drawing && look(still.time, still.drawing);
    if (!how) return;
    drawUps(still.drawing, { ...how, yaw: how.yaw + still.turned });
    after?.(still.drawing, canvas);
  }
  function turn(now) {
    still.going = still.seen && page === on && motionOn() && looking();
    still.time += Math.min(now - still.at, 200) / 1000;
    still.at = now;
    paint();
    if (still.going) paced(Math.min(Math.max(flowRate, 20), 60), turn);
  }
  const wake = () => {
    if (!still.seen || page !== on || still.failed) return;
    if (!still.drawing) {
      still.drawing = Engine.start(canvas);
      still.failed = !still.drawing;
      canvas.parentElement.classList.toggle("flat", still.failed);
      if (still.failed) return;
      still.drawing.onback = () => {
        still.drawing.made = null;
        paint();
      };
    }
    if (still.going) return;
    still.going = true;
    still.at = performance.now();
    requestAnimationFrame(turn);
  };
  const sight = new IntersectionObserver(([entry]) => {
    still.seen = entry.isIntersecting;
    wake();
  });
  const sizes = new ResizeObserver(() => paint());
  function follow() {
    sight.observe(canvas);
    sizes.observe(canvas);
    canvas.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, from: still.turned };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      still.turned = drag.from - (e.clientX - drag.x) * 0.007;
      if (!still.going) paint();
    });
    for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, () => (drag = null));
  }
  follow();
  addEventListener("focus", wake);
  still.wake = wake;
  still.paint = () => still.going || paint();
  still.leave = () => {
    if (!still.drawing) return;
    sight.unobserve(canvas);
    sizes.unobserve(canvas);
    canvas = letGo(canvas);
    Object.assign(still, { drawing: null, seen: false, going: false, turned: 0 });
    follow();
  };
  stills.push(still);
  return still;
}
/** A page opens and another one closes. */
function changeStills() {
  for (const still of stills)
    if (still.on === page) still.wake();
    else still.leave();
}
new MutationObserver(() => {
  for (const still of stills) if (still.on === page) still.paint();
}).observe(document.documentElement, { attributeFilter: ["data-theme", "data-size"] });
