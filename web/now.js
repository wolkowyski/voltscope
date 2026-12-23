/* ---------- the page of now ---------- */
const TITLES = {
  outage: L("Corte de luz", "Power outage"),
  low: L("Tensión baja", "Low voltage"),
  high: L("Tensión alta", "High voltage"),
  glitch: L("Pico o caída breve", "Short spike or dip"),
  boost: L("El UPS subió la tensión", "The UPS raised the voltage"),
  trim: L("El UPS bajó la tensión", "The UPS lowered the voltage"),
  off: L("Tomas apagadas con luz", "Outlets off with power"),
  load: L("Cerca del límite del UPS", "Close to the limit of the UPS"),
  died: L("La PC se apagó de golpe", "The PC turned off suddenly"),
  silent: L("Sin datos del UPS", "No data from the UPS"),
};
const GOING_ON = {
  boost: L("El UPS está subiendo la tensión", "The UPS is raising the voltage"),
  trim: L("El UPS está bajando la tensión", "The UPS is lowering the voltage"),
};
/** What happened, in one sentence. */
function tellEvent(e) {
  const open = !e.end && isGoing(e),
    lasted = e.end
      ? L(`Duró ${duration(e.end - e.start)}.`, `It lasted ${duration(e.end - e.start)}.`)
      : open
        ? L(`Lleva ${duration(Date.now() - e.start)}.`, `${duration(Date.now() - e.start)} so far.`)
        : "";
  if (e.kind === "outage") {
    const died =
      e.held != null
        ? L(` La batería aguantó ${duration(e.held)}.`, ` The battery held for ${duration(e.held)}.`)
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
      `Llegó al ${nf0.format(e.worst)} % de lo que puede dar. ${lasted}`,
      `It got to ${nf0.format(e.worst)} % of what it can give. ${lasted}`,
    );
  if (e.kind === "boost")
    return L(`Le sumó hasta ${fmtV(e.worst)}. ${lasted}`, `It added up to ${fmtV(e.worst)}. ${lasted}`);
  if (e.kind === "trim")
    return L(`Le sacó hasta ${fmtV(e.worst)}. ${lasted}`, `It took away up to ${fmtV(e.worst)}. ${lasted}`);
  if (e.kind === "died")
    return L(
      `El UPS no llegó a avisar de un corte. Lo último que se leyó fue ${fmtV(e.worst)}.`,
      `The UPS had no time to tell of an outage. The last thing that was read was ${fmtV(e.worst)}.`,
    );
  if (e.kind === "glitch")
    return L(
      `Llegó a ${fmtV(e.worst)} por un instante, según el UPS.`,
      `It reached ${fmtV(e.worst)} for an instant, according to the UPS.`,
    );
  return e.kind === "silent"
    ? L(
        `${lasted} No quiere decir que se haya cortado la luz.`,
        `${lasted} It does not mean that there was an outage.`,
      )
    : lasted;
}
function eventItem(e) {
  const title = (isGoing(e) && GOING_ON[e.kind]) || TITLES[e.kind];
  return el(
    "li",
    { data: { tone: e.kind } },
    icon(e.kind),
    el("div", {}, el("strong", {}, title), el("p", {}, tellEvent(e))),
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
              `Ver de cerca: ${title}, ${when(e.start)}`,
              `See it close up: ${title}, ${when(e.start)}`,
            ),
          },
          L("Ver de cerca", "Close up"),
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
    events.forEach((e, i) => setText(box.children[i].querySelector("p"), tellEvent(e)));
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
      ? ""
      : outage
        ? r.output >= 50
          ? L("desde la batería", "from the battery")
          : ""
        : by
          ? by > 0
            ? L("la sube", "raised")
            : L("la baja", "lowered")
          : r.output >= 50
            ? L("pasa igual", "same")
            : "",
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
    [L("La más baja", "The lowest"), fmtV(low?.v), at(low), low && zoneOf(low.v)],
    [L("La más alta", "The highest"), fmtV(high?.v), at(high), high && zoneOf(high.v)],
    [
      L("El UPS corrigió", "The UPS corrected"),
      sum.corrected ? duration(sum.corrected) : L("Nada", "Nothing"),
      sum.corrected
        ? L(`Hasta ${fmtV(most)} de diferencia`, `Up to ${fmtV(most)} of difference`)
        : L("Pasó como venía", "It went through as it came"),
    ],
    [
      L("Cortes", "Outages"),
      nf0.format(cuts),
      cuts
        ? L(`${duration(of.outage.ms)} sin luz`, `${duration(of.outage.ms)} without power`)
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

const RULER = [150, 290]; // the volts at its ends
const ZONES = [
  { key: "lowest", name: L("A batería", "On battery"), tone: "outage", to: () => UPS_LOW },
  { key: "low", name: L("Baja", "Low"), tone: "low", to: () => S.config.low },
  { key: "normal", name: "Normal", tone: "normal", to: () => S.config.high },
  { key: "high", name: L("Alta", "High"), tone: "high", to: () => UPS_HIGH },
  { key: "highest", name: L("A batería", "On battery"), tone: "outage", to: () => RULER[1] },
];
const ZONE_TOLD = {
  lowest: [
    L("Demasiado baja", "Too low"),
    L(
      "Por debajo de 165 V el UPS deja de usar la red y pasa a batería, igual que en un corte.",
      "Below 165 V the UPS stops using the mains and goes to its battery, as in an outage.",
    ),
  ],
  low: [
    L("Baja", "Low"),
    L(
      "Los equipos siguen andando. Cerca de los 200 V, el UPS empieza a subirla un escalón para las tomas negras. Es común cuando hace calor y todo el barrio prende el aire: en Historial podés ver a qué hora del día pasa más.",
      "The devices go on working. Near 200 V, the UPS begins to raise it one step for the black outlets. It is common when it is hot and the whole neighbourhood turns the air conditioning on: in History you can see at what time of the day it happens most.",
    ),
  ],
  normal: [
    "Normal",
    L(
      "Es donde tendría que estar siempre. Moverse unos volts dentro de esta zona no es ningún problema.",
      "It is where it should always be. Moving a few volts within this zone is no problem at all.",
    ),
  ],
  high: [
    L("Alta", "High"),
    L(
      "Exige a las fuentes y acorta la vida de lámparas y electrodomésticos. Cerca de los 240 V, el UPS la baja un escalón para las tomas negras, pero el resto de la casa la recibe entera.",
      "It strains power supplies and shortens the life of lamps and appliances. Near 240 V, the UPS lowers it one step for the black outlets, but the rest of the house gets it whole.",
    ),
  ],
  highest: [
    L("Demasiado alta", "Too high"),
    L(
      "Por encima de 275 V el UPS se separa de la red y pasa a batería. Si llegás a ver esto, desenchufá lo que no esté protegido.",
      "Above 275 V the UPS separates from the mains and goes to its battery. If you ever see this, unplug what is not protected.",
    ),
  ],
};
let rulerFor = "";
function renderRuler() {
  const box = $("ruler"),
    place = (v) => placeOf(v, ...RULER),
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
        L(
          "La marca de abajo va de la más baja a la más alta de hoy.",
          "The mark below goes from the lowest to the highest of today.",
        ),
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
    setText(here.firstChild, L(`Entra ${fmtV(r.input)}`, `In ${fmtV(r.input)}`));
    setText(out.firstChild, L(`Sale ${fmtV(r.output)}`, `Out ${fmtV(r.output)}`));
  }
  today.hidden = !low;
  if (low) {
    today.style.left = place(low.v);
    today.style.width = `calc(${place(high.v)} - ${place(low.v)})`;
    today.title = L(`Hoy, ${between(low.v, high.v)}`, `Today, ${between(low.v, high.v)}`);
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
  const wanted = last ? [last.start, last.curve.length, last.held, last.end, tookPc(last)].join() : "none";
  if (box.dataset.for === wanted) return;
  box.dataset.for = wanted;
  if (!last) {
    box.replaceChildren(
      el("p", { className: "battery-said" }, L("Todavía no se puede saber", "It cannot be known yet")),
      el(
        "p",
        {},
        L(
          "Con luz, el UPS muestra la tensión del cargador y marca 100 % aunque la batería esté agotada. En el próximo corte, VoltScope va a medir cómo responde y te lo va a mostrar acá.",
          "With power, the UPS shows the voltage of the charger and says 100 % even if the battery is spent. In the next outage, VoltScope will measure how it responds and show it here.",
        ),
      ),
    );
    return;
  }
  const { curve, held } = last,
    first = curve[0][1],
    lowest = Math.min(...curve.map((p) => p[1])),
    long = seenOf(last),
    died = tookPc(last);
  // Nobody turns a PC off in so few seconds: it was left without power.
  const spent = (held != null && held < 60000) || (lowest < 11 && long < 60000) || (died && long < 15000);
  const X = (t) => 34 + (t / Math.max(long, 1000)) * 350,
    Y = (v) => 12 + ((14 - Math.min(Math.max(v, 9), 14)) / 5) * 104;
  box.replaceChildren(
    el(
      "p",
      { className: "battery-said", data: { tone: spent ? "outage" : "normal" } },
      spent
        ? L("Está agotada: hay que cambiarla", "It is spent: it has to be replaced")
        : L("Respondió bien en el último corte", "It responded well in the last outage"),
    ),
    el(
      "p",
      {},
      L(
        `${when(last.start)}: pasó de ${fmtV1(first)} a ${fmtV1(lowest)} en ${duration(long)}${held != null ? `, y aguantó ${duration(held)} en total` : died ? ", y ahí se apagó la PC" : ""}.`,
        `${when(last.start)}: it went from ${fmtV1(first)} to ${fmtV1(lowest)} in ${duration(long)}${held != null ? `, and it held for ${duration(held)} in all` : died ? ", and there the PC turned off" : ""}.`,
      ),
    ),
    svg(
      "svg",
      {
        class: "curve",
        viewBox: "0 0 400 140",
        role: "img",
        "aria-label": L(
          `Tensión de la batería durante el corte, de ${fmtV1(first)} a ${fmtV1(lowest)}`,
          `Voltage of the battery during the outage, from ${fmtV1(first)} to ${fmtV1(lowest)}`,
        ),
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
      svg("text", { x: 34, y: 136 }, L("Se corta la luz", "The power goes out")),
      svg("text", { x: 392, y: 136, "text-anchor": "end" }, duration(long)),
    ),
  );
}

let newest = null; // the last thing that is on the list: whatever comes after it is told with a flash
function renderLatest() {
  const events = allEvents().slice(0, 5),
    none = L(
      "Nada raro hasta ahora. Los cortes, las subas y las bajas van a quedar anotados acá.",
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
  setText($("alone-say"), why || L("Listo: arranca con la PC.", "Done: it starts with the PC."));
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
      ? L("VoltScope no contesta", "VoltScope does not answer")
      : r
        ? L("En vivo", "Live")
        : S.now?.connected
          ? L("El UPS no contesta", "The UPS does not answer")
          : L("UPS desconectado", "UPS disconnected"),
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
  renderAlone();
  renderBattery();
}
