/* ---------- the page of now ---------- */
const TITLES = {
  outage: "Corte de luz",
  low: "Tensión baja",
  high: "Tensión alta",
  glitch: "Pico o caída breve",
  boost: "El UPS subió la tensión",
  trim: "El UPS bajó la tensión",
  off: "Tomas apagadas con luz",
  silent: "Sin datos del UPS",
};
const GOING_ON = { boost: "El UPS está subiendo la tensión", trim: "El UPS está bajando la tensión" };
/** What happened, in one sentence. */
function tellEvent(e) {
  const open = !e.end && isOpen(e.kind)?.start === e.start,
    lasted = e.end
      ? `Duró ${duration(e.end - e.start)}.`
      : open
        ? `Lleva ${duration(Date.now() - e.start)}.`
        : "";
  if (e.kind === "outage") {
    const died = e.held != null ? ` La batería aguantó ${duration(e.held)}.` : "";
    return e.end || open ? lasted + died : `La PC se apagó durante el corte.${died}`;
  }
  if (e.kind === "low" || e.kind === "high") return `Llegó a ${fmtV(e.worst)}. ${lasted}`;
  if (e.kind === "boost") return `Le sumó hasta ${fmtV(e.worst)}. ${lasted}`;
  if (e.kind === "trim") return `Le sacó hasta ${fmtV(e.worst)}. ${lasted}`;
  if (e.kind === "glitch") return `Llegó a ${fmtV(e.worst)} por un instante, según el UPS.`;
  return e.kind === "silent" ? `${lasted} No quiere decir que se haya cortado la luz.` : lasted;
}
function eventItem(e) {
  const title = (isOpen(e.kind)?.start === e.start && GOING_ON[e.kind]) || TITLES[e.kind];
  return el(
    "li",
    { data: { tone: e.kind } },
    icon(e.kind),
    el("div", {}, el("strong", {}, title), el("p", {}, tellEvent(e))),
    el("time", {}, when(e.start)),
  );
}

/* What comes in, what comes out, and the step that there is between them. */
const RISES = { flat: "M0 30H120", up: "M0 50H34L86 10H120", down: "M0 10H34L86 50H120" };
function renderLevels() {
  const r = fresh(),
    by = correction(),
    outage = isOpen("outage");
  const write = (id, volts) => {
    setText($(id), volts == null ? "—" : nf0.format(volts));
    const zone = volts >= 50 ? zoneOf(volts) : null;
    setText($(`${id}-zone`), zone ? ZONE_NAMES[zone] : volts == null ? "" : "sin tensión");
    $(id).closest(".level").dataset.zone = zone ?? (volts == null ? "quiet" : "outage");
  };
  write("volts", r?.input);
  write("volts-out", r?.output);
  const shape = by ? (by > 0 ? "up" : "down") : "flat";
  if ($("rise-line").getAttribute("d") !== RISES[shape]) $("rise-line").setAttribute("d", RISES[shape]);
  $("rise").dataset.does = !r ? "nothing" : outage ? (r.output >= 50 ? "battery" : "nothing") : shape;
  setText($("rise-by"), by ? `${signed(by)} V` : "");
  setText(
    $("rise-say"),
    !r
      ? ""
      : outage
        ? r.output >= 50
          ? "desde la batería"
          : ""
        : by
          ? by > 0
            ? "la sube"
            : "la baja"
          : r.output >= 50
            ? "pasa igual"
            : "",
  );
}

/** One figure of a list of them: its name, how much, and what else there is to say. */
const tally = (name, figure, more = "", tone = null) =>
  el("div", { data: tone ? { tone } : {} }, el("dt", {}, name), el("dd", {}, figure), el("dd", {}, more));
let todayFor = "";
function renderToday() {
  const sum = sumUp(S.volts, allEvents(), midnight(), Date.now()),
    { low, high, of } = sum;
  const at = (one) => (one ? `Cerca de las ${clock(one.at)}` : "Todavía no hay mediciones"),
    cuts = of.outage?.n ?? 0,
    most = Math.max(of.boost?.most ?? 0, of.trim?.most ?? 0);
  const cells = [
    [
      "Dentro de lo normal",
      sum.seconds ? fmtShare(sum.normal / sum.seconds) : "—",
      sum.seconds ? `de ${duration(sum.seconds * 1000)} medidos` : "",
    ],
    ["La más baja", fmtV(low?.v), at(low), low && zoneOf(low.v)],
    ["La más alta", fmtV(high?.v), at(high), high && zoneOf(high.v)],
    [
      "El UPS corrigió",
      sum.corrected ? duration(sum.corrected) : "Nada",
      sum.corrected ? `Hasta ${fmtV(most)} de diferencia` : "Pasó como venía",
    ],
    [
      "Cortes",
      nf0.format(cuts),
      cuts ? `${duration(of.outage.ms)} sin luz` : "Sin cortes hasta ahora",
      cuts ? "outage" : null,
    ],
  ];
  const wanted = JSON.stringify(cells);
  if (todayFor === wanted) return;
  todayFor = wanted;
  $("today").replaceChildren(...cells.map((cell) => tally(...cell)));
}

const RULER = [150, 290]; // the volts at its ends
const ZONES = [
  { key: "lowest", name: "A batería", tone: "outage", to: () => UPS_LOW },
  { key: "low", name: "Baja", tone: "low", to: () => S.config.low },
  { key: "normal", name: "Normal", tone: "normal", to: () => S.config.high },
  { key: "high", name: "Alta", tone: "high", to: () => UPS_HIGH },
  { key: "highest", name: "A batería", tone: "outage", to: () => RULER[1] },
];
const ZONE_TOLD = {
  lowest: [
    "Demasiado baja",
    "Por debajo de 165 V el UPS deja de usar la red y pasa a batería, igual que en un corte.",
  ],
  low: [
    "Baja",
    "Los equipos siguen andando y el UPS la sube un escalón para las tomas negras. Si pasa seguido, vale la pena reclamarle a la distribuidora: el historial te sirve de registro, aunque no reemplaza a su medición.",
  ],
  normal: [
    "Normal",
    "Es donde tendría que estar siempre. Moverse unos volts dentro de esta zona no es ningún problema.",
  ],
  high: [
    "Alta",
    "Exige a las fuentes y acorta la vida de lámparas y electrodomésticos. El UPS puede bajarla un escalón para las tomas negras, pero el resto de la casa la recibe entera.",
  ],
  highest: [
    "Demasiado alta",
    "Por encima de 275 V el UPS se separa de la red y pasa a batería. Si llegás a ver esto, desenchufá lo que no esté protegido.",
  ],
};
let rulerFor = "";
function renderRuler() {
  const box = $("ruler"),
    place = (v) => `${Math.min(Math.max((v - RULER[0]) / (RULER[1] - RULER[0]), 0), 1) * 100}%`,
    wanted = `${S.config.low},${S.config.high}`;
  if (rulerFor !== wanted) {
    rulerFor = wanted;
    let from = RULER[0];
    const zones = ZONES.map((z) => {
      const share = z.to() - from;
      from = z.to();
      return el(
        "button",
        {
          type: "button",
          style: { "--share": share, "--zone": `var(--${z.tone})` },
          title: z.name,
          "aria-label": z.name,
          data: { zone: z.key },
        },
        z.name,
      );
    });
    const edges = [UPS_LOW, S.config.low, NOMINAL, S.config.high, UPS_HIGH].map((v) =>
      el("span", { className: "edge", style: { left: place(v) } }, `${v}`),
    );
    box.replaceChildren(
      el(
        "div",
        { className: "scale" },
        el("div", { className: "zones" }, ...zones),
        ...edges,
        el("div", { className: "span-today", hidden: true }),
        el("div", { className: "here", hidden: true }, el("b")),
        el("div", { className: "here out", hidden: true }, el("b")),
      ),
      el(
        "p",
        { id: "zone-told", className: "note foot", role: "status" },
        "La marca de abajo va de la más baja a la más alta de hoy.",
      ),
    );
  }
  const r = fresh(),
    [here, out] = box.querySelectorAll(".here"),
    today = box.querySelector(".span-today"),
    { low, high } = sumUp(S.volts, [], midnight(), Date.now());
  here.hidden = !r;
  out.hidden = !correction();
  if (r) {
    here.style.left = place(r.input);
    out.style.left = place(r.output);
    setText(here.firstChild, `Entra ${fmtV(r.input)}`);
    setText(out.firstChild, `Sale ${fmtV(r.output)}`);
  }
  today.hidden = !low;
  if (low) {
    today.style.left = place(low.v);
    today.style.width = `calc(${place(high.v)} - ${place(low.v)})`;
    today.title = `Hoy, ${between(low.v, high.v)}`;
  }
}
$("ruler").addEventListener("click", (e) => {
  const key = e.target.dataset?.zone;
  if (!key) return;
  for (const b of $("ruler").querySelectorAll("[data-zone]"))
    b.toggleAttribute("aria-current", b === e.target);
  $("zone-told").replaceChildren(el("strong", {}, `${ZONE_TOLD[key][0]}. `), ZONE_TOLD[key][1]);
});

/** Only an outage says how the battery is: this tells what it did in the last one. */
function renderBattery() {
  const box = $("battery"),
    last = allEvents().find((e) => e.kind === "outage" && e.curve.length > 1);
  const wanted = last ? `${last.start},${last.curve.length},${last.held},${last.end}` : "none";
  if (box.dataset.for === wanted) return;
  box.dataset.for = wanted;
  if (!last) {
    box.replaceChildren(
      el("p", { className: "battery-said" }, "Todavía no se puede saber"),
      el(
        "p",
        {},
        "Con luz, el UPS muestra la tensión del cargador y marca 100 % aunque la batería esté agotada. En el próximo corte, VoltScope va a medir cómo responde y te lo va a mostrar acá.",
      ),
    );
    return;
  }
  const { curve, held } = last,
    first = curve[0][1],
    lowest = Math.min(...curve.map((p) => p[1])),
    long = curve.at(-1)[0];
  const spent = (held != null && held < 60000) || (lowest < 11 && long < 60000);
  const X = (t) => 34 + (t / Math.max(long, 1000)) * 350,
    Y = (v) => 12 + ((14 - Math.min(Math.max(v, 9), 14)) / 5) * 104;
  box.replaceChildren(
    el(
      "p",
      { className: "battery-said", data: { tone: spent ? "outage" : "normal" } },
      spent ? "Está agotada: hay que cambiarla" : "Respondió bien en el último corte",
    ),
    el(
      "p",
      {},
      `${when(last.start)}: pasó de ${fmtV1(first)} a ${fmtV1(lowest)} en ${duration(long)}${held != null ? `, y aguantó ${duration(held)} en total` : ""}.`,
    ),
    svg(
      "svg",
      {
        class: "curve",
        viewBox: "0 0 400 140",
        role: "img",
        "aria-label": `Tensión de la batería durante el corte, de ${fmtV1(first)} a ${fmtV1(lowest)}`,
      },
      ...[14, 12, 10].flatMap((v) => [
        svg("line", { class: v === 10 ? "dead" : "axis", x1: 34, x2: 392, y1: Y(v), y2: Y(v) }),
        svg("text", { x: 0, y: Y(v) + 4 }, `${v} V`),
      ]),
      svg("polyline", {
        class: "line",
        points: curve.map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(" "),
      }),
      ...(curve.length < 30 ? curve.map(([t, v]) => svg("circle", { cx: X(t), cy: Y(v), r: 3.5 })) : []),
      svg("text", { x: 34, y: 136 }, "Se corta la luz"),
      svg("text", { x: 392, y: 136, "text-anchor": "end" }, duration(long)),
    ),
  );
}

let latestFor = "";
function renderLatest() {
  const events = allEvents().slice(0, 5),
    wanted = JSON.stringify([
      events.map((e) => [e.start, e.end]),
      S.now?.open.length ? Math.floor(Date.now() / 1000) : 0,
    ]);
  if (wanted === latestFor) return;
  latestFor = wanted;
  $("latest").replaceChildren(
    ...(events.length
      ? events.map(eventItem)
      : [
          el(
            "li",
            { className: "empty" },
            "Nada raro hasta ahora. Los cortes, las subas y las bajas van a quedar anotados acá.",
          ),
        ]),
  );
}

/** What shows on every page: the colour of everything, the figures at the top and the title. */
function renderTop() {
  const { tone } = status(),
    r = fresh(),
    by = correction();
  document.body.dataset.tone = tone;
  document.body.dataset.answers = r ? "yes" : "no";
  setText(
    $("link-text"),
    !S.alive
      ? "VoltScope no contesta"
      : r
        ? "En vivo"
        : S.now?.connected
          ? "El UPS no contesta"
          : "UPS desconectado",
  );
  const said = r
    ? [nf0.format(r.input), by ? (by > 0 ? "boost" : "trim") : "next", `${nf0.format(r.output)} V`]
    : [];
  if ($("glance").dataset.for !== said.join()) {
    $("glance").dataset.for = said.join();
    $("glance").replaceChildren(...said.map((one, i) => (i === 1 ? icon(one) : el("b", {}, one))));
  }
  document.title = r ? `${nf0.format(r.input)} V, VoltScope` : "VoltScope";
}
function renderNow() {
  renderTop();
  if ($("ahora").hidden) return;
  const { title, more } = status();
  setText($("verdict"), title);
  setText($("verdict-more"), more);
  renderLevels();
  renderToday();
  renderCallouts();
  renderRuler();
  renderLatest();
  renderBattery();
}
