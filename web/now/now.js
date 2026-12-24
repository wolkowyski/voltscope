/* ---------- the page of now ---------- */
const TITLES = {
  outage: L("Corte de energía", "Power outage"),
  low: L("Tensión baja", "Low voltage"),
  high: L("Tensión alta", "High voltage"),
  glitch: L("Pico o caída breve", "Short spike or dip"),
  boost: L("El UPS elevó la tensión", "The UPS raised the voltage"),
  trim: L("El UPS redujo la tensión", "The UPS lowered the voltage"),
  off: L("Tomas apagadas con energía", "Outlets off with power"),
  load: L("Cerca del límite del UPS", "Close to the limit of the UPS"),
  died: L("La PC se apagó de forma repentina", "The PC turned off suddenly"),
  silent: L("Sin datos del UPS", "No data from the UPS"),
};
const GOING_ON = {
  boost: L("El UPS está elevando la tensión", "The UPS is raising the voltage"),
  trim: L("El UPS está reduciendo la tensión", "The UPS is lowering the voltage"),
};
/** What happened, in one sentence. */
function tellEvent(e) {
  const open = !e.end && isGoing(e),
    lasted = e.end
      ? L(`Duró ${duration(e.end - e.start)}.`, `It lasted ${duration(e.end - e.start)}.`)
      : open
        ? L(
            `En curso desde hace ${duration(Date.now() - e.start)}.`,
            `${duration(Date.now() - e.start)} so far.`,
          )
        : "";
  if (e.kind === "outage") {
    const died =
      e.held != null
        ? L(` La batería resistió ${duration(e.held)}.`, ` The battery held for ${duration(e.held)}.`)
        : "";
    if (!tookPc(e)) return lasted + died;
    const seen = seenOf(e) ? duration(seenOf(e)) : "";
    return L(
      `La PC se apagó ${seen ? `a los ${seen} del corte` : "durante el corte"}.${died}`,
      `The PC turned off ${seen ? `${seen} into the outage` : "during the outage"}.${died}`,
    );
  }
  if (e.kind === "low" || e.kind === "high")
    return L(`Llegó a ${fmtV(e.worst)}. ${lasted}`, `It reached ${fmtV(e.worst)}. ${lasted}`);
  if (e.kind === "load")
    return L(
      `Llegó al ${nf0.format(e.worst)} % de su capacidad. ${lasted}`,
      `It got to ${nf0.format(e.worst)} % of what it can give. ${lasted}`,
    );
  if (e.kind === "boost")
    return L(`Sumó hasta ${fmtV(e.worst)}. ${lasted}`, `It added up to ${fmtV(e.worst)}. ${lasted}`);
  if (e.kind === "trim")
    return L(`Restó hasta ${fmtV(e.worst)}. ${lasted}`, `It took away up to ${fmtV(e.worst)}. ${lasted}`);
  if (e.kind === "died")
    return L(
      `El UPS no llegó a informar un corte. La última lectura fue de ${fmtV(e.worst)}.`,
      `The UPS had no time to tell of an outage. The last thing that was read was ${fmtV(e.worst)}.`,
    );
  if (e.kind === "glitch")
    return L(
      `Llegó a ${fmtV(e.worst)} por un instante, según el UPS.`,
      `It reached ${fmtV(e.worst)} for an instant, according to the UPS.`,
    );
  return e.kind === "silent"
    ? L(
        `${lasted} No implica que haya habido un corte de energía.`,
        `${lasted} It does not mean that there was an outage.`,
      )
    : lasted;
}
/** How much each one matters: what left you without power stands out, and what the UPS solved by itself hardly shows. */
const WEIGHT = { outage: 3, died: 3, off: 3, high: 2, low: 2, load: 2 };
/** The figure that tells it without reading: how far it got, or how long it was. */
function figureOf(e) {
  const long = e.end || isGoing(e) ? duration(untilOf(e) - e.start) : null;
  return {
    outage: () => long ?? (seenOf(e) ? duration(seenOf(e)) : "0 V"),
    off: () => long ?? "0 V",
    died: () => L("Se apagó", "Turned off"),
    low: () => fmtV(e.worst),
    high: () => fmtV(e.worst),
    glitch: () => fmtV(e.worst),
    load: () => `${nf0.format(e.worst)} %`,
    boost: () => (e.worst ? `+${fmtV(e.worst)}` : ""),
    trim: () => (e.worst ? `−${fmtV(e.worst)}` : ""),
    silent: () => long ?? "",
  }[e.kind]();
}
function eventItem(e) {
  const title = (isGoing(e) && GOING_ON[e.kind]) || TITLES[e.kind];
  return el(
    "li",
    { data: { tone: e.kind, weight: WEIGHT[e.kind] ?? 1 } },
    el("span", { className: "badge" }, icon(e.kind)),
    el("div", {}, el("strong", {}, title), el("p", {}, tellEvent(e))),
    el("b", { className: "event-figure" }, figureOf(e)),
    el(
      "div",
      { className: "event-side" },
      el("time", {}, when(e.start)),
      isKept(e.start, e.kind) &&
        el(
          "button",
          {
            type: "button",
            className: "text-link",
            data: { event: `${e.kind} ${e.start}` },
            "aria-label": L(
              `Ver detalle: ${title}, ${when(e.start)}`,
              `See it close up: ${title}, ${when(e.start)}`,
            ),
          },
          L("Ver detalle", "Close up"),
        ),
    ),
  );
}
/**
 * A list of them, with something to say at the end. While they are the same ones only their words change, so that whoever
 * is touching one does not lose it. Tells whether it was made again.
 */
function listEvents(box, events, more = "") {
  const wanted = JSON.stringify([
    events.map((e) => [e.kind, e.start, isGoing(e), when(e.start), isKept(e.start, e.kind)]),
    more,
  ]);
  if (box.dataset.has === wanted) {
    events.forEach((e, i) => {
      setText(box.children[i].querySelector("p"), tellEvent(e));
      setText(box.children[i].querySelector(".event-figure"), figureOf(e));
    });
    return false;
  }
  box.dataset.has = wanted;
  box.replaceChildren(...events.map(eventItem), ...(more ? [el("li", { className: "empty" }, more)] : []));
  return true;
}

/* What comes in, what comes out, and the step that there is between them. */
const RISES = { flat: "M0 30H120", up: "M0 50H34L86 10H120", down: "M0 10H34L86 50H120" };
function renderLevels() {
  const r = fresh(),
    by = correction(),
    outage = isOpen("outage");
  const write = (id, volts, how) => {
    spin($(id), volts == null ? "—" : nf0.format(volts));
    const { zone, name } = volts >= 50 ? how() : {};
    setText($(`${id}-zone`), name ?? (volts == null ? "" : L("sin tensión", "no voltage")));
    $(id).closest(".level").dataset.zone = zone ?? (volts == null ? "quiet" : "outage");
  };
  write("volts", r?.input, inputNow);
  write("volts-out", r?.output, () => ({ zone: zoneOf(r.output), name: ZONE_NAMES[zoneOf(r.output)] }));
  renderUse(r);
  const shape = by ? (by > 0 ? "up" : "down") : "flat";
  if ($("rise-line").getAttribute("d") !== RISES[shape]) $("rise-line").setAttribute("d", RISES[shape]);
  $("rise").dataset.does = !r ? "nothing" : outage ? (r.output >= 50 ? "battery" : "nothing") : shape;
  setText($("rise-by"), by ? `${signed(by)} V` : "");
  setText(
    $("rise-say"),
    !r
      ? "—"
      : outage
        ? r.output >= 50
          ? L("desde la batería", "from the battery")
          : "—"
        : by
          ? by > 0
            ? L("elevada", "raised")
            : L("reducida", "lowered")
          : r.output >= 50
            ? L("sin cambios", "same")
            : "—",
  );
}

/** How much is used of what the UPS can give: as it says it, and in watts. */
function renderUse(r) {
  const watts = wattsNow(),
    box = $("use");
  spin($("use-watts"), watts ? nf0.format(roundTen(watts[1])) : "—");
  setText($("use-share"), watts ? `${nf0.format(shareOf(watts[1]))} %` : "");
  setText($("use-room"), L(`de ${MOST_W} W, o ${MOST_VA} VA`, `of ${MOST_W} W, or ${MOST_VA} VA`));
  box.dataset.zone = loadTone(watts && watts[1] / MOST_W);
  box.style.setProperty("--part", placeOf(watts?.[1] ?? 0, 0, MOST_W));
}

/** The rest of what the UPS says at every moment. What is not real is marked, as on the page of the data. */
const VITALS = [
  ["hertz", "wave", L("Frecuencia", "Frequency")],
  ["charge", "battery", L("Batería, según el UPS", "Battery, as the UPS says")],
  ["temperature", "heat", L("Temperatura", "Temperature")],
];
function renderVitals() {
  const box = $("vitals");
  if (!box.childElementCount)
    box.append(
      ...VITALS.map(([fact, drawing, name]) =>
        el(
          "button",
          { type: "button", data: { fact } },
          icon(drawing),
          el("span", {}, name),
          el("b"),
          el("em"),
        ),
      ),
    );
  VITALS.forEach(([fact], i) => {
    const { value, trust } = FACTS[fact],
      item = box.children[i],
      fixed = fact === "temperature" && trust === "false";
    // In an outage the charge does go down: it is the one that Windows follows.
    item.dataset.trust = fact === "charge" && isOpen("outage") ? "rough" : trust;
    setText(item.children[2], fresh() ? value() : "—");
    setText(item.children[3], fixed ? L("valor fijo, sin sensor", "fixed value, no sensor") : "");
  });
}

/** One figure of a list of them: its name, how much, and what else there is to say. */
const tally = (name, figure, more = "", tone = null) =>
  el("div", { data: tone ? { tone } : {} }, el("dt", {}, name), el("dd", {}, figure), el("dd", {}, more));
let todayFor = "";
function renderToday() {
  const sum = sumUp(S.volts, allEvents(), midnight(), Date.now()),
    { low, high, of } = sum;
  const at = (one) =>
      one
        ? L(`Cerca de las ${clock(one.at)}`, `Around ${clock(one.at)}`)
        : L("Todavía no hay mediciones", "There are no measurements yet"),
    cuts = of.outage?.n ?? 0,
    most = Math.max(of.boost?.most ?? 0, of.trim?.most ?? 0);
  const cells = [
    [
      L("Dentro de lo normal", "Within the normal"),
      sum.seconds ? fmtShare(sum.normal / sum.seconds) : "—",
      sum.seconds
        ? L(`de ${duration(sum.seconds * 1000)} medidos`, `of ${duration(sum.seconds * 1000)} measured`)
        : "",
    ],
    [L("Mínima", "The lowest"), fmtV(low?.v), at(low), low && zoneOf(low.v)],
    [L("Máxima", "The highest"), fmtV(high?.v), at(high), high && zoneOf(high.v)],
    [
      L("El UPS corrigió", "The UPS corrected"),
      sum.corrected ? duration(sum.corrected) : L("Nada", "Nothing"),
      sum.corrected
        ? L(`Hasta ${fmtV(most)} de diferencia`, `Up to ${fmtV(most)} of difference`)
        : L("Pasó sin cambios", "It went through as it came"),
    ],
    [
      L("Cortes", "Outages"),
      nf0.format(cuts),
      cuts
        ? L(`${duration(of.outage.ms)} sin energía`, `${duration(of.outage.ms)} without power`)
        : L("Sin cortes hasta ahora", "No outages so far"),
      cuts ? "outage" : null,
    ],
    [L("Consumo", "Consumption"), ...usedSaid(sum)],
  ];
  const wanted = JSON.stringify(cells);
  if (todayFor === wanted) return;
  todayFor = wanted;
  $("today").replaceChildren(...cells.map((cell) => tally(...cell)));
}

/* Where you stand: how long it was at each voltage, over what the UPS does there. */
const RULER = [156, 284]; // the volts at its ends
/** What the UPS does from a voltage to the next one. Its ends are the ones of its manual; its steps, the ones that were measured. */
const ZONES = [
  {
    key: "lowest",
    icon: "battery",
    name: L("Batería", "On battery"),
    tone: "outage",
    from: RULER[0],
    to: UPS_LOW,
    title: L(`Menos de ${UPS_LOW} V: usa la batería`, `Under ${UPS_LOW} V: on battery`),
    told: L(
      `Se separa de la red, igual que en un corte. Es un límite del manual: con ${UPS_LOW} V todavía puede aplicar su escalón y entregar unos ${Math.round(UPS_LOW * 1.14)} V, que una fuente de PC tolera bien. Por debajo de ese valor ya no es suficiente.`,
      `It leaves the mains, as in an outage. It seems a wide margin, and it is in its manual: with ${UPS_LOW} V it can still add its step and give some ${Math.round(UPS_LOW * 1.14)} V, which a PC power supply stands well. Further down it is no longer enough.`,
    ),
  },
  {
    key: "raised",
    icon: "boost",
    name: L("Eleva", "Raises it"),
    tone: "low",
    from: UPS_LOW,
    to: RAISES,
    title: L(
      `De ${UPS_LOW} a ${RAISES} V: la eleva un escalón`,
      `${UPS_LOW} to ${RAISES} V: raises it one step`,
    ),
    told: L(
      `Suma un 14 % con el transformador, sin usar la batería, y deja de hacerlo cerca de ${LETS_GO} V. Tiene un solo escalón de elevación: los UPS de gama más alta tienen dos y corrigen con más precisión.`,
      `It adds 14 % with the transformer, without touching the battery, and lets go only near ${LETS_GO} V. It has a single step to raise it: more expensive UPS have two, and correct more finely.`,
    ),
  },
  {
    key: "same",
    icon: "next",
    name: L("Sin cambios", "Goes straight through"),
    tone: "normal",
    from: RAISES,
    to: LOWERS,
    title: L(
      `De ${RAISES} a ${LOWERS} V: pasa sin cambios`,
      `${RAISES} to ${LOWERS} V: goes straight through`,
    ),
    told: L(
      "Es la zona ideal. El UPS no modifica la tensión: solo filtra los picos y mantiene cargada la batería.",
      "It is where it is good to always be. The UPS does nothing with the voltage: it only filters the spikes and keeps the battery charged.",
    ),
  },
  {
    key: "lowered",
    icon: "trim",
    name: L("Reduce", "Lowers it"),
    tone: "high",
    from: LOWERS,
    to: UPS_HIGH,
    title: L(
      `De ${LOWERS} a ${UPS_HIGH} V: la reduce un escalón`,
      `${LOWERS} to ${UPS_HIGH} V: lowers it one step`,
    ),
    told: L(
      `Resta un 13 %: con ${UPS_HIGH} V entrega unos ${Math.round(UPS_HIGH * 0.87)} V. El resto de la instalación la recibe completa, y eso acorta la vida útil de lámparas y electrodomésticos. El punto de inicio proviene de los manuales de otros Powercom: en este UPS todavía no se registró.`,
      `It takes away 13 %: with ${UPS_HIGH} V it gives some ${Math.round(UPS_HIGH * 0.87)} V. The rest of the house gets it whole, and that shortens the life of lamps and appliances. Where it begins comes from the manuals of other Powercom: it has not been seen on this UPS yet.`,
    ),
  },
  {
    key: "highest",
    icon: "battery",
    name: L("Batería", "On battery"),
    tone: "outage",
    from: UPS_HIGH,
    to: RULER[1],
    title: L(`Más de ${UPS_HIGH} V: usa la batería`, `Over ${UPS_HIGH} V: on battery`),
    told: L(
      "Se separa de la red para proteger los equipos. Si ocurre, desconecta lo que no esté protegido por el UPS.",
      "It separates from the mains so that it does not go through. If you ever see this, unplug what is not protected.",
    ),
  },
];
/** Seconds at each voltage, two by two: each five minutes give theirs between their lowest and their highest, most of them near their average. */
function hoursAt(volts) {
  const at = new Map();
  for (const [, seconds, low, average, high] of volts) {
    const places = [];
    for (let v = Math.round(low / 2) * 2; v <= high; v += 2) {
      const far = v < average ? (average - v) / (average - low + 2) : (v - average) / (high - average + 2);
      places.push([v, 1 - far]);
    }
    const all = places.reduce((sum, [, much]) => sum + much, 0);
    for (const [v, much] of places) at.set(v, (at.get(v) ?? 0) + (seconds * much) / all);
  }
  return at;
}
let zoneAsked = null, // the one that somebody touched
  hillFor = "";
const placeOnRuler = (v) => placeOf(v, ...RULER);
$("ruler").append(
  el(
    "div",
    { className: "hill" },
    svg(
      "svg",
      { viewBox: "0 0 1000 200", preserveAspectRatio: "none", "aria-hidden": "true" },
      svg("defs", {}, svg("linearGradient", { id: "hill-colours" })),
      svg("path", { id: "hill-path", fill: "url(#hill-colours)" }),
    ),
    el("div", { className: "here out", hidden: true }, el("b")),
    el("div", { className: "here", hidden: true }, el("b")),
  ),
  el(
    "div",
    { className: "zones" },
    ZONES.map((z) =>
      el(
        "button",
        {
          type: "button",
          style: { "--share": z.to - z.from, "--zone": `var(--${z.tone})` },
          title: z.title,
          data: { zone: z.key },
        },
        icon(z.icon),
        el("span", {}, z.name),
      ),
    ),
  ),
  el(
    "div",
    { className: "edges", "aria-hidden": "true" },
    [UPS_LOW, RAISES, NOMINAL, LOWERS, UPS_HIGH].map((v) =>
      el("span", { style: { left: placeOnRuler(v) } }, v === NOMINAL ? `${v} V` : `${v}`),
    ),
  ),
  el("p", { id: "zone-told", className: "zone-told", role: "status" }),
);
function renderHill() {
  const wanted = JSON.stringify([S.volts.length, S.volts.at(-1), S.config.low, S.config.high]);
  if (hillFor === wanted) return;
  hillFor = wanted;
  const at = hoursAt(S.volts),
    most = Math.max(...at.values(), 1),
    X = (v) => ((v - RULER[0]) / (RULER[1] - RULER[0])) * 1000,
    // The square root lets see the few minutes that were far from the usual.
    points = [];
  for (let v = RULER[0] - 2; v <= RULER[1] + 2; v += 2)
    points.push([X(v), 200 - Math.sqrt((at.get(v) ?? 0) / most) * 176]);
  const curve = points
    .slice(1)
    .map(([x, y], i) => `S${(x - 6).toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join("");
  $("hill-path").setAttribute("d", `M${points[0].join(" ")}${curve}V200H0Z`);
  const { low, high } = S.config;
  $("hill-colours").replaceChildren(
    ...[
      [low, "low"],
      [low, "normal"],
      [high, "normal"],
      [high, "high"],
    ].map(([v, tone]) => svg("stop", { offset: placeOnRuler(v), style: `stop-color: var(--${tone})` })),
  );
}
function renderRuler() {
  renderHill();
  const r = fresh(),
    [out, here] = $("ruler").querySelectorAll(".here"),
    by = correction();
  here.hidden = !r || r.input < 50;
  out.hidden = here.hidden || !by;
  if (!here.hidden) {
    here.style.setProperty("--at", parseFloat(placeOnRuler(r.input)));
    out.style.setProperty("--at", parseFloat(placeOnRuler(r.output)));
    setText(here.firstChild, L(`Entrada ${fmtV(r.input)}`, `In: ${fmtV(r.input)}`));
    setText(out.firstChild, L(`Salida ${fmtV(r.output)}`, `Out: ${fmtV(r.output)}`));
    // Near an end its name would leave the page.
    for (const one of [here, out])
      one.dataset.side = one.style.getPropertyValue("--at") > 50 ? "right" : "left";
  }
  // While it corrects, it is still in that zone even if what comes in left it.
  const now = !r
      ? null
      : by
        ? ZONES[by > 0 ? 1 : 3]
        : r.input < 50
          ? ZONES[0]
          : ZONES.find((z) => r.input < z.to || z.key === "highest"),
    told = ZONES.find((z) => z.key === zoneAsked) ?? now;
  for (const b of $("ruler").querySelectorAll("[data-zone]")) {
    b.toggleAttribute("data-now", b.dataset.zone === now?.key);
    b.setAttribute("aria-pressed", b.dataset.zone === told?.key);
  }
  const key = `${told?.key} ${told === now}`;
  if ($("zone-told").dataset.for === key) return;
  $("zone-told").dataset.for = key;
  $("zone-told").replaceChildren(
    ...(told
      ? [
          el(
            "strong",
            {},
            told === now ? L(`Ahora. ${told.title}. `, `Now. ${told.title}. `) : `${told.title}. `,
          ),
          told.told,
        ]
      : [
          L(
            "Selecciona una zona para ver qué hace el UPS en ella.",
            "Touch a zone to know what the UPS does there.",
          ),
        ]),
  );
}
$("ruler").addEventListener("click", (e) => {
  const key = e.target.closest("[data-zone]")?.dataset.zone;
  if (!key) return;
  zoneAsked = key;
  renderRuler();
});

let newest = null; // the last thing that is on the list: whatever comes after it is told with a flash
function renderLatest() {
  const events = allEvents().slice(0, 5),
    none = L(
      "Sin eventos hasta ahora. Los cortes y las tensiones altas o bajas se registran aquí.",
      "Nothing unusual so far. Outages, high and low voltages will be written down here.",
    );
  if (!listEvents($("latest"), events, events.length ? "" : none)) return;
  events.forEach((e, i) =>
    $("latest").children[i].classList.toggle("fresh", newest != null && e.start > newest),
  );
  newest = events[0]?.start ?? 0;
}

/** After an outage that turned the PC off, nothing is measured until somebody opens VoltScope, unless it starts alone. */
function renderAlone() {
  const box = $("alone");
  if (box.dataset.done) return;
  box.hidden =
    startsAlone !== false ||
    !allEvents().some((e) => (tookPc(e) || e.kind === "died") && Date.now() - e.start < 7 * 864e5);
}
$("alone-on").addEventListener("click", async () => {
  const why = await send("/autostart", "on");
  setText($("alone-say"), why || L("Listo: se inicia con la PC.", "Done: it starts with the PC."));
  if (why) return;
  startsAlone = true;
  $("alone").dataset.done = "yes";
  $("alone-on").hidden = true;
});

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
      ? L("VoltScope no responde", "VoltScope does not answer")
      : pretending
        ? pretending.name
        : r
          ? L("En vivo", "Live")
          : S.now?.connected
            ? L("El UPS no responde", "The UPS does not answer")
            : L("UPS desconectado", "UPS disconnected"),
  );
  const said = r
    ? [nf0.format(r.input), by ? (by > 0 ? "boost" : "trim") : "next", `${nf0.format(r.output)} V`]
    : [];
  if ($("glance").dataset.for !== said.join()) {
    $("glance").dataset.for = said.join();
    $("glance").replaceChildren(...said.map((one, i) => (i === 1 ? icon(one) : el("b", {}, one))));
  }
  document.title = pretending
    ? `${pretending.name}, VoltScope`
    : r
      ? `${nf0.format(r.input)} V, VoltScope`
      : "VoltScope";
}
function renderNow() {
  renderTop();
  if ($("ahora").hidden) return;
  const { title, more } = pretending?.said() ?? status();
  setText($("verdict"), title);
  setText($("verdict-more"), more);
  renderLevels();
  $("vitals").hidden = !!pretending;
  if (pretending) {
    renderCallouts();
    return;
  }
  renderVitals();
  renderDiagram();
  renderToday();
  renderCallouts();
  renderRuler();
  renderLatest();
  renderAlone();
  renderBattery();
}
