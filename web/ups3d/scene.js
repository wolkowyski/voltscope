/* ---------- the UPS on the page ---------- */
const view = $("view"),
  leaders = $("leaders"),
  callouts = $("callouts"),
  stage = $("stage");
const TILT = [-0.05, 1.2];
/** From where it is seen, what is told there, and on which side each name goes. */
const VIEWS = {
  front: {
    yaw: Math.PI + 0.62,
    pitch: 0.24,
    ghost: 0,
    left: ["led"],
    right: ["button"],
    note: L(
      "Arrastra para girarlo. El botón real se puede usar desde aquí: selecciónalo para ver sus funciones.",
      "Drag to turn it. The real button can be used from here: touch it to see what it does.",
    ),
  },
  back: {
    yaw: -0.62,
    pitch: 0.2,
    ghost: 0,
    left: ["usb", "surge", "wall"],
    right: ["outlets", "fuse"],
    note: L(
      "Arrastra para girarlo. Selecciona una parte para ver de qué se trata.",
      "Drag to turn it. Touch a part to know what it is.",
    ),
  },
  inside: {
    yaw: -1.02,
    pitch: 0.3,
    ghost: 1,
    left: ["battery", "transformer"],
    right: ["board", "outlets", "wall"],
    note: L(
      "Selecciona un componente para verlo de cerca; su ubicación exacta es ilustrativa. No abras el UPS: conserva tensión peligrosa incluso desconectado.",
      "Touch a part to see it close up; its exact place is an example. Do not open the UPS: it keeps a dangerous voltage even unplugged.",
    ),
  },
  apart: {
    yaw: -0.98,
    pitch: 0.42,
    ghost: 1,
    apart: 1,
    left: ["mosfets", "battery", "transformer"],
    right: ["relays", "chip", "caps", "buzzer", "board", "bridge"],
    note: L(
      "Son los componentes de un UPS como este, en una ubicación ilustrativa. Selecciona cualquiera para verlo de cerca y conocer cómo funciona.",
      "The parts are the ones that a UPS like this has, but their place is an example. Touch any of them to see it close up and know how it works.",
    ),
  },
};
/** The plan of the circuit goes over the place of the drawing, which stays as when it is taken apart. */
VIEWS.diagram = {
  ...VIEWS.apart,
  left: [],
  right: [],
  note: L(
    "Esquema simplificado del circuito. El color indica la tensión de cada tramo. Selecciona un componente para ver cómo funciona.",
    "A simple plan of the circuit. The colour tells the voltage of each stretch. Choose a component to see how it works.",
  ),
};
const scene = {
  drawing: null,
  view: "front",
  yaw: VIEWS.front.yaw,
  pitch: VIEWS.front.pitch,
  ghost: 0,
  apart: 0,
  hot: null,
  pins: new Map(), // where each part is, and what it goes with when they are taken apart
  goal: null,
  // The part that is seen on its own, the one that was before, and how much of the way there is done: from the whole UPS,
  // from that other part, and until its cover lets see within.
  part: null,
  former: null,
  near: 0,
  swap: 1,
  opened: 0,
  wantsOpen: false,
  opensNext: false, // it lets see within as soon as the camera arrives
  held: false, // somebody turned it by hand: it does not turn by itself any more
  focus: null, // where the camera looks at while an outage is played again
  halted: false, // no electricity runs: it is the instant when everything stops
};
/** What the page of a part makes its drawing do: how far each thing that moves went, and the electricity that runs in it. */
const act = { slides: {}, bits: null };
/** What is seen with each part: the board is nothing without what is on it. */
const WITH = { board: ["board", "mosfets", "relays", "chip", "caps", "buzzer", "coil"] };
const seenWith = (key) => WITH[key] ?? [key];
let sparkTime = 0; // how far the electricity went, for every drawing
const narrow = matchMedia("(max-width: 860px)");

/** What each part says next to its name. */
const TOLD = {
  wall: () => [L("Entrada de red", "Comes from the wall"), fmtV(fresh()?.input)],
  outlets: () => [L("Salida a los equipos", "Goes to your devices"), fmtV(fresh()?.output)],
  surge: () => [
    S.config?.outlets.split("|")[0] || L("Toma sin batería", "Outlet without battery"),
    fresh()
      ? fresh().input >= 50
        ? L("Con red eléctrica", "With power")
        : L("Sin energía", "No power")
      : "—",
  ],
  usb: () => [
    L("Conexión USB", "USB connection"),
    isOpen("silent") || !S.now?.connected ? L("Desconectada", "Cut") : L("Conectada", "Connected"),
  ],
  fuse: () => [L("Fusible", "Fuse"), L("Rearmable", "Resettable")],
  led: () => [
    L("Estado", "State"),
    {
      battery: L("Con batería", "On battery"),
      outage: L("Sin salida", "No output"),
      off: L("Sin salida", "No output"),
      low: L("Con red eléctrica", "With power"),
      normal: L("Con red eléctrica", "With power"),
      high: L("Con red eléctrica", "With power"),
    }[status().tone] ?? L("Sin datos", "No data"),
  ],
  button: () => [
    L("Botón frontal", "The button"),
    S.now?.extras?.beeper === 3
      ? L("Alarma silenciada", "Alarm silenced")
      : L("Silenciar y probar", "Silence and test"),
  ],
  battery: () => [L("Batería", "Battery"), fmtV1(fresh() && S.now.volts)],
  transformer: () => {
    const r = fresh(),
      by = correction();
    if (!r) return [L("Transformador", "Transformer"), "—"];
    if (isOpen("outage"))
      return [
        L("Transformador", "Transformer"),
        r.output >= 50 ? L("En uso", "Working") : L("En reposo", "At rest"),
      ];
    return [
      L("Transformador", "Transformer"),
      by
        ? `${by > 0 ? L("Suma", "Adds") : L("Resta", "Takes away")} ${fmtV(Math.abs(by))}`
        : L("En reposo", "At rest"),
    ];
  },
  board: () => [
    L("Placa principal", "Main board"),
    !fresh()
      ? "—"
      : !isOpen("outage")
        ? L("Con la red", "On the mains")
        : fresh().output >= 50
          ? L("Con batería", "On battery")
          : L("Sin batería", "No battery"),
  ],
  relays: () => {
    const by = correction();
    return [
      L("Relés", "Relays"),
      !fresh()
        ? "—"
        : isOpen("outage")
          ? L("Separados de la red", "Mains cut off")
          : !by
            ? L("Paso directo", "Straight through")
            : by > 0
              ? L("En el escalón de elevación", "On the raising step")
              : L("En el escalón de reducción", "On the lowering step"),
    ];
  },
  mosfets: () => [
    L("Transistores", "Transistors"),
    !fresh()
      ? "—"
      : isOpen("outage") && fresh().output >= 50
        ? L("Generando los 220 V", "Making the 220 V")
        : L("En espera", "Waiting"),
  ],
  caps: () => [L("Capacitores", "Capacitors"), L("Estabilizan la tensión", "They smooth the voltage")],
  chip: () => [L("Microcontrolador", "Microcontroller"), fresh() ? L("Midiendo", "Measuring") : "—"],
  buzzer: () => [L("Alarma", "Alarm"), FACTS.beeper.value()],
  bridge: () => [L("Placa USB", "USB board"), TOLD.usb()[1]],
};

/** The electricity runs faster the more is used: from half its pace at rest to more than twice at the limit. */
const hurry = () => 0.5 + 1.8 * Math.sqrt((S.now?.reading?.load ?? 25) / 100);
/* The electricity: bits of light that run along the cables, always from where it comes to where it goes. */
function flows() {
  const r = S.now?.reading,
    tone = status().tone;
  if (!r || tone === "silent" || tone === "wait") return [];
  const names = outletNames(),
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
function sparks(ghost, dye, apart) {
  return flows()
    .filter(([path]) => ghost > 0.3 || !HIDDEN.test(path))
    .flatMap(([path, colour]) => {
      const n = LONG[path] ?? (path.startsWith("out") ? 6 : 3);
      return Array.from({ length: n }, (_, i) => {
        const t = (((i / n + (sparkTime * 0.9) / n) % 1) + 1) % 1,
          edge = Math.min(t, 1 - t) * n * 1.4;
        const at = Ups.along(path, t, apart),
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
/**
 * Builds the model again, if it is another one, and draws it as things are now. `only`: the part that is drawn, if it is
 * not the whole UPS. `bits`: its electricity, if it is not the one of the wires.
 */
function drawUps(drawing, { yaw, pitch, ghost, apart = 0, hot, area, focus, only, bits, ...alone }) {
  const wanted = `${modelNow()}|${only ?? ""}`;
  if (drawing.made !== wanted) {
    drawing.made = wanted;
    const model = only ? Ups.alone[only]() : Ups.model(outletNames(), !!S.now?.connected);
    // Where the name of each part points to. The black outlets have only one, on the first of them.
    for (const p of model.pieces)
      if (p.pin && (!scene.pins.has(p.key) || p.outlet === 1)) scene.pins.set(p.key, p);
    drawing.build(model);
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
  const isAlone = alone.zoom?.k > 0, // the wires went away, and its colours are the real ones
    paint = 1 - 0.75 * (alone.zoom?.k ?? 0),
    all = bits ? bits(dye) : isAlone ? [] : sparks(ghost, dye, apart);
  // Its glow lies on the plastic, and only shows from its side.
  const faced = Solids.smooth(0, 0.35, -Math.cos(yaw) * Math.cos(pitch));
  if (lit && ghost < 0.5 && !isAlone && !only) all.push([Ups.LED, comes, 26, 0.75 * faced, 30]);
  drawing.draw({
    yaw,
    pitch,
    ghost,
    apart,
    hot,
    area,
    focus,
    ...alone,
    light: document.documentElement.dataset.theme === "light",
    tint: comes,
    dyes: (p) =>
      p.live
        ? [p.outlet ? goes : comes, powered(p.outlet) ? 0.85 : 0]
        : [comes, p.key === "led" && lit ? 1 : 0.12],
    tints: {
      battery: [dye("battery"), outage ? 0.2 : 0],
      transformer: [goes, shine * paint],
      relays: [goes, shine * 0.6 * paint],
      mosfets: [dye("battery"), outage && lit ? 0.35 : 0],
      buzzer: [
        dye("battery"),
        outage && S.now?.extras?.beeper === 2 ? 0.5 + 0.5 * Math.sin(sparkTime * 6) : 0,
      ],
    },
    sparks: all,
  });
}
/** Where on the window the whole UPS goes, and where a part does: beside what is said of it. */
const wholeArea = () =>
  narrow.matches
    ? [0.04, 0.02, 0.96, 0.98]
    : (pretending?.area ?? [
        0.27 - 0.02 * scene.apart,
        0.12 + 0.08 * scene.apart,
        0.85,
        0.83 + 0.05 * scene.apart,
      ]);
const partArea = () => (narrow.matches ? [0.08, 0.08, 0.92, 0.92] : [0.04, 0.1, 0.56, 0.8]);
/** How the camera and the rest of the pieces are while a part is seen, or on the way to it. */
function aloneNow() {
  const { near, swap, part, former } = scene,
    now = part ?? former;
  if (!near || !now || scene.drawing.made !== `${modelNow()}|`) return {};
  const mix = (a, b, k) => a + (b - a) * k,
    area = partArea(),
    placeOfPart = (key) => {
      const { at, half } = scene.drawing.bounds(seenWith(key));
      return [...at, ...half, scene.drawing.farFrom(half, area)];
    },
    to = placeOfPart(now),
    from = part && former ? placeOfPart(former) : to,
    [x, y, z, w, h, d, far] = to.map((v, i) => mix(from[i], v, swap)),
    // One fades out before the other one is halfway in: two at once would only be a tangle.
    leaves = Solids.smooth(0, 0.6, swap),
    comes = 1 - Solids.smooth(0.45, 1, swap),
    names = new Set(seenWith(now)),
    before = new Set(part && former ? seenWith(former) : seenWith(now));
  return {
    area: wholeArea().map((v, i) => mix(v, area[i], near)),
    zoom: { at: [x, y, z], half: [w, h, d], far, k: near },
    gone: ({ rides, aside }) => {
      if (aside && now !== "board") return near;
      if (names.has(rides)) return before.has(rides) ? 0 : comes;
      return before.has(rides) ? leaves : near;
    },
    opened: { key: now, k: scene.opened },
    acts: { ...act.slides, open: scene.opened },
    bits: act.bits ?? undefined,
  };
}
function draw() {
  if (!scene.drawing || !S.config) return;
  const { yaw, pitch, ghost, apart, hot, focus, halted } = scene,
    bits = halted ? () => [] : undefined;
  drawUps(scene.drawing, { yaw, pitch, ghost, apart, hot, focus, bits, area: wholeArea(), ...aloneNow() });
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
            PARTS[key]
              ? el("a", { href: `#/ahora/${key}` }, el("span"), el("b"))
              : el("button", { type: "button", data: { fact: factOf(key) } }, el("span"), el("b")),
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
    { box, beside } = pretending ?? {},
    under = reading.offsetTop + reading.offsetHeight + 56 * k,
    left = parseFloat(getComputedStyle(reading).left),
    gutter = { left, right: beside ? box.offsetWidth + 28 * k : left },
    vitals = $("vitals"), // hidden, it takes no place
    top = { left: under, right: beside ? under : Math.max(70, vitals.offsetHeight / k + 70) * k };
  for (const side of ["left", "right"]) {
    const items = [...callouts.children]
      .filter((item) => item.className.includes(side))
      .map((item) => {
        const [x, y] = scene.drawing.project(pinNow(item.dataset.part));
        return { item, x: x * W, y: y * H };
      })
      .sort((a, b) => a.y - b.y);
    const room = 66 * k,
      last = H - (box && !beside ? box.offsetHeight + 44 * k : beside ? 60 * k : 104 * k);
    let from = top[side];
    // In a low window some do not fit: better without them than over what is said.
    const fit = Math.max(Math.floor((last - from) / room) + 1, 0);
    for (const [i, { item }] of items.entries()) {
      const hides = i >= fit;
      item.classList.toggle("unfit", hides);
      leaders.querySelector(`[data-part="${item.dataset.part}"]`).classList.toggle("unfit", hides);
    }
    items.splice(fit);
    items.forEach((it, i) => {
      it.at = Math.min(Math.max(it.y, from), last - (items.length - 1 - i) * room);
      from = it.at + room;
    });
    for (const { item, x, y, at } of items) {
      item.style.top = `${at}px`;
      item.style[side] = `${gutter[side]}px`;
      const width = item.firstChild.offsetWidth,
        start = side === "left" ? gutter.left + width + 14 * k : W - gutter.right - width - 14 * k,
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
/** Where a part is now. */
function pinNow(key) {
  const { pin, rides } = scene.pins.get(key),
    moved = rides && scene.apart ? Ups.apart(rides, scene.apart) : [0, 0, 0];
  return pin.map((v, i) => v + moved[i]);
}
const isSeen = (key) => isInSight(pinNow(key), 6, key);
/** Whether nothing is in front of a place, but for a few millimetres or the part `key` itself. */
function isInSight(place, spare = 2, key) {
  const eye = scene.drawing.eye(),
    way = place.map((v, i) => v - eye[i]),
    far = Math.hypot(...way);
  const hit = scene.drawing.hit(
    way.map((v) => v / far),
    scene.ghost > 0.5,
  );
  return !hit || (key && hit.piece.key === key) || hit.distance > far - spare;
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
/** Goes somewhere little by little, by the shortest way around. */
function settle({ yaw, pitch, ghost, apart = 0, ...rest }, ms = apart !== scene.apart ? 1700 : 900) {
  const { near, swap, opened } = scene,
    from = { yaw: scene.yaw, pitch: scene.pitch, ghost: scene.ghost, apart: scene.apart, near, swap, opened },
    turn = ((((yaw - from.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI,
    to = { near, swap, opened, ...rest, yaw: from.yaw + turn, pitch, ghost, apart };
  if (!motionOn()) {
    Object.assign(scene, to, { goal: null });
    arrive();
    redraw();
    return;
  }
  scene.goal = { from, to, at: performance.now(), ms };
  wake();
}
/** The camera goes to a part and the rest goes away, or everything comes back. */
function goToPart(key) {
  if (!key && !scene.part) return;
  const opens = !!key && !PARTS[key].solid;
  Object.assign(scene, { former: scene.part, part: key, held: false, wantsOpen: false, opensNext: opens });
  renderCover(); // first: without motion, it is drawn at once
  if (key) {
    const [yaw, pitch] = PARTS[key].look;
    if (scene.former) scene.swap = 0;
    settle({ yaw, pitch, ghost: 1, near: 1, swap: 1, opened: 0 }, 1300);
  } else settle({ ...VIEWS[scene.view], near: 0, opened: 0 }, 1100);
}
/** Lets see what the part has within, or covers it again. */
function openCover(opens) {
  scene.wantsOpen = opens;
  renderCover();
  const { yaw, pitch, ghost, apart } = scene.goal?.to ?? scene;
  settle({ yaw, pitch, ghost, apart, ...scene.goal?.to, opened: opens ? 1 : 0 }, 1100);
}
function renderCover() {
  const button = $("open-part");
  button.setAttribute("aria-pressed", scene.wantsOpen);
  setText(button, scene.wantsOpen ? L("Cerrar", "Close it") : L("Ver el interior", "See what is inside"));
  const tags = scene.part ? PARTS[scene.part].tags : [];
  $("tags").replaceChildren(
    ...tags.map(([name, , key]) =>
      el("li", {}, key ? el("a", { href: `#/ahora/${key}` }, name) : el("span", {}, name)),
    ),
  );
}
/** The names of what a part has within follow it as it turns. */
function placeTags() {
  const box = $("tags"),
    shows =
      scene.part && scene.near > 0.95 && scene.swap > 0.95 && (PARTS[scene.part].solid || scene.opened > 0.6);
  box.toggleAttribute("data-on", !!shows);
  if (!shows) return;
  const { clientWidth: W, clientHeight: H } = view,
    middle = (partArea()[0] + partArea()[2]) / 2;
  const all = PARTS[scene.part].tags.map(([, place], i) => {
    const [x, y] = scene.drawing.project(place),
      node = box.children[i],
      tall = node.firstElementChild.offsetHeight + 4 * rem();
    return {
      node,
      tall,
      x: x * W,
      y: y * H,
      side: x < middle ? "left" : "right",
      shows: isInSight(place, 10),
    };
  });
  // From the top down, without one over another.
  const free = { left: -Infinity, right: -Infinity };
  for (const { node, tall, x, y, side, shows } of all.sort((a, b) => a.y - b.y)) {
    const at = Math.max(y, free[side] + tall / 2);
    free[side] = at + tall / 2;
    node.className = side;
    node.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    node.style.setProperty("--down", `${(at - y).toFixed(1)}px`);
    node.style.setProperty("--room", `${((side === "left" ? x : W - x) - 16 * rem()).toFixed(0)}px`);
    node.toggleAttribute("data-behind", !shows);
  }
}
function move(now) {
  const { from, to, at, ms } = scene.goal,
    part = Math.min((now - at) / ms, 1),
    k = eased(part);
  for (const name of ["yaw", "pitch", "near", "swap", "opened"])
    scene[name] = from[name] + (to[name] - from[name]) * k;
  scene.apart = from.apart + (to.apart - from.apart) * part; // each part already starts and stops gently
  // The case can only be seen through once, and before anything moves inside of it.
  const seen = Math.min(part * (from.apart === to.apart ? 1 : 2.5), 1),
    late = from.apart > to.apart ? Math.max(part * 2.5 - 1.5, 0) : seen;
  scene.ghost = from.ghost + (to.ghost - from.ghost) * eased(late);
  if (now - at < ms) return;
  scene.goal = null;
  arrive();
}
/** The camera is where it was going. */
function arrive() {
  if (!scene.opensNext) return;
  scene.opensNext = false;
  openCover(true);
}
function show(name) {
  scene.view = name;
  mark($("views"), "view", name);
  setText($("view-note"), VIEWS[name].note);
  $("ahora").toggleAttribute("data-diagram", name === "diagram");
  $("diagram").toggleAttribute("hidden", name !== "diagram");
  if (S.config) renderDiagram();
  renderCallouts();
  settle(VIEWS[name]);
}
/** Whether the plan takes the place of the drawing, and there is nothing to draw. */
const isPlan = () => scene.view === "diagram" && !scene.near && !scene.goal;
onPick($("views"), "view", show);

let drag = null;
view.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, y: e.clientY, yaw: scene.yaw, pitch: scene.pitch, moved: false };
  view.setPointerCapture(e.pointerId);
  if (scene.goal) {
    const { yaw, pitch, ...rest } = scene.goal.to; // the hand decides from where it is seen
    Object.assign(scene, rest, { goal: null });
  }
  scene.held = true;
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
  if (!key || key === scene.part) return;
  if (PARTS[key] && scene.ghost > 0.5) location.hash = `#/ahora/${key}`;
  else openFact(factOf(key));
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
  scene.held = true;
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
  if (scene.near) placeTags();
  if (!scene.part) placeCallouts();
}

/* ---------- one clock for what moves ---------- */
// It stops when nobody is looking: what watches the electricity should not waste it.
let awake = false,
  lastFrame = 0,
  onScreen = true;
const watching = () =>
  (motionOn() || pretending?.playing) && looking() && onScreen && !$("ahora").hidden && !isPlan();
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
  const before = sparkTime,
    passed = Math.min(now - lastFrame, 200) / 1000;
  sparkTime += passed * hurry();
  lastFrame = now;
  if (pretending) pretending.step(passed);
  else if (scene.focus) {
    // It was left: the camera steps back.
    scene.focus.near *= Math.exp(-passed * 4);
    if (scene.focus.near < 0.004) scene.focus = null;
  }
  if (scene.goal) {
    move(now);
    redraw();
    requestAnimationFrame(frame);
  } else if (pretending?.playing) {
    redraw();
    requestAnimationFrame(frame);
  } else {
    // A part shows itself from every side, until somebody takes it.
    if (scene.part && !scene.held && !scene.hot) scene.yaw += (sparkTime - before) * 0.09;
    if (scene.part || pretending) redraw();
    else draw();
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
    // This browser cannot draw it in three dimensions: there is still the plan.
    view.hidden = true;
    leaders.setAttribute("hidden", "");
    $("views").hidden = true;
    show("diagram");
    return;
  }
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
/** The first time, it turns from its outlets to its front. */
let entered3d = false;
function enterScene() {
  if (entered3d || !scene.drawing) return;
  entered3d = true;
  setText($("view-note"), VIEWS[scene.view].note);
  if (motionOn()) Object.assign(scene, { yaw: Math.PI + 2.1, pitch: 0.38 });
  settle(VIEWS[scene.view], 1700);
  (window.requestIdleCallback ?? setTimeout)(() => scene.drawing.warm());
  redraw();
}
