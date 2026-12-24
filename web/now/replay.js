/* ---------- an outage again, in three dimensions ---------- */
// The black box over the drawing: the page believes for a while that it is that moment. What happens in thousandths of a second
// goes scene by scene, and what the battery did after that, reading by reading.
/** Outages that anybody can see: the one that was recorded with a spent battery, and one made up with a healthy one. */
const SAMPLES = {
  agotada: {
    name: L("Batería agotada", "Spent battery"),
    told: L(
      "Es un corte de verdad: el que grabamos el 23-12-2026 en un NEO 850, con un monitor enchufado y la batería gastada.",
      "It is a real outage: the one that we recorded on 23-12-2026 on a NEO 850, with a monitor plugged in and its battery worn out.",
    ),
    points: [
      ...[-12, -10.5, -9, -7.5, -6, -4.5, -3, -1.5].map((s) => [s * 1000, 228, 228, 0, 13.7]),
      [0, 0, 220, 0, 13.6],
      [3500, 0, 220, 0, 10.3],
      [7000, 0, 0, 0, 10.3],
      [9000, 0, 0, 0, 10.3],
    ],
  },
  sana: {
    name: L("Batería sana", "Healthy battery"),
    told: L(
      "Es un ejemplo armado, para ver cómo tendría que ser: un corte de un minuto con una batería nueva y 200 W.",
      "It is a made-up example, to see how it should be: an outage of one minute with a new battery and 200 W.",
    ),
    points: [
      ...[-12, -10, -8, -6, -4, -2].map((s) => [s * 1000, 206, 206, 11, 13.7]),
      ...Array.from({ length: 31 }, (_, i) => [
        i * 2000,
        0,
        220,
        9,
        12.6 - 0.35 * (1 - Math.exp(-i / 5)) - i * 0.006,
      ]),
      ...Array.from({ length: 5 }, (_, i) => [62000 + i * 2000, 216, 216, 10, 13.2 + i * 0.08]),
    ],
  },
};
const LEAD = 8000, // what is seen before the cut, in milliseconds
  LONGEST = 9e5; // the most that is brought of one
const replay = {
  on: null,
  points: [],
  scenes: [],
  nth: 0,
  at: 0,
  into: 0,
  playing: false,
  begun: 0,
  view: "front",
};
Object.assign(VIEWS, {
  replay: {
    yaw: -0.98,
    pitch: 0.4,
    ghost: 1,
    apart: 1,
    left: ["mosfets", "battery", "transformer"],
    right: ["relays", "outlets", "wall", "buzzer"],
    note: "",
  },
});
/** Where the camera looks at for each part, with everything taken apart. */
const AIMS = {
  wall: { yaw: -0.62, pitch: 0.3, at: [40, 50, 280], near: 0.42 },
  relays: { yaw: -0.86, pitch: 0.46, at: [58, 190, 200], near: 0.62 },
  mosfets: { yaw: -1.35, pitch: 0.36, at: [0, 170, 190], near: 0.55 },
  battery: { yaw: -1.3, pitch: 0.3, at: [34, 60, 60], near: 0.45 },
  outlets: { yaw: -0.5, pitch: 0.26, at: [58, 70, 282], near: 0.5 },
};
/** The last thing that was read at a moment, with the volts of the battery, which not every answer brings. */
function readAt(points, ms) {
  const before = points.filter(([t]) => t <= ms),
    [, input, output, load] = before.at(-1) ?? points[0],
    volts = before.findLast((p) => p[4] != null)?.[4] ?? points.find((p) => p[4] != null)?.[4] ?? null;
  return { input, output, load, volts };
}
/**
 * What happened, scene by scene. Each one stands still at a moment for some seconds, or goes from one moment to another in them.
 * `points`: `[ms from the cut, input, output, load, battery]`.
 */
function scenesOf(points) {
  const first = points.find((p) => p[1] < 50);
  if (!first) return [];
  const [cut] = first,
    before = points.filter((p) => p[0] < cut).at(-1),
    dead = points.find((p) => p[0] >= cut && p[2] < 50 && p[1] < 50),
    back = points.find((p) => p[0] > cut && p[1] >= 50),
    last = points.at(-1)[0],
    ends = Math.min(dead?.[0] ?? Infinity, back?.[0] ?? Infinity, last),
    held = duration(ends - cut);
  return [
    before && {
      from: Math.max(cut - LEAD, points[0][0]),
      to: cut - 1,
      lasts: 5,
      hot: "wall",
      short: L("Con luz", "With power"),
      title: L("Todo en calma", "All quiet"),
      text: ({ input, output }) => {
        const helped = output - input >= 10;
        return L(
          `Entran ${fmtV(input)} ${helped ? `y el UPS los sube a ${fmtV(output)}` : "y pasan derecho a tus equipos"}. La batería espera, con el cargador puesto.`,
          `${fmtV(input)} come in ${helped ? `and the UPS raises them to ${fmtV(output)}` : "and go straight to your devices"}. The battery waits, with the charger on.`,
        );
      },
    },
    {
      from: cut,
      to: cut,
      lasts: 4.5,
      hot: "wall",
      still: true,
      short: L("El corte", "The cut"),
      title: L("Se corta la luz", "The power goes out"),
      text: L(
        "La entrada cae a 0 V. El microcontrolador lo nota enseguida. Lo que sigue pasa en 2 a 4 milésimas, según el manual: acá, en cámara lenta.",
        "The input falls to 0 V. The microcontroller notices at once. What comes next happens in 2 to 4 thousandths of a second, according to the manual: here, in slow motion.",
      ),
    },
    {
      from: cut,
      to: cut,
      lasts: 5,
      hot: "relays",
      still: true,
      short: L("Los relés", "The relays"),
      title: L("Clic: los relés sueltan la red", "Click: the relays let go of the mains"),
      text: L(
        "El UPS se separa de la calle. Así, lo que genere va a tus equipos y no se escapa por el enchufe, donde podría haber alguien arreglando la línea.",
        "The UPS separates from the street. That way, what it makes goes to your devices and does not escape through the plug, where somebody could be repairing the line.",
      ),
    },
    {
      from: cut,
      to: cut,
      lasts: 5,
      hot: "mosfets",
      short: L("Los transistores", "The transistors"),
      title: L("Los transistores arman los 220 V", "The transistors make the 220 V"),
      text: L(
        "Dan vuelta la corriente de la batería 50 veces por segundo y el transformador la eleva. Para tus equipos, no pasó nada.",
        "They flip the current of the battery 50 times per second and the transformer raises it. For your devices, nothing happened.",
      ),
    },
    {
      from: cut,
      to: ends,
      lasts: Math.min(Math.max((ends - cut) / 1000, 6), 14),
      hot: "battery",
      short: L("A batería", "On battery"),
      title: L("La batería, sola", "The battery, alone"),
      text: ({ volts }, at) =>
        L(
          `Van ${duration(at - cut)}. Da ${fmtV1(volts)}${volts < 10.8 ? ": se está hundiendo" : volts < 11.6 ? ", y va cayendo" : ", y se sostiene"}.`,
          `${duration(at - cut)} so far. It gives ${fmtV1(volts)}${volts < 10.8 ? ": it is sinking" : volts < 11.6 ? ", and falling" : ", and it holds"}.`,
        ),
    },
    dead && {
      from: dead[0],
      to: dead[0],
      lasts: 5.5,
      hot: "outlets",
      still: true,
      short: L("Se apaga", "It turns off"),
      title: L("Las tomas quedan sin tensión", "The outlets are left without voltage"),
      text: L(
        `La batería no dio más: aguantó ${held}. Lo que estaba en las tomas negras se apagó de golpe.`,
        `The battery could not give any more: it held for ${held}. What was in the black outlets turned off suddenly.`,
      ),
    },
    !dead &&
      !back && {
        from: last,
        to: last,
        lasts: 5.5,
        hot: "outlets",
        still: true,
        short: L("Se apaga la PC", "The PC turns off"),
        title: L("Acá se apaga la PC", "Here the PC turns off"),
        text: L(
          `Es lo último que VoltScope llegó a leer: ${held} después del corte.`,
          `It is the last thing that VoltScope could read: ${held} into the outage.`,
        ),
      },
    back && {
      from: back[0],
      to: Math.min(back[0] + 9000, last),
      lasts: 6,
      hot: "relays",
      short: L("Vuelve", "It is back"),
      title: L("Vuelve la luz", "The power is back"),
      text: L(
        `Entran ${fmtV(back[1])}. Otro clic: los relés conectan la red, y el cargador empieza a devolverle a la batería lo que gastó.`,
        `${fmtV(back[1])} come in. Another click: the relays connect the mains, and the charger begins to give the battery back what it used.`,
      ),
    },
  ].filter(Boolean);
}
/** The page as it was at that moment, or nothing if nothing is played again. */
function replayed(live) {
  if (!replay.on || !replay.scenes.length) return null;
  const { input, output, load, volts } = readAt(replay.points, replay.at),
    going = (kind) => ({ kind, start: replay.begun, end: null, worst: null, held: null, curve: [] }),
    by = output - input;
  return {
    ...live,
    connected: true,
    reading: { input, fault: input, output, load, hertz: 50, bits: input < 50 ? 136 : 8 },
    volts,
    open:
      input < 50
        ? [going("outage")]
        : output >= 50 && Math.abs(by) >= 10
          ? [going(by > 0 ? "boost" : "trim")]
          : [],
  };
}

/** What can be played: the ones of this UPS whose readings are kept, and the two that come with it. */
const ownCuts = () =>
  allEvents().filter((e) => e.kind === "outage" && !isGoing(e) && isKept(e.start, e.kind));
async function pointsOf(which) {
  if (SAMPLES[which]) return SAMPLES[which].points;
  const start = Number(which),
    event = ownCuts().find((e) => e.start === start);
  if (!event) return null;
  const until = Math.min((event.end ?? event.start + seenOf(event)) + 12000, event.start + LONGEST),
    read = await ask(`/detail?from=${start - 13000}&to=${Math.round(until)}`);
  if (!read?.some((p) => p[1] < 50)) return null;
  const cut = read.find((p) => p[1] < 50)[0];
  return read.map(([t, ...rest]) => [t - cut, ...rest]);
}
async function showReplay(which) {
  if (which == null || !scene.drawing || isOpen("outage")) {
    if (replay.on) leaveReplay();
    return;
  }
  const own = ownCuts(),
    asked = which || (own.length ? `${own[0].start}` : "agotada");
  if (replay.on === asked) return;
  const points = (await pointsOf(asked)) ?? SAMPLES.agotada.points;
  if (page !== "ahora" || !location.hash.startsWith("#/ahora/repetir")) return;
  const chosen = SAMPLES[asked] || own.some((e) => `${e.start}` === asked) ? asked : "agotada";
  if (!replay.on) {
    replay.view = scene.view;
    scrollTo({ top: 0, behavior: "instant" });
  }
  Object.assign(replay, { on: chosen, points, scenes: scenesOf(points), begun: Date.now() });
  $("ahora").toggleAttribute("data-replay", true);
  $("replay").hidden = false;
  $("replay-which").replaceChildren(
    ...[
      ...own.slice(0, 2).map((e) => [`${e.start}`, when(e.start)]),
      ...Object.entries(SAMPLES).map(([id, { name }]) => [id, name]),
    ].map(([id, name]) =>
      el("a", { href: `#/ahora/repetir/${id}`, "aria-current": id === chosen ? "true" : null }, name),
    ),
  );
  $("replay-which").querySelector("[aria-current]").scrollIntoView({ block: "nearest", inline: "center" });
  setText(
    $("replay-told"),
    SAMPLES[chosen]?.told ??
      L(
        "Es un corte tuyo: cada número es el que VoltScope leyó en ese momento.",
        "It is one of yours: each figure is the one that VoltScope read at that moment.",
      ),
  );
  $("replay-scenes").replaceChildren(
    ...replay.scenes.map(({ short }, i) =>
      el("li", {}, el("button", { type: "button", data: { nth: i } }, el("i"), el("span", {}, short))),
    ),
  );
  scene.view = "replay";
  Object.assign(scene, { held: false, focus: { at: [38, 98, 143], near: 0 } });
  drawReplayLines();
  settle(VIEWS.replay, 1500);
  playFrom(0);
}
function leaveReplay() {
  Object.assign(replay, { on: null, playing: false });
  S.now = S.live;
  $("ahora").toggleAttribute("data-replay", false);
  $("replay").hidden = true;
  scene.halted = false;
  if (!motionOn()) scene.focus = null;
  choose(null);
  show(replay.view);
  render();
}
/** Goes on from a scene. Without motion, one goes from scene to scene by hand. */
function playFrom(nth) {
  Object.assign(replay, { nth, into: 0, playing: motionOn() });
  tellScene();
  wake();
}
function tellScene() {
  const { scenes, nth } = replay,
    now = scenes[nth];
  replay.at = now.from + (now.to - now.from) * Math.min(replay.into / now.lasts, 1);
  S.now = replayed(S.live);
  scene.halted = !!now.still;
  if (scene.hot !== now.hot) choose(now.hot);
  $("replay-play").replaceChildren(
    icon(replay.playing ? "pause" : "play"),
    replay.playing
      ? L("Pausa", "Pause")
      : nth === scenes.length - 1 && replay.into >= now.lasts
        ? L("De nuevo", "Again")
        : L("Seguir", "Go on"),
  );
  [...$("replay-scenes").children].forEach((item, i) => {
    item.firstChild.toggleAttribute("aria-current", i === nth);
    item.style.setProperty("--done", i < nth ? 1 : i > nth ? 0 : Math.min(replay.into / now.lasts, 1));
  });
  $("replay-head").setAttribute("transform", `translate(${replay.X(replay.at)} 0)`);
  renderNow();
}
/** What the page says of it, in the place of what is going on now. */
function sceneSaid() {
  const { title, text } = replay.scenes[replay.nth];
  return {
    title,
    more: typeof text === "function" ? text(readAt(replay.points, replay.at), replay.at) : text,
  };
}
/** One picture of it: the time goes by, and the camera goes to what is told. */
function stepReplay(seconds) {
  const now = replay.scenes[replay.nth],
    look = AIMS[now.hot];
  if (S.live.open.some((e) => e.kind === "outage")) {
    location.hash = "#/ahora"; // there is one now: that is what matters
    return;
  }
  if (replay.playing) {
    replay.into += seconds;
    if (replay.into >= now.lasts) {
      if (replay.nth < replay.scenes.length - 1) Object.assign(replay, { nth: replay.nth + 1, into: 0 });
      else Object.assign(replay, { playing: false, into: now.lasts });
    }
    tellScene();
  }
  if (scene.goal) return;
  const k = motionOn() ? 1 - Math.exp(-seconds * 1.9) : 1,
    go = (from, to) => from + (to - from) * k;
  if (!scene.held) {
    scene.yaw = go(scene.yaw, look.yaw);
    scene.pitch = go(scene.pitch, look.pitch);
  }
  scene.focus = {
    at: scene.focus.at.map((v, i) => go(v, look.at[i])),
    near: go(scene.focus.near, look.near),
  };
}
/** The two lines of the foot: the voltage that came in and out, and the one of the battery. */
function drawReplayLines() {
  const { points } = replay,
    [first, last] = [points[0][0], points.at(-1)[0]],
    [W, H] = [1000, 96],
    X = (t) => 4 + ((t - first) / Math.max(last - first, 1)) * (W - 8),
    stair = (value, Y) =>
      points
        .map((p) => [X(p[0]), value(p)])
        .filter(([, v]) => v != null)
        .map(([x, v], i) =>
          i ? `H${x.toFixed(1)}V${Y(v).toFixed(1)}` : `M${x.toFixed(1)} ${Y(v).toFixed(1)}`,
        )
        .join("") + `H${X(last)}`,
    mains = (v) => 40 - (v / 240) * 32,
    cell = (v) => 90 - ((Math.min(Math.max(v, 9.5), 14) - 9.5) / 4.5) * 34;
  replay.X = X;
  $("replay-lines").replaceChildren(
    svg("path", { class: "mains", d: stair((p) => p[1], mains) }),
    svg("path", { class: "given", d: stair((p) => p[2], mains) }),
    svg("path", { class: "cell-line", d: stair((p) => p[4], cell) }),
    svg(
      "g",
      { id: "replay-head", transform: `translate(${X(first)} 0)` },
      svg("path", { d: `M0 2V${H - 2}` }),
    ),
  );
}
$("replay-play").addEventListener("click", () => {
  const { nth, scenes, into, playing } = replay;
  if (!playing && nth === scenes.length - 1 && into >= scenes[nth].lasts) {
    playFrom(0);
    return;
  }
  replay.playing = !playing;
  tellScene();
  wake();
});
$("replay-scenes").addEventListener("click", (e) => {
  const nth = e.target.closest("button")?.dataset.nth;
  if (nth != null) playFrom(Number(nth));
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && replay.on && !document.querySelector("dialog[open]")) location.hash = "#/ahora";
});
