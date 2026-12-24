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
    box.style.setProperty("--sure-at", parseFloat(placeOf(middle ?? 0, 0, full)));
    for (const [name, v = 0] of [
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
const HALF_HOUR = 18e5;
/** Each half hour of a stretch of time that was measured: `[its middle, least, average, most likely peak, seconds]`, in watts. */
function halfHours(volts, from) {
  const found = new Map();
  for (const [t, seconds, , , , , out, , , load, loadHigh] of volts) {
    const watts = wattsOf(load, out);
    if (!watts || t * 1000 + HALF < from) continue;
    const at = Math.floor((t * 1000) / HALF_HOUR) * HALF_HOUR,
      one = found.get(at) ?? { sum: 0, peak: 0, seconds: 0 };
    one.sum += watts[1] * seconds;
    one.seconds += seconds;
    one.peak = Math.max(one.peak, wattsOf(loadHigh, out)[1]);
    found.set(at, one);
  }
  return [...found]
    .filter(([, one]) => one.seconds > 0)
    .sort((x, y) => x[0] - y[0])
    .map(([at, { sum, seconds, peak }]) => [at + HALF_HOUR / 2, 0, sum / seconds, peak, seconds]);
}
/** A bar for each half hour, up to its average, with a mark in its peak. Where nothing was measured it says so. */
function plotWatts(canvas, { from, to, bars, step, average, hover, shown = 1 }) {
  const top = Math.max(MOST_W * 1.12, ...bars.map((p) => p[3] * 1.06)),
    paper = paperOf(canvas, { from, to, bottom: 0, top });
  if (!paper) return null;
  const { pen, k, pad, end, right, x, y } = paper,
    every = top > 900 ? 200 : 100;
  for (let v = 0; v <= top; v += every) drawLevel(paper, v, v ? 0.45 : 1, `${v} W`);
  // The holes, from one bar to the next.
  const ends = [from, ...bars.flatMap(([at]) => [at - HALF_HOUR / 2, at + HALF_HOUR / 2]), to];
  for (let i = 0; i < ends.length; i += 2) {
    const [a, b] = [x(Math.max(ends[i], from)), x(ends[i + 1])];
    if (b - a < 6 * k) continue;
    hatch(pen, a, b, pad.t, end, colourOf("ink-2"));
    const said = L("sin medir", "not measured");
    if (b - a < pen.measureText(said).width + 14 * k) continue;
    pen.textAlign = "center";
    pen.fillStyle = colourOf("panel");
    const wide = pen.measureText(said).width + 14 * k;
    pen.fillRect((a + b - wide) / 2, (pad.t + end) / 2 - 11 * k, wide, 22 * k);
    pen.fillStyle = colourOf("ink-2");
    pen.fillText(said, (a + b) / 2, (pad.t + end) / 2);
  }
  drawHours(paper, { from, to, step });
  const wide = Math.max(x(from + HALF_HOUR) - x(from) - 2 * k, 1.5),
    near = hover == null ? null : bars.find(([at]) => Math.abs(x(at) - hover) <= wide / 2 + k);
  for (const bar of bars) {
    const [at, , usual, peak] = bar,
      left = Math.max(x(at) - wide / 2, pad.l),
      width = Math.min(x(at) + wide / 2, right) - left,
      height = (end - y(usual)) * shown;
    pen.fillStyle = colourOf(
      { quiet: "ink", normal: "normal", high: "high", outage: "outage" }[loadTone(usual / MOST_W)],
    );
    pen.globalAlpha = !near || near === bar ? 1 : 0.45;
    pen.beginPath();
    pen.roundRect(left, end - height, width, height, [3 * k, 3 * k, 0, 0]);
    pen.fill();
    if (shown < 1 || peak < usual * 1.04) continue;
    pen.fillStyle = colourOf("ink-2");
    pen.fillRect(left, y(peak) - k, width, 2 * k);
  }
  pen.globalAlpha = 1;
  drawLimit(paper, MOST_W, "outage", L(`${MOST_W} W, lo máximo que da`, `${MOST_W} W, the most it gives`));
  if (average && shown === 1) {
    pen.strokeStyle = colourOf("ink");
    pen.setLineDash([2 * k, 4 * k]);
    drawLevel(paper, average, 1, false);
    pen.setLineDash([]);
  }
  return near ? { point: near, px: x(near[0]), left: pad.l, right } : { point: null };
}
const plotPower = profile(
  $("power-chart"),
  $("power-tip"),
  () => {
    if (!spent || powerSpan !== 1) return null;
    const to = Date.now(),
      from = to - 864e5,
      bars = halfHours(spent, from),
      measured = bars.reduce((sum, p) => sum + p[4], 0),
      average = measured ? bars.reduce((sum, p) => sum + p[2] * p[4], 0) / measured : null;
    return { from, to, bars, average, step: dayStep() };
  },
  plotWatts,
  ([at, , usual, peak, seconds]) => {
    const [from, to] = [at - HALF_HOUR / 2, at + HALF_HOUR / 2].map((t) => clock(t)),
      used = fmtKwh((usual * seconds) / 3600);
    return L(
      `${from} a ${to}: ≈ ${fmtW(usual)}, pico de ${fmtW(peak)}. Gastaste ${used}`,
      `${from} to ${to}: ≈ ${fmtW(usual)}, peak of ${fmtW(peak)}. You used ${used}`,
    );
  },
);
/** What the chart shows, in one sentence. */
function powerSaid() {
  const now = Date.now(),
    from = powerSpan === 1 ? now - 864e5 : periodOf(now, 1 - powerSpan, "day")[0],
    { used, usedFor, peak } = sumUp(spent, [], from, now);
  if (!usedFor)
    return L(
      "Todavía no hay consumo medido en este tiempo.",
      "There is no consumption measured in this time yet.",
    );
  const usual = (used[1] / usedFor) * 3600,
    money = S.config.tariff
      ? L(`, unos ${fmtMoney(cost(used[1]))}`, `, about ${fmtMoney(cost(used[1]))}`)
      : "";
  if (powerSpan === 1)
    return L(
      `Usaste ${fmtW(usual)} en promedio. Lo más alto fueron ${fmtW(peak.v)}, cerca de las ${clock(peak.at)}: un ${nf0.format(shareOf(peak.v))} % de lo que da el UPS.`,
      `You used ${fmtW(usual)} on average. The highest was ${fmtW(peak.v)}, around ${clock(peak.at)}: ${nf0.format(shareOf(peak.v))} % of what the UPS gives.`,
    );
  return L(
    `Gastaste ${fmtKwh(used[1])}${money}, en ${duration(usedFor * 1000)} medidos. Mientras está prendido, ${fmtW(usual)} en promedio.`,
    `You used ${fmtKwh(used[1])}${money}, over ${duration(usedFor * 1000)} measured. While it is on, ${fmtW(usual)} on average.`,
  );
}
/** Piles from the ground up, one for each day. */
function drawPiles(box, days) {
  const now = Date.now(),
    all = Array.from({ length: days }, (_, i) => {
      const [from, to] = periodOf(now, i + 1 - days, "day");
      return { from, sum: sumUp(spent, [], from, to) };
    });
  const known = all.filter(({ sum }) => sum.usedFor),
    most = Math.max(...all.map(({ sum }) => sum.used[1]), 1),
    usual = known.reduce((total, { sum }) => total + sum.used[1], 0) / Math.max(known.length, 1),
    unit = 10 ** Math.floor(Math.log10(most)),
    top = [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= most),
    every = Math.ceil(days / (innerWidth < 700 ? 7 : 15)),
    short = days > 7 ? { day: "numeric", month: "numeric" } : { weekday: "short", day: "numeric" };
  drawField(
    box,
    [
      ...[top, top / 2, 0].map((wh) => [(wh / top) * 100, wh ? fmtKwh(wh) : "0"]),
      ...(known.length > 1 ? [[(usual / top) * 100, L("promedio", "average"), "mean"]] : []),
    ],
    all.map(({ from, sum }, i) => {
      const day = capital(long(from, { weekday: "long", day: "numeric", month: "long" })),
        hours = sum.usedFor ? `${nf0.format(sum.usedFor / 3600)} h` : "";
      return {
        kind: "bar pile",
        said: `${day}: ${sum.usedFor ? `${usedSaid(sum).join(", ")}. ${L(`En ${hours} medidas`, `Over ${hours} measured`)}` : L("sin mediciones", "not measured")}`,
        name: (days - 1 - i) % every ? "" : long(from, short),
        inside: [
          el("i", { style: { height: `${(sum.used[1] / top) * 100}%`, "--turn": i } }),
          // With room, each one says how much it is and in how long.
          days <= 7 &&
            el(
              "span",
              { className: "pile-says", style: { bottom: `${(sum.used[1] / top) * 100}%` } },
              sum.usedFor ? el("b", {}, fmtKwh(sum.used[1])) : L("sin medir", "not measured"),
              hours,
            ),
        ],
      };
    }),
  );
}
function renderPower() {
  if (!spent) return;
  mark($("power-spans"), "power", powerSpan);
  setText($("power-title"), POWER_SPANS[powerSpan]);
  setText($("power-said"), powerSaid());
  $("power-day").hidden = $("power-key").hidden = powerSpan !== 1;
  $("power-days").hidden = powerSpan === 1;
  setText(
    $("power-note"),
    powerSpan === 1
      ? L(
          "Cada barra es media hora: hasta dónde llega son los watts de lo que está en las tomas negras. Rayado, la PC estaba apagada o VoltScope cerrado.",
          "Each bar is half an hour: how high it gets are the watts of what is in the black outlets. Hatched, the PC was off or VoltScope closed.",
        )
      : L(
          "Cada barra es un día: su altura es la energía que gastaste, lo mismo que cobra la distribuidora. Solo cuenta mientras la PC está prendida y VoltScope abierto.",
          "Each bar is a day: its height is the energy that you used, the same thing that is on your bill. It only counts while the PC is on and VoltScope is open.",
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
