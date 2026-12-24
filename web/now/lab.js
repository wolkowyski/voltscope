/* ---------- the laboratory ---------- */
// A UPS that is not there: the voltage that comes in, what is plugged in and the age of its battery are moved by hand, and
// the drawing does what the real one would. Nothing of it gets to the UPS.
/** Where the outlets are cut: any lower, a lead-acid battery is damaged. */
const EMPTY = 10;
/** One of 12 V and 7.2 Ah, new and full: its volts with nothing on it, and what it resists within, in ohms (CSB GP1272). */
const FULL = 12.8,
  WITHIN = 0.023;
const OLDEST = 6;
/**
 * What is left of a battery of some years: how much of its charge, and how much it resists within. At the 3 of its manual it
 * keeps 80 %, which is where it is called spent; how fast it falls after that is an example, made to end like the one of
 * docs/RESEARCH.md, which sank with a monitor.
 */
const agedTo = (years) => ({
  keeps: 1 - 0.2 * (years / LIFE_YEARS) ** 2,
  within: WITHIN * (1 + 0.4 * (years / LIFE_YEARS) ** 7),
});
/**
 * The volts of a battery that gives some watts: `used` of its charge, from 0 to 1. What it resists within keeps a part, more
 * the more current it gives; past a limit there is no current that makes those watts, and it sinks.
 */
function cellVolts(used, watts, years) {
  const alone = FULL - used - 1.6 * used ** 12,
    asked = watts / ON_THE_WAY,
    room = alone ** 2 - 4 * agedTo(years).within * asked;
  return room > 0 ? (alone + Math.sqrt(room)) / 2 : alone / 2;
}
/** How much of its charge it can give before it is cut. */
function reachOf(watts, years) {
  let used = 0;
  while (used < 1 && cellVolts(used, watts, years) > EMPTY) used += 0.01;
  return used;
}
/** The minutes that its whole charge would last. A new one lasts what its table says. */
const wholeOf = (watts, years) => (minutesOf(watts) * agedTo(years).keeps) / reachOf(watts, 0);
const lastsOf = (watts, years) => wholeOf(watts, years) * reachOf(watts, years);
/** The seconds until the UPS turns off by itself with more than it can give, according to its manual. */
const overOf = (watts) => (watts > MOST_W * 1.3 ? 3 : watts >= MOST_W * 1.1 ? 60 : Infinity);

const lab = {
  box: $("lab"),
  name: L("Laboratorio", "Lab"),
  beside: true,
  area: [0.05, 0.36, 0.45, 0.97],
  now: labNow,
  said: labSaid,
  step: stepLab,
  playing: false,
  // What is moved by hand.
  volts: null, // the first time, all of them are taken from the real one
  watts: 200,
  years: 0,
  cut: false,
  // What comes out of it.
  by: 0, // the step of the transformer: it remembers where it was
  used: 0, // how much of its charge the battery gave
  spent: 0, // the seconds since it works alone
  begun: 0,
  dead: null, // why the outlets have nothing: "weak", "empty" or "over"
  trying: null, // which of the examples was touched last
};
const onCell = () => lab.cut || lab.volts < UPS_LOW || lab.volts > UPS_HIGH;
const labGives = () => (lab.dead ? 0 : onCell() ? NOMINAL : givenBy(lab.volts, lab.by));
/** In an outage it falls from what the charger had left on it, in a couple of seconds. */
function labCell() {
  const { used, watts, years, spent, dead } = lab;
  if (!onCell()) return 13.7 - used;
  if (dead) return cellVolts(used, 0, years);
  const goes = cellVolts(used, watts, years);
  return goes + (13.6 - goes) * Math.exp(-spent / 1.5);
}
/** The page as it would be with all that. */
function labNow(live) {
  const { volts, watts, by, cut } = lab,
    alone = onCell(),
    input = cut ? 0 : volts,
    output = labGives(),
    going = (kind) => ({ kind, start: lab.begun, end: null, worst: null, held: null, curve: [] });
  return {
    ...live,
    connected: true,
    reading: {
      input,
      fault: input,
      output,
      load: output ? Math.min(loadOf(watts, output), 100) : 0,
      hertz: 50,
      bits: alone ? 136 : by ? 40 : 8,
    },
    volts: labCell(),
    watts: output ? [watts, watts, watts] : null,
    extras: { ...live.extras, beeper: 2 },
    open: alone ? [going("outage")] : by ? [going(by > 0 ? "boost" : "trim")] : [],
  };
}
/** What happens, in the place of what is said of the real one. */
function labSaid() {
  const { volts, watts, years, cut, by, used, spent, dead } = lab,
    share = `${nf0.format(shareOf(watts))} %`;
  if (dead === "weak")
    return {
      title: L("La tensión de la batería se desploma", "The battery sinks"),
      more: L(
        `Con ese desgaste, su resistencia interna es tan alta que con ${watts} W cae por debajo de ${EMPTY} V en segundos. Sin carga vuelve a marcar ${fmtV1(cellVolts(used, 0, years))}, como si estuviera sana.`,
        `Worn, it resists so much within that with ${watts} W it falls below ${EMPTY} V in seconds. On its own it goes back to ${fmtV1(cellVolts(used, 0, years))}, as if it were healthy.`,
      ),
    };
  if (dead === "over")
    return {
      title: L("La carga era excesiva", "There was too much plugged in"),
      more: L(
        `Es el ${share} de lo que puede entregar. Con batería, su manual indica que se apaga ${overOf(watts) > 3 ? "al minuto" : "a los 3 segundos"}.`,
        `It is ${share} of what it gives. On battery, its manual says that it turns off after ${overOf(watts) > 3 ? "a minute" : "3 seconds"}.`,
      ),
    };
  if (dead)
    return {
      title: L("Se agotó la batería", "The battery ran out"),
      more: L(
        `Resistió ${duration(spent * 1000)} con ${watts} W. Los equipos de las tomas negras se apagaron de forma repentina.`,
        `It held for ${duration(spent * 1000)} with ${watts} W. What was in the black outlets turned off suddenly.`,
      ),
    };
  if (onCell())
    return {
      title: cut
        ? L("Sin energía, con batería", "No power, on battery")
        : volts < UPS_LOW
          ? L("Tan baja que pasa a la batería", "So low that it goes to battery")
          : L("Tan alta que se separa", "So high that it separates"),
      more:
        L(`Transcurrieron ${duration(spent * 1000)}`, `${duration(spent * 1000)} so far`) +
        (paceOf() > 1.5
          ? L(`, a cámara rápida (×${nf0.format(paceOf())}).`, `, fast forward (×${nf0.format(paceOf())}).`)
          : "."),
    };
  if (used > 0)
    return {
      title: L("Volvió la energía", "The power is back"),
      more: L(
        "El cargador repone la energía que entregó la batería. En la realidad tarda 4 horas en llegar al 90 %.",
        "The charger gives the battery back what it gave. In reality it takes 4 hours to get to 90 %.",
      ),
    };
  if (overOf(watts) < Infinity)
    return {
      title: L("La carga es excesiva", "There is too much plugged in"),
      more: L(
        `Es el ${share} de lo que puede entregar. Con red eléctrica puede funcionar; prueba un corte para ver cuánto dura.`,
        `It is ${share} of what it gives. With power it may work; cut it and see how long it lasts.`,
      ),
    };
  if (by) return status();
  return {
    title: L("Pasa sin cambios", "Goes straight through"),
    more: L(
      years > LIFE_YEARS
        ? "No hay nada que corregir, y con red eléctrica una batería vieja no se nota. Prueba un corte para verlo."
        : "Dentro de este rango el UPS no modifica la tensión: solo filtra los picos y mantiene cargada la batería.",
      years > LIFE_YEARS
        ? "There is nothing to correct, and an old battery does not show. Cut the power to see it."
        : "Within this range the UPS does not touch the voltage: it only minds the spikes and keeps the battery.",
    ),
  };
}
/** The first seconds go as they are; then faster, so that a whole battery goes by in some 14 seconds. */
function paceOf() {
  const { watts, years, spent } = lab;
  if (spent < 4) return 1;
  return Math.max(Math.min(lastsOf(watts, years) * 60, overOf(watts)) / 14, 1);
}
/** Its battery is working, or filling up again. */
const goesOn = () => (onCell() ? !lab.dead : lab.used > 0);
function stepLab(seconds) {
  if (!lab.playing) return;
  const { watts, years } = lab;
  if (onCell()) {
    const passed = seconds * paceOf();
    lab.spent += passed;
    lab.used = Math.min(lab.used + passed / 60 / wholeOf(watts, years), 1);
    if (lab.spent >= overOf(watts)) lab.dead = "over";
    else if (labCell() <= EMPTY || lab.used >= 1) lab.dead = lab.spent < 10 ? "weak" : "empty";
  } else lab.used = Math.max(lab.used - seconds / 8, 0);
  lab.playing = goesOn();
  tellLab();
}
/** Something was moved: what the UPS does about it. */
function changeLab(change) {
  const was = onCell() && lab.begun;
  Object.assign(lab, change);
  if (!onCell()) Object.assign(lab, { by: stepAt(lab.volts, lab.by), begun: 0, spent: 0, dead: null });
  else if (!was) Object.assign(lab, { by: 0, begun: Date.now(), spent: 0, dead: null });
  lab.playing = goesOn();
  if (pretending !== lab) return;
  drawLab();
  tellLab();
  moved();
  wake();
}
function tellLab() {
  S.now = labNow(S.live);
  placeLab();
  renderNow();
}

/* ---------- its three figures ---------- */
const LAB_WIDE = 240,
  LAB_TALL = 132,
  MOST_TRIED = Math.round((MOST_W * 1.5) / 50) * 50;
const scaleOf = (from, to, low, high) => (v) =>
  low + ((Math.min(Math.max(v, Math.min(from, to)), Math.max(from, to)) - from) / (to - from)) * (high - low);
/** The places of each one: what comes in and what goes out; the watts and the minutes; the time and the volts. */
const GIVES = { x: scaleOf(140, 300, 8, 232), y: scaleOf(180, 250, 112, 8) },
  LASTS = { x: scaleOf(0, MOST_TRIED, 8, 232), y: scaleOf(0, 40, 112, 8) },
  FALLS = { x: (share) => 8 + Math.min(share, 1) * 224, y: scaleOf(9.4, 14, 112, 8) };
const lineOf = (points) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** A point with its figure beside, on the side where it fits. */
const labPoint = () => svg("g", { class: "lab-point" }, svg("circle", { r: 5 }), svg("text", { y: -10 }));
function putPoint(point, x, y, text) {
  point.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  point.lastChild.setAttribute("text-anchor", x > LAB_WIDE * 0.7 ? "end" : x < 40 ? "start" : "middle");
  point.lastChild.setAttribute("y", y < 24 ? 20 : -10);
  setText(point.lastChild, text);
}
const labSvg = (...children) =>
  svg("svg", { viewBox: `0 0 ${LAB_WIDE} ${LAB_TALL}`, "aria-hidden": "true" }, ...children);
const labLine = (kind) => svg("path", { class: kind });
const labWord = (x, y, text, anchor = "middle") => svg("text", { x, y, "text-anchor": anchor }, text);
const figures = {
  normal: svg("rect", { class: "usual", x: 8, width: 224 }),
  gives: labPoint(),
  lasts: labPoint(),
  falls: labPoint(),
  lastsNew: labLine("example"),
  lastsOwn: labLine("own"),
  fallsNew: labLine("example"),
  fallsOwn: labLine("own"),
  limit: labLine("limit"),
  end: labWord(232, 128, "", "end"),
};
/** What it does all along: each stretch is a step of the transformer, and between two of them there are two answers. */
const givesLines = () =>
  [
    ["cell-line", [140, UPS_LOW], () => NOMINAL],
    ["", [UPS_LOW, LETS_GO], (v) => givenBy(v, 1)],
    ["", [RAISES, LOWERS], (v) => v],
    ["", [2 * NOMINAL - LETS_GO, UPS_HIGH], (v) => givenBy(v, -1)],
    ["cell-line", [UPS_HIGH, 300], () => NOMINAL],
  ].map(([kind, ends, out]) =>
    svg("path", { class: kind, d: lineOf(ends.map((v) => [GIVES.x(v), GIVES.y(out(v))])) }),
  );
/** What moves what: its slider, the sum behind and its figure. */
const labSlides = {},
  labSums = Object.fromEntries(
    ["volts", "watts", "years"].map((name) => [name, el("p", { className: "formula" })]),
  );
const labParts = {
  volts: {
    label: L("Tensión de entrada", "What comes in"),
    range: { min: 140, max: 300, step: 2, value: NOMINAL, say: fmtV },
    figure: () =>
      labSvg(
        figures.normal,
        givesLines(),
        [UPS_LOW, RAISES, LOWERS, UPS_HIGH].map((v) => labWord(GIVES.x(v), 128, `${v} V`)),
        figures.gives,
      ),
    note: L(
      "Entre dos tramos depende del estado anterior: el UPS conserva su escalón.",
      "Between two stretches it depends on where you come from: it remembers its step.",
    ),
  },
  watts: {
    label: L("Carga conectada", "What you plug in"),
    range: { min: 20, max: MOST_TRIED, step: 10, value: 200, say: (w) => `${w} W` },
    figure: () =>
      labSvg(
        [15, 30].map((m) => [
          svg("path", { class: "level-line", d: `M8 ${LASTS.y(m)}H232` }),
          labWord(232, LASTS.y(m) - 4, `${m} min`, "end"),
        ]),
        figures.limit,
        labWord(LASTS.x(MOST_W), 128, `${MOST_W} W`),
        figures.lastsNew,
        figures.lastsOwn,
        figures.lasts,
      ),
    note: L("Con el doble de watts dura menos de la mitad.", "With twice the watts it lasts less than half."),
  },
  years: {
    label: L("Edad de la batería", "Battery age"),
    range: {
      min: 0,
      max: OLDEST,
      step: 0.5,
      value: 0,
      say: (y) =>
        y
          ? `${number(y % 1 ? 1 : 0).format(y)} ${y === 1 ? L("año", "year") : L("años", "years")}`
          : L("Nueva", "New"),
    },
    figure: () =>
      labSvg(
        [12, 14].map((v) => [
          svg("path", { class: "level-line", d: `M8 ${FALLS.y(v)}H232` }),
          labWord(232, FALLS.y(v) - 4, `${v} V`, "end"),
        ]),
        svg("path", { class: "limit", d: `M8 ${FALLS.y(EMPTY)}H232` }),
        labWord(8, 128, L("el corte", "the cut"), "start"),
        figures.end,
        figures.fallsNew,
        figures.fallsOwn,
        figures.falls,
      ),
    note: L(
      `El manual le asigna ${LIFE_YEARS} años. A partir de ahí es un ejemplo: cada batería envejece distinto.`,
      `Its manual gives it ${LIFE_YEARS} years. After that it is an example: each one ages differently.`,
    ),
  },
};
$("lab-parts").append(
  ...Object.entries(labParts).map(([name, { label, range, figure, note }]) => {
    const slide = (labSlides[name] = slideOne(label, range, (value) => changeLab({ [name]: value })));
    return el(
      "div",
      { className: "lab-part" },
      slide,
      labSums[name],
      el("p", { className: "note" }, note),
      el("div", { className: "lab-figure" }, figure()),
    );
  }),
);
const fallOf = (watts, years, whole) => {
  const last = lastsOf(watts, years),
    from = [FALLS.x(0), FALLS.y(13.6)];
  if (!(last > 0.05)) return [from, [FALLS.x(0) + 2, FALLS.y(9.4)]];
  return [
    from,
    ...Array.from({ length: 41 }, (_, i) => [
      FALLS.x((last * i) / 40 / whole),
      FALLS.y(cellVolts((reachOf(watts, years) * i) / 40, watts, years)),
    ]),
  ];
};
/** What depends on what was moved, and not on the time. */
function drawLab() {
  const { watts, years } = lab,
    { low, high } = S.config,
    whole = lastsOf(watts, 0),
    all = Array.from({ length: 48 }, (_, i) => 30 + ((MOST_TRIED - 30) * i) / 47),
    lasts = (age) => lineOf(all.map((w) => [LASTS.x(w), LASTS.y(lastsOf(w, age))]));
  figures.normal.setAttribute("y", GIVES.y(high));
  figures.normal.setAttribute("height", GIVES.y(low) - GIVES.y(high));
  figures.limit.setAttribute("d", `M${LASTS.x(MOST_W)} 8V112`);
  figures.lastsNew.setAttribute("d", lasts(0));
  figures.lastsOwn.setAttribute("d", lasts(years));
  figures.fallsNew.setAttribute("d", lineOf(fallOf(watts, 0, whole)));
  figures.fallsOwn.setAttribute("d", lineOf(fallOf(watts, years, whole)));
  setText(figures.end, fmtMinutes(whole));
}
const nf2 = number(2);
/** What changes all the time: where each point is, and the sums. */
function placeLab() {
  const { volts, watts, years, by, cut, used, dead } = lab,
    alone = onCell(),
    out = labGives(),
    cell = labCell(),
    // On its own, and with what is asked of it: what is missing stays within.
    [sole, asked] = [cellVolts(used, 0, years), cellVolts(used, watts, years)],
    { within } = agedTo(years),
    lasts = lastsOf(watts, years),
    reach = reachOf(watts, years);
  putPoint(figures.gives, GIVES.x(cut ? 140 : volts), GIVES.y(out), fmtV(out));
  putPoint(
    figures.lasts,
    LASTS.x(watts),
    LASTS.y(lasts),
    lasts < 0.3 ? L("segundos", "seconds") : fmtMinutes(lasts),
  );
  putPoint(
    figures.falls,
    FALLS.x(reach ? ((used / reach) * lasts) / lastsOf(watts, 0) : 0),
    FALLS.y(cell),
    fmtV1(cell),
  );
  setText(
    labSums.volts,
    dead
      ? L("Sin salida: 0 V", "No output: 0 V")
      : alone
        ? L(`${fmtV1(cell)} de batería → ${NOMINAL} V`, `${fmtV1(cell)} of battery → ${NOMINAL} V`)
        : `${volts} V × ${nf2.format(STEPS[by])} = ${out} V`,
  );
  setText(
    labSums.watts,
    out
      ? `${watts} W ÷ (${out} V × ${nf2.format(USUAL_FACTOR)}) = ${nf1.format(watts / out / USUAL_FACTOR)} A`
      : "0 W, 0 A",
  );
  setText(
    labSums.years,
    !alone || dead
      ? L(`Resistencia interna: ${ohms(within)}`, `It resists ${ohms(within)} within`)
      : `${fmtV1(sole)} − ${nf0.format((sole - asked) / within)} A × ${ohms(within)} = ${fmtV1(asked)}`,
  );
  setText(
    $("lab-cut"),
    cut ? L("Restablecer la energía", "Bring the power back") : L("Cortar la energía", "Cut the power"),
  );
}
const ohms = (v) => `${number(3).format(v)} Ω`;

/* ---------- things to try ---------- */
const LAB_TRIES = {
  now: [L("Estado actual", "As it is now"), null],
  low: [L("Tensión baja", "Low voltage"), { volts: 188, watts: 230, years: 1 }],
  high: [L("Tensión alta", "High voltage"), { volts: 250, watts: 230, years: 1 }],
  game: [
    L("Corte durante un juego", "Outage while playing"),
    { volts: 218, watts: 420, years: 1, cut: true },
  ],
  old: [L("Batería de 5 años", "5-year battery"), { volts: 218, watts: 200, years: 5, cut: true }],
  over: [L("Sobrecarga", "Overload"), { volts: 218, watts: 600, years: 0, cut: true }],
};
/** The real one: what comes in, what is used, and how old its battery is if somebody wrote it down. */
function labFromNow() {
  const { reading } = S.live,
    watts = reading && wattsOf(reading.load, reading.output)?.[1],
    since = batteries().at(-1)?.at;
  return {
    volts: reading?.input >= 140 ? Math.round(reading.input / 2) * 2 : NOMINAL,
    watts: watts ? Math.min(Math.max(roundTen(watts), 20), MOST_TRIED) : 200,
    years: since ? Math.min(Math.round((Date.now() - since) / ((365.25 * DAY_MS) / 2)) / 2, OLDEST) : 0,
  };
}
/** Takes the three sliders there, and cuts the power at the end if that is what is tried. */
function tryLab(name) {
  const { cut = false, ...to } = LAB_TRIES[name][1] ?? labFromNow(),
    from = { volts: lab.volts, watts: lab.watts, years: lab.years };
  Object.assign(lab, { used: 0, trying: name });
  changeLab({ cut: false });
  glide(700, (k) => {
    if (pretending !== lab || lab.trying !== name) return; // another one was touched meanwhile
    for (const [one, slide] of Object.entries(labSlides)) {
      slide.input.value = k < 1 ? from[one] + (to[one] - from[one]) * k : to[one];
      slide.start();
    }
    if (k === 1 && cut) changeLab({ cut });
  });
}
$("lab-tries").append(
  ...Object.entries(LAB_TRIES).map(([name, [said]]) =>
    el("button", { type: "button", data: { try: name } }, said),
  ),
);
onPick($("lab-tries"), "try", tryLab);
$("lab-cut").addEventListener("click", () => changeLab({ cut: !lab.cut }));
function showLab(wanted) {
  if (!wanted) {
    stopPretending(lab);
    return;
  }
  if (pretending === lab) return;
  if (lab.volts == null) Object.assign(lab, labFromNow());
  pretend(lab);
  for (const [name, slide] of Object.entries(labSlides)) {
    slide.input.value = lab[name];
    slide.start();
  }
}
