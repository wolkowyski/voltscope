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
  pins: new Map(),
  goal: null,
};
let sparkTime = 0; // how far the electricity went, for every drawing
const narrow = matchMedia("(max-width: 860px)");

/** What each part says next to its name. */
const TOLD = {
  wall: () => ["Entra de la pared", fmtV(fresh()?.input)],
  outlets: () => ["Sale a tus equipos", fmtV(fresh()?.output)],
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
  transformer: () => {
    const r = fresh(),
      by = correction();
    if (!r) return ["Transformador", "—"];
    if (isOpen("outage")) return ["Transformador", r.output >= 50 ? "Trabajando" : "En reposo"];
    return ["Transformador", by ? `${by > 0 ? "Suma" : "Saca"} ${fmtV(Math.abs(by))}` : "En reposo"];
  },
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
    comes = outage ? "battery" : zoneOf(r.input),
    goes = outage ? "battery" : zoneOf(r.output);
  const feeds = on ? [1, 2, 3].flatMap((i) => [`feed${i}`, ...(names[i] ? [`out${i}`] : [])]) : [];
  const out = feeds.map((path) => [path, goes]);
  if (outage) return on ? [["drain", "battery"], ...out] : [];
  // What it corrects goes through the transformer, and comes out with another height.
  const through = correction()
    ? [
        ["core", comes],
        ["lift", goes],
      ]
    : [["inlet", comes]];
  return [
    ["wall", comes],
    ...through,
    ["surge", comes],
    ["charge", "battery"],
    ...(names[0] ? [["out0", comes]] : []),
    ...out,
  ];
}
const LONG = { wall: 7, inlet: 3, core: 2, lift: 5, surge: 3, charge: 2, drain: 2 },
  HIDDEN = /^(inlet|core|lift|surge|charge|drain|feed)/;
/** The colours of the page as the engine wants them, looked up once for each picture. */
function dyesNow() {
  const known = new Map();
  return (name) => {
    if (!known.has(name)) known.set(name, Solids.linear(colourOf(name)));
    return known.get(name);
  };
}
function sparks(ghost, dye) {
  return flows()
    .filter(([path]) => ghost > 0.3 || !HIDDEN.test(path))
    .flatMap(([path, colour]) => {
      const n = LONG[path] ?? (path.startsWith("out") ? 6 : 3);
      return Array.from({ length: n }, (_, i) => {
        const t = (((i / n + (sparkTime * 0.9) / n) % 1) + 1) % 1,
          edge = Math.min(t, 1 - t) * n * 1.4;
        const at = Ups.along(path, t),
          near = Math.min(Math.max((250 - Math.hypot(at[0] - 50, at[2] - 151)) / 70, 0), 1); // they go away with their cable
        return [
          at,
          dye(colour),
          path === "charge" ? 12 : 17,
          Math.min(edge, 1) * near * (path === "charge" ? 0.6 : 0.95),
        ];
      });
    });
}

/** What makes the model another one. */
const modelNow = () => `${S.config.outlets}|${!!S.now?.connected}`;
/** Builds the model again, if it is another one, and draws it as things are now. */
function drawUps(drawing, { yaw, pitch, ghost, hot, area, focus }) {
  const wanted = modelNow();
  if (drawing.made !== wanted) {
    drawing.made = wanted;
    drawing.build(Ups.model(S.config.outlets.split("|"), !!S.now?.connected));
  }
  const dye = dyesNow(),
    { tone } = status(),
    r = S.now?.reading,
    outage = isOpen("outage"),
    known = !["silent", "wait"].includes(tone),
    comes = dye(known ? TONES[tone] : "quiet"),
    goes = known && !outage && r ? dye(zoneOf(r.output)) : comes;
  const powered = (i) => r && known && (i ? r.output >= 50 : r.input >= 50 && !outage),
    lit = known && r?.output >= 50,
    shine = correction() ? 0.17 + 0.07 * Math.sin(sparkTime * 3) : 0;
  const all = sparks(ghost, dye);
  if (lit && ghost < 0.5) all.push([Ups.LED, comes, 26, 0.75]);
  drawing.draw({
    yaw,
    pitch,
    ghost,
    hot,
    area,
    focus,
    light: document.documentElement.dataset.theme === "light",
    tint: comes,
    dyes: (p) =>
      p.live
        ? [p.outlet ? goes : comes, powered(p.outlet) ? 0.85 : 0]
        : [comes, p.key === "led" && lit ? 1 : 0.12],
    tints: { battery: [dye("battery"), outage ? 0.6 : 0], transformer: [goes, shine] },
    sparks: all,
  });
}
function draw() {
  if (!scene.drawing || !S.config) return;
  drawUps(scene.drawing, {
    ...scene,
    area: narrow.matches ? [0.04, 0.02, 0.96, 0.98] : [0.27, 0.12, 0.85, 0.9],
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
          const item = el(
            "li",
            { className: side, data: { part: key } },
            el("button", { type: "button", data: { fact: PART_FACTS[key] } }, el("span"), el("b")),
          );
          item.addEventListener("pointerenter", () => choose(key));
          item.addEventListener("pointerleave", () => choose(null));
          return item;
        }),
      ),
    );
    leaders.replaceChildren(
      ...[...left, ...right].map((key) =>
        svg("g", { "data-part": key }, svg("path"), svg("circle", { r: 4 })),
      ),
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
  if (!scene.drawing || narrow.matches) {
    for (const item of callouts.children) item.removeAttribute("style");
    return;
  }
  const { clientWidth: W, clientHeight: H } = stage,
    k = rem(),
    reading = stage.querySelector(".reading"),
    gutter = parseFloat(getComputedStyle(reading).left),
    top = { left: reading.offsetTop + reading.offsetHeight + 56 * k, right: 70 * k };
  for (const side of ["left", "right"]) {
    const items = [...callouts.children]
      .filter((item) => item.className.includes(side))
      .map((item) => {
        const [x, y] = scene.drawing.project(scene.pins.get(item.dataset.part));
        return { item, x: x * W, y: y * H };
      })
      .sort((a, b) => a.y - b.y);
    const room = 66 * k,
      last = H - 104 * k;
    let from = top[side];
    items.forEach((it, i) => {
      it.at = Math.min(Math.max(it.y, from), last - (items.length - 1 - i) * room);
      from = it.at + room;
    });
    for (const { item, x, y, at } of items) {
      item.style.top = `${at}px`;
      item.style[side] = `${gutter}px`;
      const width = item.firstChild.offsetWidth,
        start = side === "left" ? gutter + width + 14 * k : W - gutter - width - 14 * k,
        bend = side === "left" ? Math.min(start + 46 * k, x - 12) : Math.max(start - 46 * k, x + 12);
      const g = leaders.querySelector(`[data-part="${item.dataset.part}"]`);
      g.firstChild.setAttribute(
        "d",
        `M${start.toFixed(1)} ${at.toFixed(1)}H${bend.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`,
      );
      g.lastChild.setAttribute("cx", x.toFixed(1));
      g.lastChild.setAttribute("cy", y.toFixed(1));
      g.classList.toggle("behind", !isSeen(item.dataset.part));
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
  if (reducedMotion.matches) {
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

/* ---------- one clock for what moves ---------- */
// It stops when nobody is looking: what watches the electricity should not waste it.
let awake = false,
  lastFrame = 0,
  onScreen = true;
const watching = () => motionOn() && looking() && onScreen && !$("ahora").hidden;
/** What is true now, for when nothing moves. */
function drawStill() {
  redraw();
  ground.paint(0);
}
function frame(now) {
  if (!scene.goal && !watching()) {
    awake = false;
    if (!$("ahora").hidden) redraw();
    return;
  }
  sparkTime += Math.min(now - lastFrame, 200) / 1000;
  lastFrame = now;
  if (scene.goal) {
    move(now);
    redraw();
    requestAnimationFrame(frame);
  } else {
    draw();
    paced(Math.min(Math.max(flowRate, 24), 60), frame);
  }
}
function wake() {
  if (awake) return;
  awake = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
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
    scene.drawing.made = null;
    redraw();
  };
  new ResizeObserver(() => {
    if (S.config) redraw();
  }).observe(stage);
  new MutationObserver(() => {
    if (S.config) drawStill();
  }).observe(document.documentElement, { attributeFilter: ["data-theme", "data-size"] });
}
/** The first time, it turns from its front to its outlets. */
let entered3d = false;
function enterScene() {
  if (entered3d || !scene.drawing) return;
  entered3d = true;
  setText($("view-note"), VIEWS.back.note);
  if (motionOn()) Object.assign(scene, { yaw: -2.1, pitch: 0.34 });
  settle(VIEWS.back, 1700);
  redraw();
}
