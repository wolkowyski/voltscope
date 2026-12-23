/* ---------- the UPS on the page ---------- */
const view = $("view"),
  leaders = $("leaders"),
  callouts = $("callouts"),
  stage = $("stage");
const TILT = [-0.05, 1.2];
/** From where it is seen, what is told there, and on which side each name goes. */
const VIEWS = {
  back: {
    yaw: -0.62,
    pitch: 0.2,
    ghost: 0,
    left: ["usb", "surge", "wall"],
    right: ["outlets", "fuse"],
    note: "Arrastrá para girarlo. Tocá una parte para saber qué es.",
  },
  front: {
    yaw: Math.PI + 0.6,
    pitch: 0.16,
    ghost: 0,
    left: ["led"],
    right: ["button"],
    note: "El color de la luz sale de lo que informa el UPS por USB, no de la luz real.",
  },
  inside: {
    yaw: -1.02,
    pitch: 0.3,
    ghost: 1,
    left: ["battery", "transformer"],
    right: ["board", "outlets", "wall"],
    note: "El lugar exacto de cada parte es de ejemplo. No abras el UPS: guarda tensión peligrosa aun desenchufado.",
  },
};
const scene = {
  drawing: null,
  view: "back",
  yaw: VIEWS.back.yaw,
  pitch: VIEWS.back.pitch,
  ghost: 0,
  hot: null,
  names: "",
  pins: new Map(),
  time: 0,
  goal: null,
  shown: 0,
};
const phone = matchMedia("(max-width: 860px)");

/** What each part says next to its name. */
const TOLD = {
  wall: () => ["Entra de la pared", fresh() ? fmtV(fresh().input) : "—"],
  outlets: () => ["Sale a tus equipos", fresh() ? fmtV(fresh().output) : "—"],
  surge: () => [
    S.config?.outlets.split("|")[0] || "Toma sin batería",
    fresh() ? (fresh().input >= 50 ? "Con luz" : "Sin luz") : "—",
  ],
  usb: () => ["Conexión USB", isOpen("silent") || !S.now?.connected ? "Cortada" : "Conectada"],
  fuse: () => ["Fusible", "Con reposición"],
  led: () => [
    "Estado",
    {
      battery: "A batería",
      outage: "Sin salida",
      off: "Sin salida",
      low: "Con luz",
      normal: "Con luz",
      high: "Con luz",
    }[status().tone] ?? "Sin datos",
  ],
  button: () => ["Encendido y autotest", "Ojo al tocarlo"],
  battery: () => ["Batería", fmtV1(fresh() && S.now.volts)],
  transformer: () => ["Transformador", "Corrige la tensión"],
  board: () => [
    "Inversor",
    !fresh() ? "—" : !isOpen("outage") ? "En espera" : fresh().output >= 50 ? "Trabajando" : "Sin batería",
  ],
};

/* The electricity: bits of light that run along the cables, always from where it comes to where it goes. */
function flows() {
  const r = S.now?.reading,
    tone = status().tone;
  if (!r || tone === "silent" || tone === "wait") return [];
  const names = S.config.outlets.split("|"),
    outage = !!isOpen("outage"),
    on = r.output >= 50,
    colour = outage ? "battery" : zoneOf(r.input);
  const feeds = on ? [1, 2, 3].flatMap((i) => [`feed${i}`, ...(names[i] ? [`out${i}`] : [])]) : [];
  if (outage) return on ? ["drain", ...feeds].map((path) => [path, colour]) : [];
  return [
    ["wall", colour],
    ["inlet", colour],
    ["surge", colour],
    ["charge", "battery"],
    ...(names[0] ? [["out0", colour]] : []),
    ...feeds.map((path) => [path, colour]),
  ];
}
const LONG = { wall: 7, inlet: 3, surge: 3, charge: 2, drain: 2 },
  HIDDEN = /^(inlet|surge|charge|drain|feed)/;
function sparks() {
  const colours = new Map(),
    pick = (name) => {
      if (!colours.has(name)) colours.set(name, Solids.linear(colourOf(name)));
      return colours.get(name);
    };
  return flows()
    .filter(([path]) => scene.ghost > 0.3 || !HIDDEN.test(path))
    .flatMap(([path, colour]) => {
      const n = LONG[path] ?? (path.startsWith("out") ? 6 : 3);
      return Array.from({ length: n }, (_, i) => {
        const t = (((i / n + (scene.time * 0.9) / n) % 1) + 1) % 1,
          edge = Math.min(t, 1 - t) * n * 1.4;
        const at = Ups.along(path, t),
          near = Math.min(Math.max((250 - Math.hypot(at[0] - 50, at[2] - 151)) / 70, 0), 1); // they go away with their cable
        return [
          at,
          pick(colour),
          path === "charge" ? 12 : 17,
          Math.min(edge, 1) * near * (path === "charge" ? 0.6 : 0.95),
        ];
      });
    });
}

function draw() {
  if (!scene.drawing || !S.config) return;
  if (scene.names !== S.config.outlets) {
    scene.names = S.config.outlets;
    scene.drawing.build(Ups.model(scene.names.split("|")));
  }
  const { tone } = status(),
    r = S.now?.reading,
    outage = isOpen("outage"),
    colour = Solids.linear(colourOf(document.body.dataset.tone === "wait" ? "quiet" : TONES[tone]));
  const powered = (i) => r && tone !== "silent" && (i ? r.output >= 50 : r.input >= 50 && !outage),
    light = document.documentElement.dataset.theme === "light";
  const known = !["silent", "wait"].includes(tone);
  scene.drawing.draw({
    yaw: scene.yaw,
    pitch: scene.pitch,
    ghost: scene.ghost,
    hot: scene.hot,
    light,
    area: phone.matches ? [0.04, 0.02, 0.96, 0.98] : [0.24, 0, 0.8, 0.84],
    tint: Solids.linear(colourOf(TONES[tone])),
    dyes: (p) =>
      p.live
        ? [colour, powered(p.outlet) ? 0.85 : 0]
        : [colour, p.key === "led" && known && r?.output >= 50 ? 1 : 0.12],
    battery: [Solids.linear(colourOf("battery")), outage ? 0.6 : 0.05],
    sparks: sparks(),
  });
}
const TONES = {
  normal: "normal",
  low: "low",
  high: "high",
  battery: "battery",
  outage: "outage",
  off: "outage",
  silent: "quiet",
  wait: "quiet",
};

/* ---------- names and the lines to their parts ---------- */
function renderCallouts() {
  const { left, right } = VIEWS[scene.view],
    wanted = [...left, ...right].join();
  if (callouts.dataset.for !== wanted) {
    callouts.dataset.for = wanted;
    callouts.replaceChildren(
      ...[
        ["left", left],
        ["right", right],
      ].flatMap(([side, keys]) =>
        keys.map((key) => {
          const item = el("li", { className: side }, el("button", { type: "button" }, el("span"), el("b")));
          item.dataset.part = key;
          item.firstChild.dataset.fact = PART_FACTS[key];
          item.addEventListener("pointerenter", () => choose(key));
          item.addEventListener("pointerleave", () => choose(null));
          return item;
        }),
      ),
    );
    leaders.replaceChildren(
      ...[...left, ...right].map((key) => {
        const g = svg("g", { "data-part": key }, svg("path"), svg("circle", { r: 3.5 }));
        return g;
      }),
    );
  }
  for (const item of callouts.children) {
    const [name, value] = TOLD[item.dataset.part]();
    setText(item.firstChild.children[0], name);
    setText(item.firstChild.children[1], value);
  }
}
/** Puts each name at the height of its part, without one over another. */
function placeCallouts() {
  if (!scene.drawing || phone.matches) {
    for (const item of callouts.children) item.removeAttribute("style");
    return;
  }
  const { clientWidth: W, clientHeight: H } = stage,
    gutter = parseFloat(getComputedStyle(stage.querySelector(".reading")).left),
    top = { left: stage.querySelector(".reading").offsetHeight + 60, right: 70 };
  for (const side of ["left", "right"]) {
    const items = [...callouts.children]
      .filter((item) => item.className.includes(side))
      .map((item) => {
        const [x, y] = scene.drawing.project(scene.pins.get(item.dataset.part));
        return { item, x: x * W, y: y * H };
      })
      .sort((a, b) => a.y - b.y);
    const room = 68,
      last = H - 96;
    let from = top[side];
    items.forEach((it, i) => {
      it.at = Math.min(Math.max(it.y, from), last - (items.length - 1 - i) * room);
      from = it.at + room;
    });
    for (const { item, x, y, at } of items) {
      item.style.top = `${at}px`;
      item.style[side] = `${gutter}px`;
      const width = item.firstChild.offsetWidth,
        start = side === "left" ? gutter + width + 14 : W - gutter - width - 14,
        bend = side === "left" ? Math.min(start + 46, x - 12) : Math.max(start - 46, x + 12);
      const g = leaders.querySelector(`[data-part="${item.dataset.part}"]`),
        seen = isSeen(item.dataset.part);
      g.firstChild.setAttribute(
        "d",
        `M${start.toFixed(1)} ${at.toFixed(1)}H${bend.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`,
      );
      g.lastChild.setAttribute("cx", x.toFixed(1));
      g.lastChild.setAttribute("cy", y.toFixed(1));
      g.classList.toggle("behind", !seen);
    }
  }
}
function isSeen(key) {
  const pin = scene.pins.get(key),
    eye = scene.drawing.eye(),
    way = pin.map((v, i) => v - eye[i]),
    far = Math.hypot(...way);
  const hit = scene.drawing.hit(
    way.map((v) => v / far),
    scene.ghost > 0.5,
  );
  return !hit || hit.piece.key === key || hit.distance > far - 6;
}
function choose(key) {
  if (scene.hot === key) return;
  scene.hot = key;
  for (const node of [...callouts.children, ...leaders.children])
    node.classList.toggle("hot", node.dataset.part === key);
  view.toggleAttribute("data-hot", !!key);
  draw();
}

/* ---------- turning it ---------- */
const eased = (k) => 1 - (1 - k) ** 3;
/** Goes somewhere little by little, by the shortest way around. */
function settle({ yaw, pitch, ghost }, ms = 900) {
  const from = { yaw: scene.yaw, pitch: scene.pitch, ghost: scene.ghost },
    turn = ((((yaw - from.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  if (!motionOn()) {
    Object.assign(scene, { yaw, pitch, ghost, goal: null });
    redraw();
    return;
  }
  scene.goal = { from, to: { yaw: from.yaw + turn, pitch, ghost }, at: performance.now(), ms };
  wake();
}
function move(now) {
  const { from, to, at, ms } = scene.goal,
    k = eased(Math.min((now - at) / ms, 1));
  for (const name of ["yaw", "pitch", "ghost"]) scene[name] = from[name] + (to[name] - from[name]) * k;
  if (now - at >= ms) scene.goal = null;
}
function show(name) {
  scene.view = name;
  for (const button of $("views").children) button.setAttribute("aria-pressed", button.dataset.view === name);
  setText($("view-note"), VIEWS[name].note);
  renderCallouts();
  settle(VIEWS[name]);
}
$("views").addEventListener("click", (e) => {
  const name = e.target.dataset?.view;
  if (name) show(name);
});

let drag = null;
view.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, y: e.clientY, yaw: scene.yaw, pitch: scene.pitch, moved: false };
  view.setPointerCapture(e.pointerId);
  scene.goal &&= (Object.assign(scene, { ghost: scene.goal.to.ghost }), null);
});
view.addEventListener("pointermove", (e) => {
  if (!drag) {
    choose(partAt(e));
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  drag.moved = true;
  scene.yaw = drag.yaw - dx * 0.007;
  if (e.pointerType !== "touch") scene.pitch = Math.min(Math.max(drag.pitch + dy * 0.006, TILT[0]), TILT[1]);
  redraw();
});
view.addEventListener("pointerup", (e) => {
  const key = !drag?.moved && partAt(e);
  drag = null;
  if (key) openFact(PART_FACTS[key]);
});
view.addEventListener("pointercancel", () => {
  drag = null;
});
view.addEventListener("pointerleave", () => {
  if (!drag) choose(null);
});
view.addEventListener("keydown", (e) => {
  const step = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[
    e.key
  ];
  if (!step) return;
  e.preventDefault();
  scene.yaw += step[0];
  scene.pitch = Math.min(Math.max(scene.pitch + step[1], TILT[0]), TILT[1]);
  redraw();
});
function partAt(e) {
  if (!scene.drawing) return null;
  const box = view.getBoundingClientRect(),
    hit = scene.drawing.hit(
      scene.drawing.ray((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height),
      scene.ghost > 0.5,
    );
  return hit?.piece.key ?? null;
}
function redraw() {
  draw();
  placeCallouts();
}
/** What is true now, for when nothing moves. */
function drawStill() {
  redraw();
  ground.paint(0);
}

/* ---------- one clock for what moves ---------- */
// It stops when nobody is looking: what watches the electricity should not waste it.
const FRAME_MS = 1000 / 30,
  SLOW_MS = 1000 / 12;
let awake = false,
  lastFrame = 0,
  onScreen = true;
const watching = () => !document.hidden && motionOn() && !$("ahora").hidden && onScreen;
function frame(now) {
  if (!scene.goal && !(watching() && document.hasFocus())) {
    awake = false;
    if (!$("ahora").hidden) drawStill();
    return;
  }
  const passed = now - lastFrame,
    wait = scene.goal ? 0 : FRAME_MS - 4;
  if (passed >= wait) {
    const seconds = Math.min(passed, 200) / 1000;
    lastFrame = now;
    scene.time += seconds;
    if (scene.goal) {
      move(now);
      redraw();
    } else draw();
    scene.shown += passed;
    if (scene.shown >= SLOW_MS) {
      ground.paint(Math.min(scene.shown, 400) / 1000);
      scene.shown = 0;
    }
  }
  requestAnimationFrame(frame);
}
function wake() {
  if (!awake) {
    awake = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }
}
for (const [target, name] of [
  [window, "focus"],
  [document, "visibilitychange"],
  [window, "hashchange"],
])
  target.addEventListener(name, wake);
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  if (onScreen) wake();
}).observe(stage);

function startScene() {
  scene.drawing = Engine.start(view);
  if (!scene.drawing) {
    view.hidden = true;
    leaders.setAttribute("hidden", "");
    $("views").hidden = true;
    return;
  }
  for (const p of Ups.model(["", "", "", ""]).pieces)
    if (p.pin && p.key && (!scene.pins.has(p.key) || p.outlet === 1)) scene.pins.set(p.key, p.pin);
  scene.drawing.onback = () => {
    scene.names = null;
    redraw();
  };
  new ResizeObserver(() => {
    if (S.config) redraw();
  }).observe(stage);
  new MutationObserver(() => {
    if (S.config) drawStill();
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
}
/** The first time, it turns from its front to its outlets. */
function enterScene() {
  setText($("view-note"), VIEWS.back.note);
  if (!scene.drawing) return;
  if (motionOn()) Object.assign(scene, { yaw: -2.1, pitch: 0.34 });
  settle(VIEWS.back, 1700);
  redraw();
}
