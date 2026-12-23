/* ---------- the page of the consumption ---------- */
/** Three ways of saying how much is used, each one over all that the UPS can give. */
const METERS = [
  {
    fact: "used",
    name: L("De todo lo que puede dar", "Of all that it can give"),
    unit: "%",
    full: 100,
    marks: [0, 20, 40, 60, 80, 100],
    now: (r) => wattsOf(r.load, r.output)?.map(shareOf),
  },
  {
    fact: "watts",
    name: L("En watts, estimado", "In watts, estimated"),
    unit: "W",
    full: MOST_W,
    marks: [0, 100, 200, 300, 400, MOST_W],
    now: (r) => wattsOf(r.load, r.output),
  },
  {
    fact: "va",
    name: L("En VA, estimado", "In VA, estimated"),
    unit: "VA",
    full: MOST_VA,
    marks: [0, 200, 400, 600, MOST_VA],
    now: (r) => wattsOf(r.load, r.output)?.map((w) => w / USUAL_FACTOR),
  },
];
/** How close to the limit: it gives its colour to everything that talks about the consumption. */
const loadTone = (share) =>
  share == null ? "quiet" : share >= 1 ? "outage" : share >= 0.8 ? "high" : "normal";
const roundTen = (v) => Math.round(v / 10) * 10;
$("own-factor").append(`× ${nf1.format(OWN_FACTOR)}`);
$("meters").append(
  ...METERS.map(({ fact, name, unit, full, marks }) =>
    el(
      "button",
      { type: "button", className: "meter", data: { fact } },
      el("span", { className: "meter-name" }, name),
      el("span", { className: "figure" }, el("b", {}, "—"), el("i", {}, unit)),
      el("span", { className: "meter-bar" }, el("i", { className: "doubt" }), el("i", { className: "sure" })),
      el(
        "span",
        { className: "meter-scale", "aria-hidden": "true" },
        ...marks.map((v) => el("span", { style: { left: `${(v / full) * 100}%` } }, nf0.format(v))),
      ),
    ),
  ),
);
function renderMeters() {
  const r = fresh();
  for (const [i, box] of [...$("meters").children].entries()) {
    const { full, now } = METERS[i],
      [low, middle, high] = (r && r.output >= 50 && now(r)) || [];
    spin(box.querySelector(".figure b"), middle == null ? "—" : nf0.format(i ? roundTen(middle) : middle));
    box.dataset.tone = loadTone(middle == null ? null : middle / full);
    for (const [name, v = 0] of [
      ["sure", middle],
      ["from", low],
      ["to", high],
    ])
      box.style.setProperty(`--${name}`, placeOf(v, 0, full));
  }
  const watts = wattsNow();
  setText($("raw-load"), FACTS.load.value());
  setText($("room"), roomSaid(watts));
  $("room").dataset.tone = loadTone(watts && watts[1] / MOST_W);
}
/** What is left, in one sentence. */
function roomSaid(watts) {
  if (!watts) return L("Esperando una lectura del UPS.", "Waiting for a reading of the UPS.");
  const left = MOST_W - watts[1];
  if (left <= 0)
    return L(
      "Estás en el límite: si se corta la luz, el UPS se puede apagar.",
      "You are at the limit: if the power goes out, the UPS may turn off.",
    );
  if (watts[1] / MOST_W >= 0.8)
    return L(
      `Te quedan unos ${fmtW(left)}. Sumar algo grande puede apagar el UPS en un corte.`,
      `About ${fmtW(left)} are left. Adding something big could turn the UPS off in an outage.`,
    );
  return L(
    `Te quedan unos ${fmtW(left)} antes del límite.`,
    `About ${fmtW(left)} are left before the limit.`,
  );
}

/* What it adds up to. */
let spent = null; // the five minutes of this month, or of the last thirty days if they begin before
async function bringPower() {
  const now = Date.now(),
    since = Math.min(periodOf(now, 0, "month")[0], periodOf(now, -29, "day")[0]),
    kept = await ask(`/volts?since=${since / 1000}`);
  if (kept) spent = kept;
}
function showPower() {
  $("power-days").classList.remove("grows");
  renderSpent();
  renderPower();
}
/** "1,9 kWh", how sure it is, and what it costs if the price is known. */
function usedSaid({ used: [low, middle, high], usedFor }) {
  if (!usedFor) return ["—", L("Todavía no hay mediciones", "There are no measurements yet")];
  const kwh = fmtKwh(middle);
  if (S.config.tariff) return [fmtMoney(cost(middle)), `≈ ${kwh}`];
  const [least, most] = [low, high].map((wh) => fmtWh(wh, middle));
  return [`≈ ${kwh}`, L(`Entre ${least} y ${most}`, `Between ${least} and ${most}`)];
}
function renderSpent() {
  if (!spent) return;
  const now = Date.now(),
    [begins, ends] = periodOf(now, 0, "month"),
    [today, month] = [midnight(), begins].map((from) => sumUp(spent, [], from, now)),
    usual = today.usedFor ? (today.used[1] / today.usedFor) * 3600 : null;
  // The month may have begun before there was anything to measure it.
  const first = spent.find((one) => one[0] * 1000 >= begins && one[9] != null),
    start = first ? first[0] * 1000 : now,
    known = now - start,
    rest = known >= 864e5 ? month.used.map((wh) => (wh * (ends - start)) / known) : null;
  $("spent").replaceChildren(
    tally(L("Hoy", "Today"), ...usedSaid(today)),
    tally(
      L("En promedio, hoy", "On average, today"),
      usual ? `≈ ${fmtW(usual)}` : "—",
      today.usedFor
        ? L(`En ${duration(today.usedFor * 1000)} medidos`, `Over ${duration(today.usedFor * 1000)} measured`)
        : "",
    ),
    tally(
      L("El pico de hoy", "The peak of today"),
      today.peak ? `≈ ${fmtW(today.peak.v)}` : "—",
      today.peak ? L(`Cerca de las ${clock(today.peak.at)}`, `Around ${clock(today.peak.at)}`) : "",
      today.peak && today.peak.v >= MOST_W * 0.8 ? loadTone(today.peak.v / MOST_W) : null,
    ),
    tally(L("Este mes", "This month"), ...usedSaid(month)),
    tally(
      L("A este ritmo, el mes", "At this pace, the month"),
      ...(rest
        ? usedSaid({ used: rest, usedFor: 1 })
        : ["—", L("Hace falta un día de mediciones", "It takes a day of measurements")]),
    ),
  );
  $("price-ask").hidden = !!S.config.tariff || remote;
}

/* How it went along the day, and day by day. */
const POWER_SPANS = {
  1: L("Las últimas 24 horas", "The last 24 hours"),
  7: L("Los últimos 7 días", "The last 7 days"),
  30: L("Los últimos 30 días", "The last 30 days"),
};
let powerSpan = Number(kept("power", 1));
if (!POWER_SPANS[powerSpan]) powerSpan = 1;
/** The watts of each moment over what the UPS can give. Each point: `[ms, lowest, middle, highest]`. */
function plotWatts(canvas, { from, to, runs, step, hover, shown = 1 }) {
  const points = runs.flat(),
    top = Math.max(600, ...points.map((p) => Math.ceil((p[3] + 20) / 100) * 100)),
    paper = paperOf(canvas, { from, to, bottom: 0, top });
  if (!paper) return null;
  const { pen, k, end, x, y } = paper;
  for (let v = 0; v <= top; v += top > 900 ? 200 : 100) drawLevel(paper, v, v ? 0.45 : 1);
  drawLimit(paper, MOST_W, "outage", L(`${MOST_W} W, lo que puede dar`, `${MOST_W} W, what it can give`));
  drawHours(paper, { from, to, step });
  clipTo(paper, shown);
  pen.fillStyle = pen.strokeStyle = colourOf("ink");
  for (const run of runs) {
    const trace = (value) => run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[value])));
    // The ground under it, and how wrong it can be.
    pen.globalAlpha = 0.1;
    pen.beginPath();
    trace(2);
    pen.lineTo(x(run.at(-1)[0]), end);
    pen.lineTo(x(run[0][0]), end);
    pen.fill();
    pen.globalAlpha = 0.16;
    pen.beginPath();
    trace(3);
    [...run].reverse().forEach((p) => pen.lineTo(x(p[0]), y(p[1])));
    pen.fill();
    pen.globalAlpha = 1;
    pen.lineWidth = 2 * k;
    pen.beginPath();
    trace(2);
    if (run.length === 1) pen.lineTo(x(run[0][0]) + 0.1, y(run[0][2]));
    pen.stroke();
  }
  pen.restore();
  return drawHover(paper, points, hover);
}
/** The five minutes of a list whose load is known, as points in watts. */
const asWatts = (volts) =>
  volts.flatMap(([t, , , , , , out, , , load]) => {
    const watts = wattsOf(load, out);
    return watts ? [[t * 1000 + HALF, ...watts]] : [];
  });
const plotPower = profile(
  $("power-chart"),
  $("power-tip"),
  () => {
    if (!spent || powerSpan !== 1) return null;
    const to = Date.now(),
      from = to - 864e5,
      seen = spent.filter(([t]) => t * 1000 + HALF >= from);
    return { from, to, runs: runsOf(asWatts(seen), FIVE), step: dayStep() };
  },
  plotWatts,
  ([t, low, middle, high]) =>
    L(
      `${clock(t - HALF)}: ≈ ${fmtW(middle)}, entre ${fmtW(low)} y ${fmtW(high)}`,
      `${clock(t - HALF)}: ≈ ${fmtW(middle)}, between ${fmtW(low)} and ${fmtW(high)}`,
    ),
);
/** Piles from the ground up, one for each day. */
function drawPiles(box, days) {
  const now = Date.now(),
    all = Array.from({ length: days }, (_, i) => {
      const [from, to] = periodOf(now, i + 1 - days, "day");
      return { from, sum: sumUp(spent, [], from, to) };
    });
  const most = Math.max(...all.map(({ sum }) => sum.used[1]), 1),
    unit = 10 ** Math.floor(Math.log10(most)),
    top = [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= most),
    every = Math.ceil(days / (innerWidth < 700 ? 7 : 15)),
    short = days > 7 ? { day: "numeric", month: "numeric" } : { weekday: "short", day: "numeric" };
  drawField(
    box,
    [top, top / 2, 0].map((wh) => [(wh / top) * 100, wh ? fmtKwh(wh) : "0"]),
    all.map(({ from, sum }, i) => {
      const day = capital(long(from, { weekday: "long", day: "numeric", month: "long" }));
      return {
        kind: "bar pile",
        said: `${day}: ${sum.usedFor ? usedSaid(sum).join(", ") : L("sin mediciones", "not measured")}`,
        name: (days - 1 - i) % every ? "" : long(from, short),
        inside: el("i", { style: { height: `${(sum.used[1] / top) * 100}%`, "--turn": i } }),
      };
    }),
  );
}
function renderPower() {
  if (!spent) return;
  mark($("power-spans"), "power", powerSpan);
  setText($("power-title"), POWER_SPANS[powerSpan]);
  $("power-day").hidden = powerSpan !== 1;
  $("power-days").hidden = powerSpan === 1;
  const measured = spent.some((one) => one[9] != null);
  setText(
    $("power-note"),
    !measured
      ? L(
          "VoltScope guarda el consumo desde esta versión: el gráfico se va a ir armando solo.",
          "VoltScope keeps the consumption since this version: the chart will build itself.",
        )
      : powerSpan === 1
        ? L(
            "La línea es lo más probable, y la franja, entre qué valores puede estar.",
            "The line is the most likely, and the band, between which values it can be.",
          )
        : L(
            "Solo cuenta mientras la PC está prendida y VoltScope abierto.",
            "It only counts while the PC is on and VoltScope is open.",
          ),
  );
  if (powerSpan === 1) plotPower();
  else drawPiles($("power-days"), powerSpan);
}
onPick($("power-spans"), "power", (chosen) => {
  powerSpan = Number(chosen);
  keep("power", powerSpan);
  $("power-days").classList.add("grows");
  renderPower();
  if (powerSpan === 1) plotPower.reveal();
});

/* ---------- making it more precise ---------- */
/** Further than this from the estimate, it is not the same thing that is being measured. The program has it too. */
const GAUGES = [0.4, 2.5];
/** Somebody with a meter tells how many watts there are now: from then on, that is the measure. Gives why not, if it cannot be. */
async function tellMeter(watts) {
  const now = wattsNow();
  if (!now)
    return L("Ahora no hay lectura del UPS para comparar.", "There is no reading of the UPS now to compare.");
  const plain = now[1] / (Number(S.config.gauge) || 1),
    gauge = watts / plain;
  if (!(gauge >= GAUGES[0] && gauge <= GAUGES[1]))
    return L(
      `Está muy lejos de los ${fmtW(plain)} que da la cuenta. Fijate que el medidor esté entre la pared y el UPS, y que marque watts.`,
      `It is too far from the ${fmtW(plain)} that were worked out. Check that the meter is between the wall and the UPS, and that it says watts.`,
    );
  return send("/config", `gauge=${gauge.toFixed(3)}`);
}
function renderGauge() {
  const gauge = Number(S.config.gauge);
  setText(
    $("gauge-said"),
    gauge
      ? L(
          `Ajustada con tu medidor: ${gauge > 1 ? "suma" : "saca"} un ${nf0.format(Math.abs(gauge - 1) * 100)} %. El margen baja al ${DOUBT_LESS * 100} %.`,
          `Corrected with your meter: it ${gauge > 1 ? "adds" : "takes away"} ${nf0.format(Math.abs(gauge - 1) * 100)} %. The margin goes down to ${DOUBT_LESS * 100} %.`,
        )
      : L(
          `Sin ajustar. El margen es de un ${DOUBT * 100} % para cada lado.`,
          `Not corrected. The margin is ${DOUBT * 100} % to each side.`,
        ),
  );
  $("gauge-off").hidden = !gauge;
  setText($("gauge-now"), FACTS.watts.value());
}
