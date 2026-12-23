/* ---------- the welcome ---------- */
// What somebody new sees first. The UPS turns, comes closer and opens while the text says where each figure
// comes from, and all of it is of this UPS and of right now.
/** Where the camera goes in each stop. `focus`: a place of the model in millimetres, and how close to it. */
const LOOK_AT = {
  whole: { yaw: -0.62, pitch: 0.18, ghost: 0, focus: { at: [50, 66, 153], near: 0 }, hot: null },
  wall: { yaw: -0.5, pitch: 0.3, ghost: 0, focus: { at: [20, 14, 300], near: 0.62 }, hot: "wall" },
  coil: { yaw: -0.95, pitch: 0.34, ghost: 1, focus: { at: [44, 46, 214], near: 0.7 }, hot: "transformer" },
  outlets: { yaw: -0.24, pitch: 0.12, ghost: 0, focus: { at: [58, 70, 284], near: 0.74 }, hot: "outlets" },
  battery: { yaw: -1.32, pitch: 0.26, ghost: 1, focus: { at: [44, 56, 110], near: 0.55 }, hot: "battery" },
  front: { yaw: Math.PI + 0.42, pitch: 0.12, ghost: 0, focus: { at: [44, 100, 20], near: 0.5 }, hot: "led" },
};
const STOP_ICONS = { wall: "outlet", coil: "coil", outlets: "plug", battery: "battery", front: "lies" };
const tour = {
  drawing: null,
  look: "whole",
  now: structuredClone(LOOK_AT.whole),
  time: 0,
  looping: false,
  at: 0,
};
let tourView = $("tour-view");
for (const stop of document.querySelectorAll(".stop[data-live]"))
  stop.firstElementChild.append(icon(STOP_ICONS[stop.dataset.live]));

const stops = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) lookAt(target);
  },
  { rootMargin: "-48% 0px -48% 0px" },
);
for (const stop of document.querySelectorAll(".stop")) stops.observe(stop);
function lookAt(stop) {
  tour.look = stop.dataset.look;
  for (const other of document.querySelectorAll(".stop")) other.classList.toggle("now", other === stop);
  roll();
}

/** One picture: everything goes little by little to where the stop wants it. Tells whether it is still going. */
function drawTour(seconds) {
  if (!tour.drawing || !S.config) return false;
  const { now } = tour,
    goal = LOOK_AT[tour.look],
    k = motionOn() ? 1 - Math.exp(-seconds * 2.6) : 1;
  tour.time += seconds;
  const go = (from, to) => (Math.abs(to - from) < 0.001 ? to : from + (to - from) * k);
  // It breathes a little, so that it is seen that it can be turned.
  const sway = motionOn() ? Math.sin(tour.time * 0.35) * (goal.focus.near ? 0.05 : 0.22) : 0;
  now.yaw = go(now.yaw, goal.yaw + sway);
  now.pitch = go(now.pitch, goal.pitch);
  // It opens and closes at a steady pace: a glass that never quite closes would look like a mistake.
  const left = goal.ghost - now.ghost,
    step = motionOn() ? seconds * 1.4 : 1;
  now.ghost += Math.sign(left) * Math.min(Math.abs(left), step);
  now.focus.near = go(now.focus.near, goal.focus.near);
  now.focus.at = now.focus.at.map((v, i) => go(v, goal.focus.at[i]));
  drawUps(tour.drawing, {
    ...now,
    hot: goal.hot,
    area: narrow.matches ? [0.02, 0.04, 0.98, 0.96] : [0.06, 0.1, 0.9, 0.9],
  });
  return Math.abs(now.yaw - goal.yaw - sway) > 0.002 || Math.abs(now.ghost - goal.ghost) > 0.002;
}
function rollTour(time) {
  const seconds = Math.min(time - tour.at, 100) / 1000;
  tour.at = time;
  sparkTime += seconds * hurry();
  tour.looping =
    page === "bienvenida" && !document.hidden && (drawTour(seconds) || (motionOn() && looking()));
  if (tour.looping) paced(Math.min(Math.max(flowRate, 30), 60), rollTour);
}
function roll() {
  if (tour.looping || page !== "bienvenida") return;
  tour.looping = true;
  tour.at = performance.now();
  requestAnimationFrame(rollTour);
}
addEventListener("focus", roll);
new ResizeObserver(roll).observe($("tour-stage"));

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
        ? L(`ahora, tensión ${ZONE_NAMES[zoneOf(r.input)]}`, `now, ${ZONE_NAMES[zoneOf(r.input)]} voltage`)
        : L("ahora, no hay luz", "now, there is no power"),
    ],
    coil: () =>
      by
        ? [
            `${signed(by)} V`,
            L(
              `ahora: la está ${by > 0 ? "subiendo" : "bajando"}`,
              `now: it is ${by > 0 ? "raising" : "lowering"} it`,
            ),
          ]
        : ["0 V", L("ahora: no hace falta corregir", "now: there is no need to correct")],
    outlets: () => [fmtV(r.output), L("ahora, en las tomas negras", "now, at the black outlets")],
    battery: () => [
      fmtV1(S.now.volts),
      isOpen("outage")
        ? L("ahora, trabajando", "now, working")
        : L("ahora, y es la del cargador", "now, and it is the one of the charger"),
    ],
    front: () => [
      S.now.extras ? duration(S.now.extras.runtime * 1000) : "—",
      L(
        "de autonomía, según el UPS. No mira cuánto consumís",
        "of runtime, according to the UPS. It does not look at how much you use",
      ),
    ],
  }[name]();
}
/** What only the user knows, with where to say it. */
const YOURS = [
  [
    "tomas",
    L("Qué hay en cada toma", "What is in each outlet"),
    L("Aparece con su nombre en el dibujo.", "It shows with its name on the drawing."),
    () => outletNames().some(Boolean),
  ],
  [
    "tension",
    L("Qué tensión es normal", "What voltage is normal"),
    L("Viene como la mide el ENRE, de 202 a 238 V.", "It comes as the ENRE measures it, from 202 to 238 V."),
    () => true,
  ],
  [
    "consumo",
    L("Cuánto pagás el kWh", "What you pay for the kWh"),
    L("Para ver el consumo también en plata.", "To see the consumption in money too."),
    () => !!S.config.tariff,
  ],
  [
    "windows",
    L("Que arranque con Windows", "Start with Windows"),
    L("Para que el historial no tenga huecos.", "So that the history has no holes."),
    () => startsAlone,
  ],
  [
    "celular",
    L("Verlo desde el celular", "See it from the phone"),
    L(
      "La misma página, solo para mirar. Está apagado hasta que lo actives.",
      "This same page, only to look. It is off until you turn it on.",
    ),
    () => !!S.config.phone,
  ],
];
let yoursFor = "";
function renderHello() {
  const r = fresh();
  setText($("hello-volts"), r ? fmtV(r.input) : "");
  const by = correction();
  setText(
    $("hello-more"),
    by
      ? L(
          `El UPS la ${by > 0 ? "sube" : "baja"} a ${fmtV(r.output)} para tus equipos.`,
          `The UPS ${by > 0 ? "raises" : "lowers"} it to ${fmtV(r.output)} for your devices.`,
        )
      : "",
  );
  setText(
    $("hello-say"),
    r
      ? L("llegan ahora mismo a tu casa", "are reaching your home right now")
      : L("Qué tensión llega a tu casa", "What voltage reaches your home"),
  );
  for (const stop of document.querySelectorAll(".stop[data-live]")) {
    const [figure, text] = liveOf(stop.dataset.live),
      box = stop.querySelector(".stop-live");
    setText(box.firstElementChild, figure);
    setText(box.lastElementChild, text);
  }
  const done = YOURS.map(([, , , ready]) => !!ready());
  if (yoursFor !== done.join()) {
    yoursFor = done.join();
    $("yours").replaceChildren(
      ...YOURS.map(([name, title, text], i) =>
        el(
          "li",
          { data: { done: done[i] ? "yes" : "no" } },
          icon(PANES[name][0]),
          el("div", {}, el("h3", {}, title), el("p", {}, text)),
          el("span", { className: "done" }, done[i] ? L("Listo", "Done") : ""),
          el(
            "a",
            {
              className: "plain",
              href: `#/ajustes/${name}`,
              "aria-label": `${done[i] ? L("Cambiar", "Change") : L("Elegir", "Choose")}: ${title}`,
            },
            done[i] ? L("Cambiar", "Change") : L("Elegir", "Choose"),
          ),
        ),
      ),
    );
  }
  if (!tour.drawing && !tour.failed) {
    tour.drawing = Engine.start(tourView);
    tour.failed = !tour.drawing;
    $("tour").classList.toggle("flat", tour.failed);
    if (tour.drawing)
      tour.drawing.onback = () => {
        tour.drawing.made = null;
      };
    if (startsAlone == null) fillForm();
  }
  roll();
}
/** Whoever goes on has seen it: it does not come back, unless they want it to. The drawing is let go: two at once would be a waste. */
function leaveHello() {
  const seen = onOff($("hello-once").checked);
  if (S.config.welcomed !== seen) send("/config", `welcomed=${seen}`);
  if (!tour.drawing) return;
  tourView.getContext("webgl2").getExtension("WEBGL_lose_context")?.loseContext();
  const clean = tourView.cloneNode(); // a canvas that lost its drawing for good does not get another one
  tourView.replaceWith(clean);
  tourView = clean;
  tour.drawing = null;
}
$("tour-go").addEventListener("click", () =>
  document.querySelectorAll(".stop")[1].scrollIntoView({ behavior: "smooth", block: "center" }),
);
