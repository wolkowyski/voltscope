/* ---------- the history ---------- */
let scale = kept("scale", "day"), // how much time is seen at once
  shownKind = "all",
  past = null; // what is on the page: its limits and its five minutes
const at = new Date(); // a moment inside of the time that is seen
const KINDS = {
  all: L("Todo", "All"),
  outage: L("Cortes", "Outages"),
  low: L("Bajas", "Low"),
  high: L("Subas", "High"),
  load: L("Límite", "Limit"),
  help: L("Correcciones", "Corrections"),
  glitch: L("Picos", "Spikes"),
  silent: L("Sin datos", "No data"),
};
const isKind = (e) =>
  shownKind === "all" ||
  e.kind === shownKind ||
  (shownKind === "help" && ["boost", "trim"].includes(e.kind)) ||
  (shownKind === "outage" && e.kind === "died");

/** From the first moment of the day, week, month or year of a date, to the first one of the next. `move`: how many further. */
function periodOf(date, move = 0, span = scale) {
  const from = new Date(date);
  from.setHours(0, 0, 0, 0);
  const next = (d, n) => {
    if (span === "day") d.setDate(d.getDate() + n);
    if (span === "week") d.setDate(d.getDate() + 7 * n);
    if (span === "month") d.setMonth(d.getMonth() + n);
    if (span === "year") d.setFullYear(d.getFullYear() + n);
    return d;
  };
  if (span === "week") from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  if (span === "month") from.setDate(1);
  if (span === "year") from.setMonth(0, 1);
  next(from, move);
  return [from.getTime(), next(new Date(from), 1).getTime()];
}
const long = (ms, options) => new Date(ms).toLocaleDateString(LOCALE, options);
function periodName([from, to]) {
  const day = (ms, more) => long(ms, { ...more, day: "numeric", month: "long", ...yearOf(ms) });
  if (scale === "day") return capital(day(from, { weekday: "long" }));
  if (scale === "week") return L(`Del ${day(from)} al ${day(to - 1)}`, `${day(from)} to ${day(to - 1)}`);
  return capital(long(from, scale === "month" ? { month: "long", year: "numeric" } : { year: "numeric" }));
}
/** The day, the month or whatever it is, when it is the one of now. */
const CURRENT = {
  day: L("Hoy", "Today"),
  week: L("Esta semana", "This week"),
  month: L("Este mes", "This month"),
  year: L("Este año", "This year"),
};

async function bringHistory() {
  const [from, to] = periodOf(at),
    volts = await askVolts(from, to);
  // Somebody asked for another time meanwhile: that one also comes.
  if (volts && `${periodOf(at)}` === `${[from, to]}`) past = { from, to, volts };
  await bringAgainst();
}
/** `moved`: somebody asked for another time. Not when something is added to the one that is seen. */
function renderHistory(moved = false) {
  if (!past) return;
  const { from, to, volts } = past,
    sum = sumUp(volts, allEvents(), from, to),
    now = to > Date.now();
  $("past-bars").classList.toggle("grows", moved);
  setText($("period"), periodName([from, to]));
  $("later").disabled = now;
  mark($("scales"), "scale", scale);
  setText(
    $("past-title"),
    scale === "day" ? SERIES[series].title : L("Valores extremos y promedio", "Extremes and average"),
  );
  setText(
    $("past-note"),
    scale === "day"
      ? isKept(to - 1)
        ? L(
            "Cada punto equivale a 5 minutos. Selecciona uno para ver el detalle.",
            "Each point is 5 minutes. Touch one to see it close up.",
          )
        : L("Cada punto equivale a 5 minutos.", "Each point is 5 minutes.")
      : L(
          `Cada barra es un ${scale === "year" ? "mes" : "día"}. Selecciona una para ver el detalle.`,
          `Each bar is a ${scale === "year" ? "month" : "day"}. Touch one to see it.`,
        ),
  );
  $("past-day").hidden = $("past-series").hidden = scale !== "day";
  $("past-bars").hidden = $("hours-sheet").hidden = scale === "day";
  $("week-sheet").hidden = scale !== "week" && scale !== "month";
  $("week").classList.toggle("grows", moved);
  if (!$("week-sheet").hidden) renderWeek(past);
  if (scale === "day") plotPast();
  else {
    drawBars($("past-bars"), columnsOf(from, to, volts));
    renderHours(volts);
  }
  renderTicket(sum, now ? CURRENT[scale] : periodName([from, to]));
  renderEvents();
  renderTable();
  renderAgainst();
}
const plotPast = profile(
  $("past-chart"),
  $("past-tip"),
  () =>
    past && !$("past-day").hidden
      ? {
          from: past.from,
          to: past.to,
          runs: runsOf(series === "volts" ? asPoints(past.volts) : figuresOf(past.volts, true), FIVE),
          step: dayStep(),
        }
      : null,
  plotAny,
  tellAny,
  ([t]) => {
    if (isKept(t)) openCloseup(t);
  },
);

/* ---------- bars ---------- */
/** One for each day of a week or a month, or for each month of a year. */
function columnsOf(from, to, volts) {
  const all = [],
    events = allEvents();
  for (let a = from; a < to;) {
    const [, b] = periodOf(a, 0, scale === "year" ? "month" : "day"),
      sum = sumUp(volts, events, a, b);
    all.push({
      sum,
      name: long(
        a,
        scale === "year"
          ? { month: "short" }
          : scale === "week"
            ? { weekday: "short", day: "numeric" }
            : { day: "numeric" },
      ),
      whole: long(
        a,
        scale === "year" ? { month: "long" } : { weekday: "long", day: "numeric", month: "long" },
      ),
      go: a <= Date.now() ? goTo.bind(null, scale === "year" ? "month" : "day", a) : null,
    });
    a = b;
  }
  return all;
}
/**
 * Bars over some lines. `levels`: `[how high, in percent, its text, its class]`. `bars`: `{ said, name, inside, kind, go }`, what
 * each one says whole, its short name, its drawing, its class and what to do when it is touched.
 */
function drawField(box, levels, bars) {
  box.replaceChildren(
    el(
      "div",
      { className: "bars-field" },
      levels.map(([up, text, kind = ""]) =>
        el("div", { className: `bar-level ${kind}`, style: { bottom: `${up}%` } }, el("b", {}, text)),
      ),
      bars.map(({ said, name, inside, kind = "bar", go }) => {
        const bar = el(
          go ? "button" : "div",
          {
            className: kind,
            title: said,
            "aria-label": said,
            ...(go ? { type: "button" } : { role: "img" }),
          },
          el("span", { className: "bar-place" }, inside),
          el("span", { className: "bar-name" }, name),
        );
        if (go) bar.addEventListener("click", () => go());
        return bar;
      }),
    ),
  );
}
/**
 * Bars from the lowest to the highest voltage, over the lines of the limits. `columns`: `{ name, whole, sum, go }`, the
 * short name, the whole one, what it adds up to and what to do when it is touched.
 */
function drawBars(box, columns) {
  const { low, high } = S.config,
    seen = columns.filter((c) => c.sum.low),
    bottom = Math.min(low, ...seen.map((c) => c.sum.low.v)) - 6,
    top = Math.max(high, ...seen.map((c) => c.sum.high.v)) + 6;
  const up = (v) => ((v - bottom) / (top - bottom)) * 100,
    every = Math.ceil(columns.length / (innerWidth < 700 ? 8 : 31));
  // The colours change where the limits are, wherever the bar begins.
  const paint = (a, b) => {
    const [from, to] = [placeOf(low, a, b), placeOf(high, a, b)];
    return `linear-gradient(to top, var(--low) ${from}, var(--normal) ${from} ${to}, var(--high) ${to})`;
  };
  const tell = ({ low: { v: least }, high: { v: most }, average }) => {
    const usual = nf0.format(average ?? least);
    return L(`de ${least} a ${most} V, promedio ${usual}`, `from ${least} to ${most} V, average ${usual}`);
  };
  drawField(
    box,
    [high, NOMINAL, low].map((v) => [up(v), `${v} V`]),
    columns.map(({ name, whole, sum, go }, i) => {
      const cuts = sum.of.outage?.n,
        said = [
          sum.low ? tell(sum) : L("sin mediciones", "not measured"),
          ...(cuts ? [count(cuts, L("corte", "outage"), L("cortes", "outages"))] : []),
        ];
      const range = sum.low && [sum.low.v, sum.high.v];
      return {
        said: `${capital(whole)}: ${said.join(", ")}`,
        name: i % every ? "" : name,
        go,
        inside: [
          range &&
            el("i", {
              style: {
                bottom: `${up(range[0])}%`,
                height: `${up(range[1]) - up(range[0])}%`,
                "--bar": paint(...range),
                "--turn": i,
              },
            }),
          range && el("u", { style: { bottom: `${up(sum.average ?? range[0])}%` } }),
          cuts ? el("em") : null,
        ],
      };
    }),
  );
}
/** How each hour of the day is, over all the days that are seen. */
function renderHours(volts) {
  const byHour = Array.from({ length: 24 }, () => []);
  for (const one of volts) byHour[new Date(one[0] * 1000).getHours()].push(one);
  const columns = byHour.map((own, h) => ({
    name: `${h} h`,
    whole: L(`de ${h} a ${h + 1} h`, `from ${h}:00 to ${h + 1}:00`),
    sum: { ...sumUp(own, [], 0, Infinity), of: {} },
    go: null,
  }));
  drawBars($("hours"), columns);
  const known = columns.filter((c) => c.sum.average);
  if (known.length < 6) {
    setText(
      $("hours-note"),
      L(
        "Hacen falta más horas de mediciones para comparar.",
        "More hours of measurements are needed to compare.",
      ),
    );
    return;
  }
  const by = (better) => known.reduce((a, b) => (better(b.sum.average, a.sum.average) ? b : a));
  const lowest = by((a, b) => a < b),
    highest = by((a, b) => a > b);
  setText(
    $("hours-note"),
    L(
      `En promedio, la hora más baja es ${lowest.whole}, con ${fmtV(lowest.sum.average)}. La más alta, ${highest.whole}, con ${fmtV(highest.sum.average)}.`,
      `The lowest, on average, is ${lowest.whole}, with ${fmtV(lowest.sum.average)}. The highest, ${highest.whole}, with ${fmtV(highest.sum.average)}.`,
    ),
  );
}

/* ---------- the ticket ---------- */
function renderTicket(sum, title) {
  const { of, low, high } = sum,
    share = sum.seconds ? sum.normal / sum.seconds : null,
    day = scale === "day";
  setText($("ticket-title"), title);
  setText($("ticket-big"), share == null ? "—" : fmtShare(share));
  setText(
    $("ticket-note"),
    share == null
      ? L(
          "Sin mediciones. VoltScope debe estar abierto para registrar el historial.",
          "No measurements. VoltScope has to be open to build the history.",
        )
      : L(
          `del tiempo dentro de lo normal, de ${S.config.low} a ${S.config.high} V.`,
          `of the time within the normal, from ${S.config.low} to ${S.config.high} V.`,
        ),
  );
  const moment = (one) => (day ? clock(one.at) : when(one.at)),
    times = (one, name, names, none) => (one ? [count(one.n, name, names), duration(one.ms)] : [none, ""]);
  $("ticket").replaceChildren(
    ...(low
      ? [
          tally(L("Promedio", "Average"), fmtV(sum.average)),
          tally(L("Mínima", "The lowest"), fmtV(low.v), moment(low), zoneOf(low.v)),
          tally(L("Máxima", "The highest"), fmtV(high.v), moment(high), zoneOf(high.v)),
          ...(sum.out
            ? [
                tally(
                  L("Salida hacia los equipos", "Went out to your devices"),
                  `${nf0.format(sum.out[0])} ${L("a", "to")} ${fmtV(sum.out[1])}`,
                ),
              ]
            : []),
        ]
      : []),
    tally(
      L("Cortes de energía", "Power outages"),
      ...times(of.outage, L("corte", "outage"), L("cortes", "outages"), L("Ninguno", "None")),
      of.outage ? "outage" : null,
    ),
    tally(
      L("Tensión baja", "Low voltage"),
      ...times(of.low, L("vez", "time"), L("veces", "times"), L("Nunca", "Never")),
    ),
    tally(
      L("Tensión alta", "High voltage"),
      ...times(of.high, L("vez", "time"), L("veces", "times"), L("Nunca", "Never")),
    ),
    ...(of.died
      ? [
          tally(
            L("La PC se apagó de forma repentina", "The PC turned off suddenly"),
            count(of.died.n, L("vez", "time"), L("veces", "times")),
            "",
            "outage",
          ),
        ]
      : []),
    ...(of.glitch ? [tally(L("Picos breves", "Short spikes"), nf0.format(of.glitch.n))] : []),
    tally(
      L("El UPS la elevó", "The UPS raised it"),
      of.boost ? duration(of.boost.ms) : L("Nada", "Nothing"),
      of.boost ? L(`Hasta ${fmtV(of.boost.most)}`, `Up to ${fmtV(of.boost.most)}`) : "",
    ),
    tally(
      L("El UPS la redujo", "The UPS lowered it"),
      of.trim ? duration(of.trim.ms) : L("Nada", "Nothing"),
      of.trim ? L(`Hasta ${fmtV(of.trim.most)}`, `Up to ${fmtV(of.trim.most)}`) : "",
    ),
    tally(
      L("Sin datos", "No data"),
      of.silent ? duration(of.silent.ms) : L("Nada", "Nothing"),
      of.silent ? count(of.silent.n, L("vez", "time"), L("veces", "times")) : "",
    ),
    tally(L("Consumo", "Consumption"), ...usedSaid(sum)),
    tally(L("Tiempo medido", "Time measured"), sum.seconds ? duration(sum.seconds * 1000) : "—"),
  );
}

/* ---------- what happened ---------- */
function renderEvents() {
  if (!past) return;
  mark($("kinds"), "kind", shownKind);
  const inside = allEvents().filter((e) => isKind(e) && e.start < past.to && untilOf(e) >= past.from),
    MOST = 200;
  const more = inside.length - MOST;
  listEvents(
    $("events"),
    inside.slice(0, MOST),
    !inside.length
      ? shownKind === "all"
        ? L("No se registraron eventos.", "Nothing happened to write down.")
        : L("No hubo eventos de este tipo.", "There were none of these.")
      : more > 0
        ? L(`Hay ${more} más en la descarga para Excel.`, `And ${more} more, in the download for Excel.`)
        : "",
  );
}

/* ---------- taking it away ---------- */
/** As the Excel of each language reads it: in Spanish, semicolons between columns and commas in the decimals. */
function sheetOf({ from, to, volts }) {
  const cell = (v) =>
    v == null
      ? ""
      : typeof v === "number"
        ? String(v).replace(".", L(",", "."))
        : `"${v.replaceAll('"', '""')}"`;
  const stamp = (ms) =>
    `${long(ms, { day: "2-digit", month: "2-digit", year: "numeric" })} ${clock(ms, true)}`;
  const rows = [
    [
      L("Desde", "From"),
      L("Segundos medidos", "Seconds measured"),
      L("Entrada mínima (V)", "Lowest input (V)"),
      L("Entrada promedio (V)", "Average input (V)"),
      L("Entrada máxima (V)", "Highest input (V)"),
      L("Salida mínima (V)", "Lowest output (V)"),
      L("Salida promedio (V)", "Average output (V)"),
      L("Salida máxima (V)", "Highest output (V)"),
      L("Mínimo que informa el UPS de carga (%)", "Lowest load that the UPS says (%)"),
      L("Promedio que informa (%)", "Average that it says (%)"),
      L("Máximo que informa (%)", "Highest that it says (%)"),
      L("Frecuencia mínima (Hz)", "Lowest frequency (Hz)"),
      L("Frecuencia promedio (Hz)", "Average frequency (Hz)"),
      L("Frecuencia máxima (Hz)", "Highest frequency (Hz)"),
      L("Batería mínima (V)", "Lowest battery (V)"),
      L("Batería promedio (V)", "Average battery (V)"),
      L("Batería máxima (V)", "Highest battery (V)"),
      L("Consumo promedio, estimado (W)", "Average consumption, estimated (W)"),
    ],
    ...volts.map((one) => {
      // The ones of before did not keep all of the figures.
      const [start, ...figures] = Object.assign(Array(17).fill(null), one),
        watts = wattsOf(one[9], one[6]);
      return [stamp(start * 1000), ...figures, watts && Math.round(watts[1])];
    }),
    [],
    [
      L("Evento", "Event"),
      L("Desde", "From"),
      L("Hasta", "To"),
      L("Duración (s)", "Duration (s)"),
      L("Valor alcanzado o corregido (V, o % del límite)", "Reached, or corrected (V, or % of the limit)"),
    ],
    ...allEvents()
      .filter((e) => e.start < to && untilOf(e) >= from)
      .reverse()
      .map((e) => [
        TITLES[e.kind],
        stamp(e.start),
        e.end ? stamp(e.end) : "",
        e.end ? Math.round((e.end - e.start) / 1000) : null,
        e.worst,
      ]),
  ];
  return `\ufeff${rows.map((row) => row.map(cell).join(L(";", ","))).join("\r\n")}`;
}
$("download").addEventListener("click", () => {
  if (!past) return;
  const link = el("a", {
    href: URL.createObjectURL(new Blob([sheetOf(past)], { type: "text/csv" })),
    download: `voltscope ${periodName([past.from, past.to])}.csv`,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
$("print").addEventListener("click", () => print());
// Paper is always light, and what is on a canvas has to be drawn again for it.
addEventListener("beforeprint", () => {
  document.documentElement.dataset.theme = "light";
  plotPast();
});
addEventListener("afterprint", () => {
  applyLooks();
  plotPast();
});

/* ---------- moving around ---------- */
function goTo(next, date) {
  if (scale !== next) against = null;
  scale = next;
  keep("scale", scale);
  at.setTime(date);
  bringHistory().then(() => {
    renderHistory(true);
    if (scale === "day") plotPast.reveal();
  });
}
$("earlier").append(icon("back"));
$("later").append(icon("next"));
$("earlier").addEventListener("click", () => goTo(scale, periodOf(at, -1)[0]));
$("later").addEventListener("click", () => goTo(scale, Math.min(periodOf(at, 1)[0], Date.now())));
onPick($("scales"), "scale", (chosen) => goTo(chosen, at.getTime()));
$("kinds").append(
  ...Object.entries(KINDS).map(([kind, name]) => el("button", { type: "button", data: { kind } }, name)),
);
onPick($("kinds"), "kind", (chosen) => {
  shownKind = chosen;
  renderEvents();
});
