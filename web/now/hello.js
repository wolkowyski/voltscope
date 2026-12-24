/* ---------- the welcome ---------- */
// What somebody new sees first. The UPS puts itself together, and then the scroll takes the camera along it while the text
// says where each figure comes from. All of it is of this UPS and of right now.
/** Where the camera goes in each stop. `focus`: a place of the model in millimetres, and how close to it. */
const LOOK_AT = {
  whole: { yaw: Math.PI + 0.62 - 2 * Math.PI, pitch: 0.24, ghost: 0, focus: { at: [50, 66, 153], near: 0 } },
  wall: { yaw: -0.5, pitch: 0.3, ghost: 0, focus: { at: [20, 14, 300], near: 0.62 }, hot: "wall" },
  coil: { yaw: -0.95, pitch: 0.34, ghost: 1, focus: { at: [44, 46, 214], near: 0.7 }, hot: "transformer" },
  outlets: { yaw: -0.24, pitch: 0.12, ghost: 0, focus: { at: [58, 70, 284], near: 0.74 }, hot: "outlets" },
  battery: { yaw: -1.32, pitch: 0.26, ghost: 1, focus: { at: [44, 56, 110], near: 0.55 }, hot: "battery" },
  front: { yaw: 0.42 - Math.PI, pitch: 0.12, ghost: 0, focus: { at: [44, 100, 20], near: 0.5 }, hot: "led" },
};
const STOP_ICONS = { wall: "outlet", coil: "coil", outlets: "plug", battery: "battery", front: "lies" };
const PUTS_TOGETHER = 2600; // how long it takes to put itself together, in milliseconds
const tour = {
  drawing: null,
  now: structuredClone(LOOK_AT.whole),
  stops: [...document.querySelectorAll(".stop")],
  /** The height of the page where each stop is in the middle of the window. */
  places: [],
  time: 0,
  born: null,
  looping: 0,
  hurried: false,
  at: 0,
};
let tourView = $("tour-view");
for (const stop of document.querySelectorAll(".stop[data-live]"))
  stop.firstElementChild.append(icon(STOP_ICONS[stop.dataset.live]));

/** Between which stops the page is, and how much of the way from one to the other. Near each one the camera waits. */
function whereOnTour() {
  const { places } = tour,
    next = places.findIndex((place) => place > scrollY);
  if (next === 0 || !places.length) return [0, 0, 0];
  if (next < 0) return [places.length - 1, places.length - 1, 0];
  const way = (scrollY - places[next - 1]) / (places[next] - places[next - 1]);
  return [next - 1, next, Solids.smooth(0.22, 0.78, way)];
}
function measureTour() {
  tour.places = tour.stops.map((stop) => {
    const { top, height } = stop.getBoundingClientRect();
    return top + scrollY + height / 2 - innerHeight / 2;
  });
  tour.places[0] = Math.min(tour.places[0], 0);
}

/** One picture: everything is where the scroll wants it, or very close behind. Tells whether it is still on its way. */
function drawTour(seconds) {
  if (!tour.drawing || !S.config) return false;
  const [a, b, way] = whereOnTour(),
    [from, to] = [a, b].map((i) => LOOK_AT[tour.stops[i].dataset.look]),
    mix = (x, y, k = way) => x + (y - x) * k,
    { now } = tour,
    nearest = way < 0.5 ? a : b;
  for (const [i, stop] of tour.stops.entries()) stop.classList.toggle("now", i === nearest);
  tour.time += seconds;
  const born = motionOn() ? Math.min(Math.max((performance.now() - tour.born) / PUTS_TOGETHER, 0), 1) : 1,
    apart = 1 - born;
  // It breathes a little, so that it is seen that it is not a photo.
  const near = mix(from.focus.near, to.focus.near),
    sway = motionOn() ? Math.sin(tour.time * 0.35) * (near > 0.1 ? 0.05 : 0.16) : 0,
    k = motionOn() ? 1 - Math.exp(-seconds * 11) : 1;
  const go = (v, goal) => (Math.abs(goal - v) < 0.0006 ? goal : v + (goal - v) * k);
  const goal = {
    yaw: mix(from.yaw, to.yaw) + sway - 1.5 * (1 - eased(born)),
    pitch: mix(from.pitch, to.pitch) + 0.14 * apart,
    ghost: Math.max(Solids.smooth(0.3, 0.7, mix(from.ghost, to.ghost)), Solids.smooth(0, 0.3, apart)),
  };
  let far = 0;
  for (const name of ["yaw", "pitch", "ghost"]) {
    far += Math.abs(goal[name] - now[name]);
    now[name] = go(now[name], goal[name]);
  }
  now.focus.near = go(now.focus.near, near);
  now.focus.at = now.focus.at.map((v, i) => go(v, mix(from.focus.at[i], to.focus.at[i])));
  drawUps(tour.drawing, {
    ...now,
    apart,
    hot: LOOK_AT[tour.stops[nearest].dataset.look].hot,
    area: narrow.matches ? [0.02, 0.04, 0.98, 0.96] : [0.06, 0.1, 0.9, 0.9],
  });
  return far > 0.004 || born < 1;
}
function rollTour(time, turn) {
  if (turn !== tour.looping) return; // another one began meanwhile
  const seconds = Math.min(time - tour.at, 100) / 1000;
  tour.at = time;
  sparkTime += seconds * hurry();
  tour.hurried = page === "bienvenida" && !document.hidden && drawTour(seconds);
  if (tour.hurried) requestAnimationFrame((t) => rollTour(t, turn));
  else if (page === "bienvenida" && motionOn() && looking())
    paced(Math.min(Math.max(flowRate, 30), 60), (t) => rollTour(t, turn));
  else tour.looping = 0;
}
/** While it goes somewhere it is drawn with each picture of the screen: only then does it follow the hand. */
function roll() {
  if (page !== "bienvenida" || tour.hurried) return;
  tour.hurried = true;
  tour.at = performance.now();
  const turn = (tour.looping = tour.at);
  requestAnimationFrame((t) => rollTour(t, turn));
}
addEventListener("focus", roll);
addEventListener("scroll", roll, { passive: true });
new ResizeObserver(() => {
  measureTour();
  roll();
}).observe($("tour"));

/** What is said under each stop: a figure and what it is. */
function liveOf(name) {
  const r = fresh(),
    by = correction(),
    waiting = ["", L("Esperando al UPS", "Waiting for the UPS")];
  if (!r) return waiting;
  return {
    wall: () => [
      fmtV(r.input),
      r.input >= 50
        ? L(`ahora, tensión ${inputNow().name}`, `now, voltage: ${inputNow().name}`)
        : L("ahora, sin energía", "now, there is no power"),
    ],
    coil: () =>
      by
        ? [
            `${signed(by)} V`,
            L(
              `ahora: la está ${by > 0 ? "elevando" : "reduciendo"}`,
              `now: it is ${by > 0 ? "raising" : "lowering"} it`,
            ),
          ]
        : ["0 V", L("ahora: no necesita corregir", "now: there is no need to correct")],
    outlets: () => [fmtV(r.output), L("ahora, en las tomas negras", "now, at the black outlets")],
    battery: () => [
      fmtV1(S.now.volts),
      isOpen("outage")
        ? L("ahora, en uso", "now, working")
        : L("ahora: es la del cargador", "now, and it is the one of the charger"),
    ],
    front: () => [
      S.now.extras ? duration(S.now.extras.runtime * 1000) : "—",
      L(
        "de autonomía, según el UPS. No tiene en cuenta el consumo",
        "of runtime, according to the UPS. It does not look at how much you use",
      ),
    ],
  }[name]();
}

/** The last hour as the outline of a hill, under the figure of now. */
function renderHorizon() {
  const box = $("hello-line"),
    from = Date.now() - 36e5,
    seen = S.recent.filter(([t, v]) => t > from && v >= 50);
  box.hidden = seen.length < 20;
  if (box.hidden) return;
  const volts = seen.map((p) => p[1]),
    [low, high] = [Math.min(...volts), Math.max(...volts)],
    middle = (low + high) / 2,
    half = Math.max((high - low) / 2, 6),
    every = Math.ceil(seen.length / 240),
    X = (t) => ((t - seen[0][0]) / Math.max(seen.at(-1)[0] - seen[0][0], 1)) * 600,
    Y = (v) => 46 - ((v - middle) / half) * 34;
  const line = seen
    .filter((_, i) => i % every === 0 || i === seen.length - 1)
    .map(([t, v]) => `${X(t).toFixed(1)} ${Y(v).toFixed(1)}`)
    .join("L");
  $("hello-hill").setAttribute("d", `M0 92L${line}V92Z`);
  $("hello-edge").setAttribute("d", `M${line}`);
  $("hello-now").style.top = `calc(5.75rem * ${(Y(volts.at(-1)) / 92).toFixed(3)})`;
  setText(
    $("hello-hour"),
    L(`En la última hora, ${between(low, high)}`, `In the last hour, ${between(low, high)}`),
  );
}

/* What only the user knows, right here: each thing is answered where it is asked. */
const yoursForm = $("yours");
const YOURS = {
  tomas: () => outletNames().some(Boolean),
  windows: () => startsAlone,
  celular: () => !!S.config.phone,
  consumo: () => !!S.config.tariff,
};
$("yours-outlets").append(...outletPlate());
let yoursFor = "";
function renderYours() {
  const { low, high, tariff, outlets } = S.config,
    wanted = [low, high, tariff, outlets, startsAlone, S.config.phone].join();
  if (yoursFor === wanted) return;
  yoursFor = wanted;
  for (const box of yoursForm.querySelectorAll("[data-yours]"))
    box.dataset.done = YOURS[box.dataset.yours]() ? "yes" : "no";
  // What is being written is not touched.
  const fill = (name, value) => {
    const field = yoursForm.elements[name];
    if (field !== document.activeElement) field.value = value;
  };
  outletNames().forEach((name, i) => fill(`outlet${i}`, name));
  for (const [name, value] of Object.entries({ low, high, tariff })) fill(name, value);
  yoursForm.elements.autostart.checked = !!startsAlone;
  yoursForm.elements.autostart.disabled = startsAlone == null;
  setText($("yours-phone"), S.config.phone ? L("Ver el código", "See the code") : L("Activar", "Turn it on"));
  for (const [name, volts] of Object.entries({ low, high }))
    $("yours-range").style.setProperty(`--${name}-at`, placeOf(volts, UPS_LOW, UPS_HIGH));
}
yoursForm.addEventListener("submit", (e) => e.preventDefault());
yoursForm.addEventListener("change", async (e) => {
  const why = await send(...changeOf(e.target, yoursForm.elements));
  if (e.target.name === "autostart" && !why) startsAlone = e.target.checked;
  $("yours-saved").dataset.tone = why ? "outage" : "normal";
  setText($("yours-saved"), why || L("Guardado", "Saved"));
  yoursFor = "";
  renderYours();
});

function renderHello() {
  const r = fresh();
  setText($("hello-volts"), r ? fmtV(r.input) : "");
  const by = correction();
  setText(
    $("hello-more"),
    by
      ? L(
          `El UPS la ${by > 0 ? "eleva" : "reduce"} a ${fmtV(r.output)} para los equipos.`,
          `The UPS ${by > 0 ? "raises" : "lowers"} it to ${fmtV(r.output)} for your devices.`,
        )
      : "",
  );
  setText(
    $("hello-say"),
    r
      ? L("llegan en este momento a la red de tu casa", "are reaching your home right now")
      : L("Qué tensión llega a tu casa", "What voltage reaches your home"),
  );
  renderHorizon();
  for (const stop of document.querySelectorAll(".stop[data-live]")) {
    const [figure, text] = liveOf(stop.dataset.live),
      box = stop.querySelector(".stop-live");
    setText(box.firstElementChild, figure);
    setText(box.lastElementChild, text);
  }
  renderYours();
  if (!tour.drawing && !tour.failed) {
    tour.drawing = Engine.start(tourView);
    tour.failed = !tour.drawing;
    $("tour").classList.toggle("flat", tour.failed);
    if (tour.drawing) {
      measureTour();
      // Whoever comes back halfway finds it in one piece.
      tour.born = scrollY < innerHeight / 2 ? performance.now() + 250 : -Infinity;
      tour.drawing.onback = () => {
        tour.drawing.made = null;
      };
    }
  }
  roll();
}
/** Whoever goes on has seen it: it does not come back, unless they want it to. The drawing is let go: two at once would be a waste. */
function leaveHello() {
  const seen = onOff($("hello-once").checked);
  if (S.config.welcomed !== seen) send("/config", `welcomed=${seen}`);
  if (!tour.drawing) return;
  tourView = letGo(tourView);
  tour.drawing = null;
}
$("tour-go").addEventListener("click", () =>
  tour.stops[1].scrollIntoView({ behavior: "smooth", block: "center" }),
);
