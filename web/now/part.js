/* ---------- the page of a part ---------- */
let partShown = null,
  trial = null; // what its drawing does with each reading, and how it stops
$("part-list").append(
  ...PART_KEYS.map((key) => el("a", { href: `#/ahora/${key}`, data: { part: key } }, PARTS[key].name)),
);
function stopTrial() {
  running = null;
  trial?.stop?.();
  trial = null;
  Object.assign(act, { slides: {}, bits: null });
}
/** Shows a part, or the whole UPS with none. */
function showPart(key) {
  if (!PARTS[key] || !scene.drawing) key = null;
  if (key === partShown) return;
  partShown = key;
  stopTrial();
  $("ahora").toggleAttribute("data-part", !!key);
  $("part").hidden = $("part-foot").hidden = !key;
  goToPart(key);
  if (page === "ahora") document.body.dataset.hero = key ? "no" : "yes"; // the figures go to the top
  if (!key) return;
  const part = PARTS[key];
  setText($("part-title"), part.name);
  setText($("part-lead"), part.lead);
  setText($("part-mind"), part.mind);
  const [lines, drawn] = part.symbol;
  $("part-symbol").setAttribute("d", lines);
  setText($("part-drawn"), drawn);
  $("part-fails").replaceChildren(
    ...part.fails.map(([sign, why]) => el("div", {}, el("dt", {}, sign), el("dd", {}, why))),
  );
  for (const id of ["part-figure", "part-controls"]) $(id).replaceChildren();
  const told = $("part-told");
  trial = TRIALS[key]($("part-figure"), $("part-controls"), (text) => setText(told, text));
  for (const a of $("part-list").children) {
    if (a.dataset.part === key) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  }
  $("part-list").querySelector("[aria-current]").scrollIntoView({ block: "nearest", inline: "center" });
  $("open-part").hidden = !!part.solid;
  $("part").scrollTo(0, 0);
  scrollTo({ top: 0, behavior: "instant" });
  $("part-stats").dataset.for = "";
  $("part").dataset.part = key;
  renderPart();
  $("part-title").focus({ preventScroll: true });
}
function renderPart() {
  if (!partShown) return;
  const { now, stats, physics } = PARTS[partShown],
    [tone, text] = fresh() ? now() : ["quiet", L("Sin datos del UPS", "No data from the UPS")];
  $("part-now").dataset.tone = tone;
  setText($("part-now"), text);
  const [formula, why] = physics();
  setText($("part-formula"), formula);
  setText($("part-physics"), why);
  const cells = stats(),
    wanted = JSON.stringify(cells);
  if ($("part-stats").dataset.for !== wanted) {
    $("part-stats").dataset.for = wanted;
    $("part-stats").replaceChildren(...cells.map((cell) => tally(...cell)));
  }
  if (typeof trial === "function") trial();
}
const nextTo = (step) =>
  PART_KEYS[(PART_KEYS.indexOf(partShown) + step + PART_KEYS.length) % PART_KEYS.length];
for (const [id, step] of [
  ["part-before", -1],
  ["part-after", 1],
])
  $(id).addEventListener("click", () => {
    location.hash = `#/ahora/${nextTo(step)}`;
  });
$("part-before").append(icon("back"));
$("part-after").append(icon("next"));
$("open-part").addEventListener("click", () => openCover(!scene.wantsOpen));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && partShown && !document.querySelector("dialog[open]")) location.hash = "#/ahora";
});
