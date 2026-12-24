/* ---------- which figure the profiles show ---------- */
// The voltage has a drawing of its own, with what comes in, what goes out and the limits. The rest are a line with how far it
// went to each side.
const OF_VOLTS = (volts, i) => volts.slice(i, i + 3); // the lowest, the average and the highest of a stretch
/**
 * `five` and `one` take their figure from a stretch of five minutes and from a reading: `[lowest, middle, highest]`, or nothing if it is
 * not known. `room`: the least that the scale shows. `limits`: `[value, colour, name, which side it goes]`.
 */
const SERIES = {
  volts: { name: L("Tensión", "Voltage"), title: L("Perfil de tensión", "Voltage profile") },
  watts: {
    name: L("Consumo", "Consumption"),
    title: L("Perfil de consumo", "Consumption profile"),
    unit: "W",
    digits: 0,
    room: [0, 100],
    colour: (v) => `fill-${loadTone(v / MOST_W)}`,
    five: (volts) => {
      const all = OF_VOLTS(volts, 8).map((load) => wattsOf(load, volts[6])?.[1]);
      return all.every((v) => v != null) && all;
    },
    one: ([, , out, load]) => {
      const watts = wattsOf(load, out)?.[1];
      return watts != null && [watts, watts, watts];
    },
    limits: [[MOST_W, "outage", L(`${MOST_W} W, máximo del UPS`, `${MOST_W} W, the most of the UPS`), -1.1]],
    said: L("de consumo estimado", "of estimated consumption"),
  },
  battery: {
    name: L("Batería", "Battery"),
    title: L("Tensión de la batería", "Battery voltage"),
    unit: "V",
    digits: 1,
    room: [13, 14.2],
    colour: (v) => (v < 11 ? "outage" : "battery"),
    five: (volts) => volts[14] != null && OF_VOLTS(volts, 14),
    one: ([, , , , battery]) => battery != null && [battery, battery, battery],
    limits: [[10.5, "outage", L("10,5 V, agotada", "10.5 V, empty"), 1]],
    said: L("en la batería", "in the battery"),
  },
  hertz: {
    name: L("Frecuencia", "Frequency"),
    title: L("Frecuencia de la red", "Mains frequency"),
    unit: "Hz",
    digits: 1,
    room: [49, 51],
    colour: (v) => (Math.abs(v - 50) > 0.5 ? "high" : "normal"),
    five: (volts) => volts[11] != null && OF_VOLTS(volts, 11),
    one: ([, input, , , , hertz]) => hertz != null && input >= 50 && [hertz, hertz, hertz],
    limits: [
      [55, "high", L("55 Hz, pasa a batería", "55 Hz, goes to battery"), 1],
      [45, "low", L("45 Hz, pasa a batería", "45 Hz, goes to battery"), -1.1],
    ],
    said: L("en la red", "in the mains"),
  },
};
let series = kept("series", "volts");
if (!SERIES[series]) series = "volts";
/** A stretch or a reading as a point of the figure that is seen: `[ms, lowest, middle, highest, output, whether it is five minutes]`. */
function figuresOf(items, five) {
  const { five: ofFive, one } = SERIES[series];
  return items.flatMap((item) => {
    const figure = (five ? ofFive : one)(item);
    return figure ? [[five ? item[0] * 1000 + HALF : item[0], ...figure, null, five]] : [];
  });
}
/** A scale of round figures, with some five of them. */
function roundScale(least, most) {
  const raw = (most - least) / 5,
    size = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 5, 10].find((k) => k * size >= raw) * size,
    from = Math.floor(least / step + 1e-6) * step;
  return Array.from(
    { length: Math.round((Math.ceil(most / step - 1e-6) * step - from) / step) + 1 },
    (_, i) => Number((from + i * step).toFixed(4)),
  );
}
/** Like `plotVolts`, with any other figure. */
function plotSeries(canvas, { from, to, runs, step, hover, shown = 1 }) {
  const { room, colour, limits, unit, digits } = SERIES[series],
    points = runs.flat(),
    marks = roundScale(
      Math.min(room[0], ...points.map((p) => p[1])),
      Math.max(room[1], ...points.map((p) => p[3])),
    ),
    paper = paperOf(canvas, { from, to, bottom: marks[0], top: marks.at(-1) });
  if (!paper) return null;
  const { pen, k, end, x, y, style, pad, right } = paper,
    figure = number(marks.some((v) => v % 1) ? 1 : 0);
  for (const v of marks) drawLevel(paper, v, 0.45, figure.format(v));
  clipTo(paper, shown);
  drawEvents(paper, from, to);
  pen.restore();
  for (const [v, tone, name, up] of limits)
    if (v > marks[0] && v < marks.at(-1)) drawLimit(paper, v, tone, name, up);
  drawHours(paper, { from, to, step });
  clipTo(paper, shown);
  for (const run of runs) {
    const line = (value) => run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[value])));
    // Each piece has the colour of its value: what is far from the usual stands out.
    run.forEach((p, i) => {
      const next = run[i + 1] ?? [p[0] + 1, ...p.slice(1)];
      pen.strokeStyle = pen.fillStyle = colourOf(colour(Math.max(p[2], next[2])));
      pen.globalAlpha = p[5] ? 0.28 : 0.13;
      pen.beginPath();
      if (p[5]) {
        pen.moveTo(x(p[0]), y(p[3]) - 0.5);
        pen.lineTo(x(next[0]) + 0.5, y(next[3]) - 0.5);
        pen.lineTo(x(next[0]) + 0.5, y(next[1]) + 0.5);
        pen.lineTo(x(p[0]), y(p[1]) + 0.5);
      } else {
        pen.moveTo(x(p[0]), y(p[2]));
        pen.lineTo(x(next[0]) + 0.5, y(next[2]));
        pen.lineTo(x(next[0]) + 0.5, end);
        pen.lineTo(x(p[0]), end);
      }
      pen.fill();
      pen.globalAlpha = 1;
      pen.lineWidth = 2 * k;
      pen.beginPath();
      pen.moveTo(x(p[0]), y(p[2]));
      pen.lineTo(x(next[0]), y(next[2]));
      pen.stroke();
    });
    if (run.length < 2) line(2);
  }
  pen.restore();
  if (points.length > 1 && shown >= 1) {
    // The furthest it got to each side, if it moved.
    const peak = points.reduce((a, b) => (b[3] > a[3] ? b : a)),
      valley = points.reduce((a, b) => (b[1] < a[1] ? b : a));
    pen.textAlign = "center";
    style(13.5, 600);
    pen.fillStyle = colourOf("ink");
    if (peak[3] > valley[1])
      for (const [p, v, up] of [
        [peak, peak[3], 1],
        [valley, valley[1], -1],
      ])
        rimmed(
          paper,
          `${number(digits).format(v)} ${unit}`,
          Math.min(Math.max(x(p[0]), pad.l + 26 * k), right - 26 * k),
          y(v) - up * 13 * k,
        );
  }
  return drawHover(paper, points, hover);
}
function tellSeries([t, low, middle, high, , five]) {
  const { unit, digits } = SERIES[series],
    say = number(digits).format;
  if (!five || say(low) === say(high)) return `${clock(five ? t - HALF : t, !five)}: ${say(middle)} ${unit}`;
  return L(
    `${clock(t - HALF)}: ${say(middle)} ${unit}, de ${say(low)} a ${say(high)}`,
    `${clock(t - HALF)}: ${say(middle)} ${unit}, from ${say(low)} to ${say(high)}`,
  );
}
/** The one of the voltage or the one of the rest: what `profile` asks for. */
const plotAny = (...all) => (series === "volts" ? plotVolts : plotSeries)(...all);
const tellAny = (point) => (series === "volts" ? tellVolts : tellSeries)(point);
/** What a drawing is about, in one sentence. */
function rangeSaid(points) {
  const least = Math.min(...points.map((p) => p[1])),
    most = Math.max(...points.map((p) => p[3]));
  if (series === "volts") return capital(between(least, most));
  const { unit, digits, said } = SERIES[series],
    [low, high] = [least, most].map(number(digits).format);
  return low === high
    ? L(`Siempre ${low} ${unit} ${said}`, `Always ${low} ${unit} ${said}`)
    : L(`Entre ${low} y ${high} ${unit} ${said}`, `Between ${low} and ${high} ${unit} ${said}`);
}
/** The buttons to choose it. The choice is the same on every page. */
const pickers = ["series", "past-series"].map((id) => $(id));
for (const box of pickers) {
  box.append(
    ...Object.entries(SERIES).map(([key, { name }]) =>
      el("button", { type: "button", data: { series: key } }, name),
    ),
  );
  onPick(box, "series", (chosen) => {
    series = chosen;
    keep("series", series);
    markSeries();
    if (page === "historial") renderHistory();
    else drawChart();
    (page === "historial" ? plotPast : plotNow).reveal();
  });
}
function markSeries() {
  for (const box of pickers) mark(box, "series", series);
  $("chart-key").hidden = series !== "volts";
  setText($("profile-title"), SERIES[series].title);
}
markSeries();
