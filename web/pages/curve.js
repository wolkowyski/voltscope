/* ---------- how the UPS corrects ---------- */
// What came out for each voltage that came in, since VoltScope measures. Nobody publishes where this UPS changes its
// step: here it can be seen. Two rules, one over the other: a straight line is a voltage that went through as it came, and a
// slanted one, a voltage that the UPS moved.
let curveCells = [],
  curveFor = "",
  curveAsked = null; // the name of the line that is pointed at
const RARE = 3; // fewer times than this is a reading in the middle of a change
/** What it did with a voltage: raise it, lower it or let it through. */
const doesOf = ([input, output]) => (output - input >= 10 ? "up" : input - output >= 10 ? "down" : "same");
/** Where it raises the voltage and where it lets it through, or null while one of the two has not been seen. */
function stepsOf(cells) {
  const known = cells.filter(([, , times]) => times >= RARE),
    inputsOf = (does) => known.filter((cell) => doesOf(cell) === does).map(([input]) => input),
    [raised, straight] = ["up", "same"].map(inputsOf);
  if (!raised.length || !straight.length) return { raised, straight, both: null };
  return { raised, straight, both: [Math.min(...straight), Math.max(...raised)] };
}
async function bringCurve() {
  curveCells = (await ask("/curve")) ?? curveCells;
}
function curveSaid({ raised, straight, both }) {
  if (both && both[0] <= both[1])
    return L(
      `Por debajo de ${both[0]} V siempre la elevó, y por encima de ${both[1]} V siempre la dejó pasar. Entre ambos valores depende del estado anterior: el UPS espera un cambio claro antes de conmutar.`,
      `Below ${both[0]} V it always raised it, and above ${both[1]} V it always let it through. In between it depends on the state before: the UPS waits for a clear change before switching.`,
    );
  if (both)
    return L(
      `Con ${both[1]} V o menos la elevó, y con ${both[0]} V o más la dejó pasar.`,
      `With ${both[1]} V or less it raised it, and with ${both[0]} V or more it let it through.`,
    );
  if (raised.length)
    return L(
      "Hasta ahora siempre la elevó. Cuando la deje pasar, aquí se verá en qué tensión cambia.",
      "So far it has always been raising it. When it lets it through, the voltage where it changes will show here.",
    );
  return straight.length
    ? L(
        "Hasta ahora siempre la dejó pasar sin cambios. Cuando la eleve, aquí se verá en qué tensión empieza.",
        "So far it has always let it through as it came. When it raises it, the voltage where it begins will show here.",
      )
    : L("El gráfico se completa con cada lectura.", "It will draw itself with each reading.");
}
/** For each voltage that came in, what most often came out while it did the same thing. */
function bundlesOf(cells) {
  const best = new Map();
  for (const cell of cells) {
    const name = `${cell[0]} ${doesOf(cell)}`,
      one = best.get(name);
    if (!one) best.set(name, [...cell]);
    else {
      const times = one[2] + cell[2];
      if (cell[2] > one[2]) one[1] = cell[1];
      one[2] = times;
    }
  }
  return [...best.values()].sort((a, b) => a[2] - b[2]);
}
/** What each line is known by: the voltage that came in, and what the UPS did with it. */
const lineName = (one) => `${one[0]} ${doesOf(one)}`;
/** What there is to draw, and where each voltage goes: `y`, the heights of the two rules. */
function curveField() {
  const r = fresh(),
    now = r?.output >= 50 && r.input >= UPS_LOW ? [r.input, r.output] : null,
    cells = curveCells.filter(([, output, times]) => times >= RARE && output >= 50),
    volts = [...cells.flatMap(([a, b]) => [a, b]), ...(now ?? []), 190, 250],
    least = Math.floor((Math.min(...volts) - 2) / 10) * 10,
    most = Math.ceil((Math.max(...volts) + 2) / 10) * 10,
    small = innerWidth < 700,
    [W, H] = small ? [440, 400] : [1000, 400],
    x = (v) => 26 + ((v - least) / (most - least)) * (W - 52);
  return { now, cells, lines: bundlesOf(cells), least, most, small, W, H, y: [92, H - 92], x };
}
function renderCurve() {
  const box = $("ups-curve"),
    r = fresh(),
    wanted = JSON.stringify([
      curveCells,
      r && [r.input, r.output],
      S.config.low,
      S.config.high,
      curveAsked,
      innerWidth < 700,
    ]);
  if (wanted === curveFor) return;
  curveFor = wanted;
  const { now, cells, lines, least, most, small, W, H, y, x: X } = curveField(),
    [up, down] = y,
    seen = lines.find((one) => lineName(one) === curveAsked),
    lowers = lines.some((one) => doesOf(one) === "down"),
    all = lines.reduce((sum, [, , times]) => sum + times, 0);
  setText(
    $("ups-curve-note"),
    seen
      ? L(
          `Con ${seen[0]} V de entrada salieron ${seen[1]} V: ${{ up: "la elevó", down: "la redujo", same: "pasó sin cambios" }[doesOf(seen)]}. Se registró ${count(seen[2], "vez", "veces")}, el ${fmtShare(seen[2] / all)} de las lecturas.`,
          `With ${seen[0]} V in, ${seen[1]} V went out: ${{ up: "it raised it", down: "it lowered it", same: "it went through" }[doesOf(seen)]}. Seen ${count(seen[2], "time", "times")}, ${fmtShare(seen[2] / all)} of the readings.`,
        )
      : curveSaid(stepsOf(cells)),
  );
  const way = ([input, output]) => {
      const [a, b] = [X(input), X(output)];
      return `M${a.toFixed(1)} ${up}C${a.toFixed(1)} ${up + 90} ${b.toFixed(1)} ${down - 90} ${b.toFixed(1)} ${down}`;
    },
    text = (x, y, said, more = {}) => svg("text", { x, y, ...more }, said),
    often = Math.max(...lines.map(([, , n]) => n), 1),
    { low, high } = S.config,
    marks = [];
  for (let v = least; v <= most; v += small ? 20 : 10) marks.push(v);
  /** One of the two rules, with its marks to the side that is free. */
  const rule = (y, side) => [
    svg("line", { class: "rule", x1: X(least), x2: X(most), y1: y, y2: y }),
    marks.map((v) => [
      svg("line", { class: "tick", x1: X(v), x2: X(v), y1: y, y2: y + side * 9 }),
      text(X(v), y + side * 24 + 4, `${v}`, { "text-anchor": "middle" }),
    ]),
  ];
  /** A line with a ring and its volts at each end. */
  const ends = (one, kind) =>
    [
      [one[0], up, -1],
      [one[1], down, 1],
    ].map(([v, y, side]) => [
      svg("circle", { class: `end ${kind}`, cx: X(v), cy: y, r: 7 }),
      svg("rect", {
        class: `plate ${kind}`,
        x: X(v) - 34,
        y: y + side * 47 - 14,
        width: 68,
        height: 28,
        rx: 5,
      }),
      text(X(v), y + side * 47 + 6, `${v} V`, { class: "plate-name", "text-anchor": "middle" }),
    ]);
  const drawn = (one, kind) =>
    svg("path", {
      class: `went ${doesOf(one)} ${kind}`,
      d: way(one),
      "stroke-width": (1.2 + 5 * Math.sqrt(one[2] / often)).toFixed(1),
    });
  box.replaceChildren(
    svg(
      "svg",
      {
        viewBox: `0 0 ${W} ${H}`,
        role: "img",
        class: seen ? "asking" : "",
        "aria-label": L("Tensión de salida según la de entrada", "What goes out for what comes in"),
      },
      svg("rect", { class: "band", x: X(low), width: X(high) - X(low), y: up, height: down - up }),
      text(X(high) - 8, up + 22, L("normal", "normal"), { class: "band-name", "text-anchor": "end" }),
      rule(up, -1),
      rule(down, 1),
      text(X(least), 26, L("Entrada, desde la red", "What comes in from the wall"), { class: "rule-name" }),
      text(X(least), H - 14, L("Salida, hacia los equipos", "What goes out to your devices"), {
        class: "rule-name",
      }),
      // Lowering it is in the manuals of others: it is drawn as what has not been seen.
      lowers
        ? null
        : svg(
            "g",
            { class: "guess" },
            svg("path", { d: way([246, 214]) }),
            text(X(246), 46, L("sin registrar todavía", "not seen yet"), { "text-anchor": "end" }),
          ),
      lines.map((one) => drawn(one, "")),
      now ? svg("g", { class: "now" }, svg("path", { d: way(now) }), ends(now, "")) : null,
      seen
        ? svg("g", { class: "chosen" }, drawn(seen, "over"), ends(seen, doesOf(seen)), curveTag(seen, X, y))
        : null,
    ),
  );
}
/** What the UPS did, in the middle of the line that is pointed at. */
function curveTag([input, output, times], x, [up, down]) {
  const by = output - input,
    said = `${Math.abs(by) < 10 ? L("Sin cambios", "No change") : `${signed(by)} V`}, ${count(times, L("vez", "time"), L("veces", "times"))}`,
    wide = 20 + said.length * 8,
    [cx, cy] = [(x(input) + x(output)) / 2, (up + down) / 2];
  return [
    svg("rect", { class: "tag", x: cx - wide / 2, y: cy - 15, width: wide, height: 30, rx: 5 }),
    svg("text", { class: "tag-name", x: cx, y: cy + 5, "text-anchor": "middle" }, said),
  ];
}
/** The line nearest to the mouse or the finger at its height, if it is near one. */
function pointAtCurve(e) {
  const drawing = $("ups-curve").firstElementChild;
  if (!drawing) return;
  const { lines, W, H, y, x } = curveField(),
    { left, width, top, height } = drawing.getBoundingClientRect(),
    [px, py] = [((e.clientX - left) / width) * W, ((e.clientY - top) / height) * H],
    down = Math.min(Math.max((py - y[0]) / (y[1] - y[0]), 0), 1);
  // How far along the line that height is: it leaves and arrives upright.
  let t = down;
  const rise = 90 / (y[1] - y[0]);
  for (let i = 0; i < 6; i++) {
    const at = 3 * t * (1 - t) ** 2 * rise + 3 * t ** 2 * (1 - t) * (1 - rise) + t ** 3,
      slope = 3 * (1 - t) ** 2 * rise + 6 * t * (1 - t) * (1 - 2 * rise) + 3 * t ** 2 * rise;
    t = Math.min(Math.max(t - (at - down) / Math.max(slope, 0.2), 0), 1);
  }
  const over = Solids.smooth(0, 1, t),
    far = ([input, output]) => Math.abs(x(input) + (x(output) - x(input)) * over - px),
    nearest = lines.length && lines.reduce((a, b) => (far(b) < far(a) ? b : a));
  curveAsked = nearest && far(nearest) < W / 24 ? lineName(nearest) : null;
  renderCurve();
}
for (const name of ["pointermove", "pointerdown"]) $("ups-curve").addEventListener(name, pointAtCurve);
$("ups-curve").addEventListener("pointerleave", () => {
  curveAsked = null;
  if (S.config) renderCurve();
});

/* The UPS on its plate, with its measures. */
const PLATE_LINES = [
  [[100, -9, 0], [0, -9, 0], "100 mm"],
  [[110, 0, 0], [110, 140, 0], "140 mm"],
  [[-10, -9, 0], [-10, -9, 278], "278 mm"],
];
$("plate-lines").append(...PLATE_LINES.map(([, , said]) => svg("g", {}, svg("path"), svg("text", {}, said))));
stillOf(
  "plate-view",
  "datos",
  (time) => ({
    yaw: Math.PI + 0.66 + Math.sin(time * 0.3) * 0.12,
    pitch: 0.26,
    ghost: 0,
    bits: () => [],
    area: narrow.matches ? [0.25, 0.05, 0.98, 0.93] : [0.15, 0.05, 0.94, 0.93],
  }),
  (drawing, canvas) => {
    const { clientWidth: W, clientHeight: H } = canvas;
    PLATE_LINES.forEach(([a, b], i) => {
      const [[x1, y1], [x2, y2]] = [a, b].map((p) => drawing.project(p)).map(([x, y]) => [x * W, y * H]),
        [path, name] = $("plate-lines").children[i].children,
        long = Math.hypot(x2 - x1, y2 - y1) || 1,
        [nx, ny] = [((y2 - y1) / long) * 5, ((x1 - x2) / long) * 5];
      path.setAttribute(
        "d",
        `M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}l${2 * nx} ${2 * ny}M${x2 - nx} ${y2 - ny}l${2 * nx} ${2 * ny}`,
      );
      name.setAttribute("x", (x1 + x2) / 2 + (i === 1 ? -10 : i ? 12 : 0));
      name.setAttribute("y", (y1 + y2) / 2 + (i === 1 ? 4 : 20));
      name.setAttribute("text-anchor", i === 1 ? "end" : i ? "start" : "middle");
    });
  },
);
