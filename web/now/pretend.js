/* ---------- the page as if it were another moment ---------- */
// While an outage is played again or something is tried in the laboratory, the page believes that it is now, and the drawing,
// the figures and the ground follow without knowing. Whoever does it brings:
//   box       what it adds to the page
//   name      what the page says at the top instead of being live
//   beside    whether that goes at one side, and not at the foot
//   area      where on the window the UPS goes
//   now       what there is, made from what the collector says
//   said      the title and the line under the figures
//   step      what changes with each picture, after so many seconds
//   playing   whether something is going on that has to be seen even without motion
let pretending = null,
  viewBefore = "front";
Object.assign(VIEWS, {
  pretend: {
    yaw: -0.98,
    pitch: 0.4,
    ghost: 1,
    apart: 1,
    left: ["mosfets", "battery", "transformer"],
    right: ["relays", "outlets", "wall", "buzzer"],
    note: "",
  },
});
/** Nothing is pretended without the drawing, nor while there is an outage: that is what matters. */
const canPretend = () => !!scene.drawing && !S.live?.open.some((e) => e.kind === "outage");
function pretend(who) {
  if (pretending !== who) {
    if (pretending) stopPretending(pretending);
    viewBefore = scene.view;
    pretending = who;
    scrollTo({ top: 0, behavior: "instant" });
    $("ahora").dataset.pretend = who.box.id;
    who.box.hidden = false;
    $("ahora").removeAttribute("data-diagram");
    $("diagram").setAttribute("hidden", "");
    scene.view = "pretend";
  }
  Object.assign(scene, { held: false, focus: { at: [38, 98, 143], near: 0 } });
  settle(VIEWS.pretend, 1500);
}
function stopPretending(who) {
  if (pretending !== who) return;
  who.playing = false;
  who.box.hidden = true;
  pretending = null;
  S.now = S.live;
  delete $("ahora").dataset.pretend;
  scene.halted = false;
  if (!motionOn()) scene.focus = null;
  choose(null);
  show(viewBefore);
  render();
}
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pretending && !document.querySelector("dialog[open]")) location.hash = "#/ahora";
});
