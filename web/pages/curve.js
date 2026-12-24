/* ---------- how the UPS corrects ---------- */
// What came out for each voltage that came in, since VoltScope measures. Nobody publishes where this UPS changes its
// step: here it can be seen. Two rules, one over the other: a straight line is a voltage that went through as it came, and a
// slanted one, a voltage that the UPS moved.
let curveCells = [],
  curveFor = "",
  curveAsked = null; // the voltage that is pointed at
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
      `Por debajo de ${both[0]} V siempre la subió, y por encima de ${both[1]} V siempre la dejó pasar. Entre medio depende de dónde venga: espera a estar seguro antes de cambiar, para no hacerlo a cada rato.`,
      `Below ${both[0]} V it always raised it, and above ${both[1]} V it always let it through. In between it depends on where it comes from: it waits to be sure before changing, so as not to do it all the time.`,
    );
  if (both)
    return L(
      `Con ${both[1]} V o menos la subió, y con ${both[0]} V o más la dejó pasar.`,
      `With ${both[1]} V or less it raised it, and with ${both[0]} V or more it let it through.`,
    );
  if (raised.length)
    return L(
      "Hasta ahora siempre la estuvo subiendo. Cuando la deje pasar, se va a ver acá en qué tensión cambia.",
      "So far it has always been raising it. When it lets it through, the voltage where it changes will show here.",
    );
  return straight.length
    ? L(
        "Hasta ahora siempre la dejó pasar como venía. Cuando la suba, se va a ver acá en qué tensión empieza.",
        "So far it has always let it through as it came. When it raises it, the voltage where it begins will show here.",
      )
    : L("Se va a ir dibujando con cada lectura.", "It will draw itself with each reading.");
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
function renderCurve() {
  const box = $("ups-curve"),
    r = fresh(),
    now = r?.output >= 50 && r.input >= UPS_LOW ? [r.input, r.output] : null,
    wanted = JSON.stringify([curveCells, now, S.config.low, S.config.high, curveAsked, innerWidth < 700]);
  if (wanted === curveFor) return;
  curveFor = wanted;
  const cells = curveCells.filter(([, output, times]) => times >= RARE && output >= 50),
    lines = bundlesOf(cells),
    seen = curveAsked == null ? null : lines.findLast(([input]) => input === curveAsked),
    lowers = lines.some((one) => doesOf(one) === "down");
  setText(
    $("ups-curve-note"),
    seen
      ? L(
          `Con ${seen[0]} V de entrada salieron ${seen[1]} V: ${{ up: "la subió", down: "la bajó", same: "pasó igual" }[doesOf(seen)]}. Se vio ${count(seen[2], "vez", "veces")}.`,
          `With ${seen[0]} V in, ${seen[1]} V went out: ${{ up: "it raised it", down: "it lowered it", same: "it went through" }[doesOf(seen)]}. Seen ${count(seen[2], "time", "times")}.`,
        )
      : curveSaid(stepsOf(cells)),
  );
  const volts = [...cells.flatMap(([a, b]) => [a, b]), ...(now ?? []), 190, 250],
    least = Math.floor((Math.min(...volts) - 2) / 10) * 10,
    most = Math.ceil((Math.max(...volts) + 2) / 10) * 10,
    [W, H] = innerWidth < 700 ? [440, 400] : [1000, 400],
    [up, down] = [92, H - 92],
    X = (v) => 26 + ((v - least) / (most - least)) * (W - 52),
    way = ([input, output]) => {
      const [a, b] = [X(input), X(output)];
      return `M${a.toFixed(1)} ${up}C${a.toFixed(1)} ${up + 90} ${b.toFixed(1)} ${down - 90} ${b.toFixed(1)} ${down}`;
    },
    text = (x, y, said, more = {}) => svg("text", { x, y, ...more }, said),
    often = Math.max(...lines.map(([, , n]) => n), 1),
    { low, high } = S.config,
    every = W < 700 ? 20 : 10,
    marks = [];
  for (let v = least; v <= most; v += every) marks.push(v);
  /** One of the two rules, with its marks to the side that is free. */
  const rule = (y, side) => [
    svg("line", { class: "rule", x1: X(least), x2: X(most), y1: y, y2: y }),
    marks.map((v) => [
      svg("line", { class: "tick", x1: X(v), x2: X(v), y1: y, y2: y + side * 9 }),
      text(X(v), y + side * 24 + 4, `${v}`, { "text-anchor": "middle" }),
    ]),
  ];
  box.replaceChildren(
    svg(
      "svg",
      {
        viewBox: `0 0 ${W} ${H}`,
        role: "img",
        "aria-label": L("Lo que sale según lo que entra", "What goes out for what comes in"),
      },
      svg("rect", { class: "band", x: X(low), width: X(high) - X(low), y: up, height: down - up }),
      text(X(high) - 8, up + 22, L("lo normal", "the normal"), { class: "band-name", "text-anchor": "end" }),
      rule(up, -1),
      rule(down, 1),
      text(X(least), 26, L("Lo que entra de la pared", "What comes in from the wall"), {
        class: "rule-name",
      }),
      text(X(least), H - 14, L("Lo que sale a tus equipos", "What goes out to your devices"), {
        class: "rule-name",
      }),
      // Lowering it is in the manuals of others: it is drawn as what has not been seen.
      lowers
        ? null
        : [
            svg("path", { class: "guess", d: way([246, 214]) }),
            text(X(246), 46, L("sin ver todavía", "not seen yet"), {
              "text-anchor": "end",
              class: "guess-name",
            }),
          ],
      lines.map((one) =>
        svg("path", {
          class: `went ${doesOf(one)}${seen === one ? " chosen" : seen ? " rest" : ""}`,
          d: way(one),
          "stroke-width": (1.4 + 7 * Math.sqrt(one[2] / often)).toFixed(1),
        }),
      ),
      now
        ? [
            svg("path", { class: "now", d: way(now) }),
            [
              [now[0], up, -1],
              [now[1], down, 1],
            ].map(([v, y, side]) => [
              svg("circle", { class: "now-end", cx: X(v), cy: y, r: 7 }),
              svg("rect", {
                class: "now-plate",
                x: X(v) - 34,
                y: y + side * 40 - 14,
                width: 68,
                height: 28,
                rx: 5,
              }),
              text(X(v), y + side * 40 + 6, `${v} V`, { class: "now-name", "text-anchor": "middle" }),
            ]),
          ]
        : null,
    ),
  );
}
/** The voltage nearest to the mouse or the finger, on the rule of the top. */
$("ups-curve").addEventListener("pointermove", (e) => {
  const drawing = $("ups-curve").firstElementChild,
    lines = curveCells.filter(([, output, times]) => times >= RARE && output >= 50);
  if (!drawing || !lines.length) return;
  const { left, width, top, height } = drawing.getBoundingClientRect(),
    x = (e.clientX - left) / width,
    k = Math.min(Math.max((e.clientY - top) / height, 0.23), 0.77),
    volts = [...lines.flatMap(([a, b]) => [a, b]), 190, 250],
    least = Math.floor((Math.min(...volts) - 2) / 10) * 10,
    most = Math.ceil((Math.max(...volts) + 2) / 10) * 10,
    v = least + x * (most - least),
    down = Solids.smooth(0, 1, (k - 0.23) / 0.54);
  const nearest = lines.reduce((a, b) => {
    const far = ([input, output]) => Math.abs(input + (output - input) * down - v);
    return far(b) < far(a) ? b : a;
  });
  curveAsked = nearest[0];
  renderCurve();
});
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
