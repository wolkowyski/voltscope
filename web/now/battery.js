/* ---------- the battery ---------- */
const DAY_MS = 864e5,
  LIFE_YEARS = 3, // what its manual gives it, at 25 °C
  LIFE_MONTHS = LIFE_YEARS * 12;
/** The batteries that the UPS had, as they were written down: the last one is the one of now. */
const batteries = () =>
  S.config.batteries
    .split("|")
    .filter(Boolean)
    .map((text) => ({ text, at: new Date(`${text.slice(0, 10)}T00:00`).getTime(), name: text.slice(11) }))
    .sort((a, b) => a.at - b.at);
/** The outages that a battery faced since it was put in, newest first. */
const facedBy = (battery) =>
  allEvents().filter((e) => e.kind === "outage" && !isGoing(e) && e.start >= (battery?.at ?? 0));
/** The ones where it could be seen how it responded. */
const cutsOf = (battery) => facedBy(battery).filter((e) => e.curve?.length > 1);
/** Whether what it did in an outage is the one of a spent battery. Nobody turns a PC off in so few seconds: it was left without power. */
function isSpent(e) {
  const long = seenOf(e),
    lowest = Math.min(...(e.curve ?? []).map((p) => p[1]));
  return (e.held != null && e.held < 60000) || (lowest < 11 && long < 60000) || (tookPc(e) && long < 15000);
}
/** What is known of the one of now: "unknown", "spent" or "fine", and the outage that told it. */
function batteryNow() {
  // One that turned the PC off before anything else could be read also tells.
  const cut = facedBy(batteries().at(-1)).find((e) => e.curve?.length > 1 || tookPc(e));
  return { cut, state: !cut ? "unknown" : isSpent(cut) ? "spent" : "fine" };
}
/** "pasó de 13,6 a 10,3 V en 5 s, y ahí se apagó la PC" */
function toldCut(e) {
  if (!(e.curve?.length > 1)) return L("la PC se apagó de inmediato", "the PC turned off at once");
  const volts = e.curve.map((p) => p[1]),
    [first, lowest] = [volts[0], Math.min(...volts)].map(fmtV1),
    long = duration(seenOf(e)),
    held = e.held != null ? duration(e.held) : null;
  return L(
    `pasó de ${first} a ${lowest} en ${long}${held ? `, y resistió ${held} en total` : tookPc(e) ? ", y se apagó la PC" : ""}`,
    `it went from ${first} to ${lowest} in ${long}${held ? `, and it held for ${held} in all` : tookPc(e) ? ", and there the PC turned off" : ""}`,
  );
}

/* How it looks: its cells can be seen through its case. */
const CELL_AT = [50, 57, 97],
  CELL_HALF = [30, 46, 66];
const cellSight = { open: 0, wanted: 0 };
const cellStill = stillOf("cell-view", "ahora", (time, drawing) => {
  const { wanted, open } = cellSight;
  cellSight.open = motionOn()
    ? open + Math.sign(wanted - open) * Math.min(Math.abs(wanted - open), 0.06)
    : wanted;
  const outage = isOpen("outage"),
    works = fresh()?.output >= 50,
    area = narrow.matches ? [0.03, 0.05, 0.97, 0.7] : [0.03, 0.05, 0.97, 0.84];
  return {
    only: "battery",
    yaw: -1.02 + Math.sin(time * 0.3) * 0.28,
    pitch: 0.36,
    ghost: 1,
    area,
    zoom: { at: CELL_AT, half: CELL_HALF, far: drawing.farFrom(CELL_HALF, area), k: 1 },
    opened: { key: "battery", k: cellSight.open },
    // What the charger gives it comes in through its red terminal, and in an outage it goes out.
    bits: (dye) =>
      !fresh() || (outage && !works)
        ? []
        : Array.from({ length: outage ? 7 : 3 }, (_, i) => {
            const n = outage ? 7 : 3,
              t = (i / n + time * (outage ? 0.5 : 0.16)) % 1,
              k = outage ? t : 1 - t,
              edge = Math.min(t, 1 - t) * 5;
            return [
              Solids.bezier(
                [
                  [29, 109, 158],
                  [29, 124, 160],
                  [26, 132, 176],
                  [20, 136, 204],
                ],
                k,
              ),
              dye("battery"),
              outage ? 16 : 11,
              Math.min(edge, 1) * 0.9,
            ];
          }),
  };
});
$("cell-view").parentElement.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  cellSight.wanted = 1 - cellSight.wanted;
  setText(button, cellSight.wanted ? L("Cerrar", "Close it") : L("Ver las celdas", "See the cells"));
  button.setAttribute("aria-pressed", !!cellSight.wanted);
  cellStill.wake();
});
$("cell-view").parentElement.append(
  el(
    "button",
    { type: "button", className: "plain cell-open", "aria-pressed": "false" },
    L("Ver las celdas", "See the cells"),
  ),
);

let cellFor = "";
function renderBattery() {
  const { state, cut } = batteryNow(),
    outage = isOpen("outage"),
    status = S.now?.extras?.status ?? null,
    known = fresh() != null,
    bit = (i) => (status >> i) & 1,
    watts = wattsNow()?.[1];
  setText($("cell-volts"), fmtV1(known ? S.now.volts : null));
  setText(
    $("cell-does"),
    !known
      ? ""
      : outage
        ? L("en uso", "working")
        : bit(0)
          ? L("del cargador, que la está llenando", "from the charger, which is filling it")
          : L("del cargador, que la mantiene llena", "from the charger, which keeps it full"),
  );
  const said = {
      unknown: [
        L("Todavía no se conoce su estado", "Whether it holds, it is not known yet"),
        L(
          "Con red eléctrica, una batería sana y una agotada se ven iguales, porque lo que se mide es el cargador. En el próximo corte, VoltScope registra cómo responde y lo informa aquí.",
          "With power, a healthy battery and a spent one look the same: what is measured is the charger. In the next outage, VoltScope records how it responds and tells you here.",
        ),
      ],
      spent: [
        L("Está agotada: hay que reemplazarla", "It is spent: it has to be replaced"),
        cut &&
          L(
            `Se comprobó en un corte. ${when(cut.start)}, ${toldCut(cut)}.`,
            `It was seen in an outage. ${when(cut.start)}, ${toldCut(cut)}.`,
          ),
      ],
      fine: [
        L("Respondió bien en el último corte", "It responded well in the last outage"),
        cut && L(`${when(cut.start)}, ${toldCut(cut)}.`, `${when(cut.start)}, ${toldCut(cut)}.`),
      ],
    }[state],
    range = S.now?.ranges[2]?.map(nf1.format),
    yes = L("Sí", "Yes");
  $("battery-said").dataset.tone = { unknown: "quiet", spent: "outage", fine: "normal" }[state];
  setText($("battery-said"), said[0]);
  setText($("battery-why"), said[1]);
  const facts = [
    [
      L("¿Está instalada?", "Is it there?"),
      status == null ? "—" : bit(3) ? yes : "No",
      L("Lo informa el UPS", "The UPS reports it"),
    ],
    [
      L("¿Se está cargando?", "Is it charging?"),
      status == null || !known ? "—" : outage ? "No" : bit(0) ? yes : L("Ya está cargada", "It is full"),
      outage
        ? L("En uso", "It is working")
        : L("Descargada, tarda 4 h en llegar al 90 %", "Empty, it takes 4 h to get to 90 %"),
    ],
    [
      L("Tensión del cargador", "Voltage of the charger"),
      known && !outage ? fmtV1(S.now.volts) : "—",
      range ? L(`De ${range[0]} a ${range[1]} V hasta ahora`, `${range[0]} to ${range[1]} V so far`) : "",
    ],
    [
      L("Capacidad, nueva", "How much it keeps, new"),
      MODEL ? `12 V, ${fmtHours(MODEL.ah)}` : "12 V",
      MODEL ? L(`Unos ${nf0.format(12 * MODEL.ah)} Wh`, `Some ${nf0.format(12 * MODEL.ah)} Wh`) : "",
    ],
    [
      L("Autonomía si fuera nueva, con el consumo actual", "New, with what you use now"),
      capital(fmtMinutes(minutesOf(watts))),
      L(
        "Calculada con la tabla de una batería equivalente",
        "Worked out with the table of a battery like it",
      ),
    ],
    [
      L("Carga, según el UPS", "Charge, according to the UPS"),
      FACTS.charge.value(),
      L("Con red eléctrica informa casi siempre 100 %", "With power it almost always says 100 %"),
      "false",
    ],
    [
      L("Autonomía, según el UPS", "Runtime, according to the UPS"),
      FACTS.runtime.value(),
      L("No tiene en cuenta el consumo", "It does not look at how much you use"),
      "false",
    ],
  ];
  const wanted = JSON.stringify(facts);
  if (cellFor !== wanted) {
    cellFor = wanted;
    $("cell-facts").replaceChildren(
      ...facts.map(([name, figure, more, trust]) =>
        el(
          "div",
          { className: trust ?? "" },
          el("dt", {}, name),
          el("dd", {}, figure),
          el("dd", {}, more, trust && trustMark(trust)),
        ),
      ),
    );
  }
  renderLog();
}

/* ---------- its log ---------- */
let logOpen = false,
  logFor = "";
const dayOf = (ms) =>
  new Date(ms).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
/** "2 años y 3 meses" */
function ageOf(ms) {
  const months = Math.max(Math.floor(ms / (30.44 * DAY_MS)), 0),
    [years, rest] = [Math.floor(months / 12), months % 12],
    said = [
      years && count(years, L("año", "year"), L("años", "years")),
      rest && count(rest, L("mes", "month"), L("meses", "months")),
    ].filter(Boolean);
  return said.join(L(" y ", " and ")) || L("menos de un mes", "under a month");
}
/** How it responded in each outage, one line for each: the last one is the thick one. */
function drawCuts(cuts) {
  const most = Math.max(...cuts.map(seenOf), 5000),
    X = (t) => 40 + (t / most) * 350,
    Y = (v) => 14 + ((14 - Math.min(Math.max(v, 9.6), 14)) / 4.4) * 112;
  return svg(
    "svg",
    {
      class: "curve",
      viewBox: "0 0 400 156",
      role: "img",
      "aria-label": L("Tensión de la batería en cada corte", "Voltage of the battery in each outage"),
    },
    [14, 12, 10].flatMap((v) => [
      svg("line", { class: "axis", x1: 40, x2: 390, y1: Y(v), y2: Y(v) }),
      svg("text", { x: 32, y: Y(v) + 4, "text-anchor": "end" }, `${v} V`),
    ]),
    svg("line", { class: "dead", x1: 40, x2: 390, y1: Y(10.5), y2: Y(10.5) }),
    svg("text", { x: 200, y: Y(10.5) + 14 }, L("agotada", "empty")),
    [...cuts].reverse().map((e, i, all) =>
      svg("polyline", {
        class: i === all.length - 1 ? "line" : "line old",
        points: [[0, 13.6], ...e.curve].map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(" "),
      }),
    ),
    svg("text", { x: 40, y: 150 }, L("Inicio del corte", "The power goes out")),
    svg("text", { x: 390, y: 150, "text-anchor": "end" }, duration(most)),
  );
}
/** From the day it was put in to the end of what its manual gives it, with each outage in its place. */
function lifeOf(battery, cuts) {
  const end = monthsLater(battery.at, batteryLife()),
    life = end - battery.at,
    age = Date.now() - battery.at,
    whole = Math.max(life, age),
    place = (ms) => placeOf(ms - battery.at, 0, whole);
  return el(
    "div",
    {
      className: "life",
      style: { "--gone": place(Date.now()), "--end": place(battery.at + life) },
      data: { tone: age > life ? "outage" : age > life * 0.8 ? "high" : "normal" },
    },
    el(
      "div",
      { className: "life-bar" },
      el("i"),
      cuts.map((e) =>
        el("u", {
          style: { left: place(e.start) },
          title: L(`Corte, ${when(e.start)}: ${toldCut(e)}`, `Outage, ${when(e.start)}: ${toldCut(e)}`),
        }),
      ),
    ),
    el(
      "div",
      { className: "life-ends" },
      el("span", {}, L("Instalada", "Put in"), el("b", {}, dayOf(battery.at))),
      el(
        "span",
        {},
        age > life
          ? L("Cumplió su vida útil", "It reached the end of its life")
          : L("Fin de su vida útil", "End of its life"),
        el("b", {}, dayOf(end)),
      ),
    ),
  );
}
function logForm() {
  const form = el(
    "form",
    { className: "log-form" },
    el(
      "label",
      {},
      L("Fecha de instalación", "What day you put it in"),
      el("input", {
        type: "date",
        name: "day",
        required: true,
        min: "2005-01-01",
        max: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10),
      }),
    ),
    el(
      "label",
      {},
      L("Marca o nota", "Brand, or whatever you want to write"),
      el("input", {
        name: "name",
        maxLength: 24,
        autocomplete: "off",
        placeholder: L("Ritar 7 Ah", "Ritar 7 Ah"),
      }),
    ),
    el("button", { className: "main" }, L("Guardar", "Write it down")),
    el("p", { className: "note", role: "status" }),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { day, name } = form.elements,
      text = `${day.value} ${name.value.replace(/[|\s]+/g, " ").trim()}`.trim(),
      why = await send("/config", `batteries=${[...batteries().map((b) => b.text), text].join("|")}`);
    setText(form.lastChild, why);
    if (why) return;
    logOpen = false;
    renderLog();
  });
  return form;
}
function renderLog() {
  const all = batteries(),
    now = all.at(-1),
    cuts = cutsOf(now),
    wanted = JSON.stringify([
      S.config.batteries,
      S.config.battery_life,
      logOpen,
      cuts.map((e) => [e.start, e.curve.length, e.held]),
      dayOf(Date.now()),
    ]);
  if (logFor === wanted) return;
  logFor = wanted;
  setText(
    $("log-add"),
    logOpen
      ? L("Cancelar", "Cancel")
      : now
        ? L("Registrar un reemplazo", "I replaced it")
        : L("Registrar la batería", "Write down when you put it in"),
  );
  $("log-lines").replaceChildren(
    ...[
      logOpen ? logForm() : null,
      el(
        "div",
        { className: "log-pair" },
        el(
          "div",
          {},
          now
            ? el(
                "p",
                { className: "log-age" },
                el("b", {}, capital(ageOf(Date.now() - now.at))),
                now.name ? ` ${now.name}` : "",
              )
            : el(
                "p",
                {},
                L(
                  "Al registrar la fecha de instalación, aquí se verá su antigüedad, cuánto le queda según el manual y cada corte que enfrentó.",
                  "Write down the day when you put it in and here you will see its age, how much its manual gives it and each outage that it faced.",
                ),
              ),
          now ? lifeOf(now, cuts) : null,
          all.length
            ? el(
                "ul",
                { className: "log-list" },
                [...all]
                  .reverse()
                  .map((b, i, list) =>
                    el(
                      "li",
                      {},
                      el("b", {}, b.name || L("Batería", "Battery")),
                      el(
                        "span",
                        {},
                        i
                          ? L(
                              `Duró ${ageOf(list[i - 1].at - b.at)}, hasta el ${dayOf(list[i - 1].at)}`,
                              `It lasted ${ageOf(list[i - 1].at - b.at)}, until ${dayOf(list[i - 1].at)}`,
                            )
                          : L(`Desde el ${dayOf(b.at)}`, `Since ${dayOf(b.at)}`),
                      ),
                      remote
                        ? null
                        : el(
                            "button",
                            { type: "button", className: "text-link", data: { forget: b.text } },
                            L("Eliminar", "Delete"),
                          ),
                    ),
                  ),
              )
            : null,
        ),
        el(
          "div",
          {},
          el("h4", {}, L("Respuesta en cada corte", "How it responded in each outage")),
          cuts.length
            ? drawCuts(cuts.slice(0, 8))
            : el(
                "p",
                { className: "note" },
                L(
                  "Todavía no hubo cortes con VoltScope abierto. Desde el primero se verá aquí su curva, y con los siguientes, si pierde capacidad.",
                  "It has not faced any with VoltScope open yet. With the first one its curve shows here, and with the next ones you will see whether it is getting tired.",
                ),
              ),
        ),
      ),
    ].filter(Boolean),
  );
  setText(
    $("log-note"),
    L(
      "Usa una batería sellada de plomo-ácido de 12 V, como las de alarmas y otros UPS. El manual indica que la reemplace un servicio técnico: dentro del equipo queda tensión peligrosa incluso desconectado.",
      "It takes a sealed lead-acid one of 12 V, like the ones of alarms and UPS. The manual asks for a technician to replace it: a dangerous voltage stays inside even unplugged.",
    ),
  );
}
$("log-add").addEventListener("click", () => {
  logOpen = !logOpen;
  renderLog();
  if (logOpen) $("log-lines").querySelector("input").focus();
});
$("log-lines").addEventListener("click", async (e) => {
  const text = e.target.closest("[data-forget]")?.dataset.forget;
  if (!text) return;
  // The first touch asks, the second one does it.
  if (!e.target.dataset.sure) {
    e.target.dataset.sure = "yes";
    setText(e.target, L("¿Confirmar?", "Sure?"));
    return;
  }
  const left = batteries().map((b) => b.text);
  left.splice(left.indexOf(text), 1);
  await send("/config", `batteries=${left.join("|")}`);
});
