/* ---------- the page of now ---------- */
const ICONS = {
  outage: "M11 1 4 11h5l-1 8 8-11h-5l1-7M2 2l16 16",
  low: "M10 3v13M5 11l5 5 5-5",
  high: "M10 17V4M5 9l5-5 5 5",
  glitch: "M1 10h5l3-8 3 16 3-8h4",
  off: "M10 2v7M5 5a7 7 0 1 0 10 0",
  silent: "M3 3l14 14M7 5h6v5M5 8v3a5 5 0 0 0 7 4M10 16v3",
};
const TITLES = {
  outage: "Corte de luz",
  low: "Tensión baja",
  high: "Tensión alta",
  glitch: "Pico o caída breve",
  off: "Tomas apagadas con luz",
  silent: "Sin datos del UPS",
};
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
  if (e.kind === "glitch") return `Llegó a ${fmtV(e.worst)} por un instante, según el UPS.`;
  return e.kind === "silent" ? `${lasted} No quiere decir que se haya cortado la luz.` : lasted;
}
function eventItem(e) {
  const item = el(
    "li",
    {},
    svg("svg", { viewBox: "0 0 20 20", "aria-hidden": "true" }, svg("path", { d: ICONS[e.kind] })),
    el("div", {}, el("strong", {}, TITLES[e.kind]), el("p", {}, tellEvent(e))),
    el("time", {}, when(e.start)),
  );
  item.dataset.tone = e.kind;
  return item;
}
/** Newest first, with what is still going on. */
function allEvents() {
  const open = S.now?.open ?? [],
    known = new Set(open.map((e) => `${e.kind}${e.start}`));
  return [...S.events.filter((e) => !known.has(`${e.kind}${e.start}`)), ...open].sort(
    (a, b) => b.start - a.start,
  );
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
    "Los equipos siguen andando y el UPS puede subirla un escalón. Si pasa seguido, vale la pena reclamarle a la distribuidora: el historial te sirve de registro, aunque no reemplaza a su medición.",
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
      const b = el(
        "button",
        {
          type: "button",
          style: { "--share": share, "--zone": `var(--${z.tone})` },
          title: z.name,
          "aria-label": z.name,
        },
        z.name,
      );
      b.dataset.zone = z.key;
      return b;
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
        el("div", { className: "today", hidden: true }),
        el("div", { className: "here", hidden: true }, el("b")),
      ),
      el("p", { id: "zone-told", className: "note", role: "status" }),
    );
  }
  const v = reading("input"),
    t = today(),
    here = box.querySelector(".here"),
    span = box.querySelector(".today");
  here.hidden = v == null || isOpen("silent") != null;
  span.hidden = !t;
  if (v != null) {
    here.style.left = place(v);
    setText(here.firstChild, `Ahora ${fmtV(v)}`);
  }
  if (t) {
    span.style.left = place(t[0]);
    span.style.width = `calc(${place(t[1])} - ${place(t[0])})`;
    span.title = `Hoy, de ${t[0]} a ${t[1]} V`;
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
        { className: "note" },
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
      { className: "battery-said", style: { color: spent ? "var(--outage)" : "var(--normal)" } },
      spent ? "Está agotada: hay que cambiarla" : "Respondió bien en el último corte",
    ),
    el(
      "p",
      { className: "note" },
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

function renderNow() {
  const { tone, title, more } = status(),
    r = S.now?.reading,
    blind = ["silent", "wait"].includes(tone);
  document.body.dataset.tone = tone;
  setText($("volts"), blind || !r ? "—" : nf0.format(r.input));
  setText($("verdict"), title);
  setText($("verdict-more"), more);
  const answers = S.alive && r && !blind;
  document.body.dataset.answers = answers ? "yes" : "no";
  setText(
    $("link-text"),
    !S.alive
      ? "VoltScope no contesta"
      : answers
        ? "El UPS contesta"
        : S.now?.connected
          ? "El UPS no contesta"
          : "UPS desconectado",
  );
  document.title = answers ? `${nf0.format(r.input)} V, VoltScope` : "VoltScope";
  if ($("ahora").hidden) return;
  renderCallouts();
  renderRuler();
  renderLatest();
  renderBattery();
}
