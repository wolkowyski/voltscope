"use strict";
/* ---------- languages ---------- */
/** Each text is written in both languages, side by side. Changing the language loads the page again. */
const L = (es, en) => (lang === "en" ? en : es);
const LOCALE = L("es-AR", "en-US");
if (lang === "en") {
  // What is written on the page has its translation in data-en, and an attribute in data-en-attribute.
  for (const node of document.querySelectorAll("[data-en]")) node.innerHTML = node.dataset.en;
  for (const node of document.querySelectorAll("*"))
    for (const { name, value } of [...node.attributes])
      if (name.startsWith("data-en-")) node.setAttribute(name.slice(8), value);
}

/* ---------- what everything else uses ---------- */
const $ = (id) => document.getElementById(id);
const number = (digits) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const nf0 = number(0),
  nf1 = number(1);
const fmtHours = (ah) => `${number(ah % 1 ? 1 : 0).format(ah)} Ah`;
const fmtV = (v) => (v == null ? "—" : `${nf0.format(v)} V`);
const fmtV1 = (v) => (v == null ? "—" : `${nf1.format(v)} V`);
const fmtShare = (share) =>
  share > 0 && share < 0.01
    ? L("menos del 1 %", "under 1 %")
    : `${nf0.format(Math.min(Math.floor(share * 100), 100))} %`;
const signed = (v) => `${v < 0 ? "−" : "+"}${nf0.format(Math.abs(v))}`;
/** "entre 216 y 224 V" */
const between = (low, high) =>
  low === high
    ? L(`siempre en ${fmtV(low)}`, `always at ${fmtV(low)}`)
    : L(`entre ${nf0.format(low)} y ${fmtV(high)}`, `between ${nf0.format(low)} and ${fmtV(high)}`);
const count = (n, one, many) => `${nf0.format(n)} ${n === 1 ? one : many}`;
const capital = (text) => text.replace(/^./, (c) => c.toUpperCase());
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const UPS_LOW = 165,
  UPS_HIGH = 275; // out of here the UPS goes to its battery, according to its manual
// From here the UPS corrects the voltage: 9 % away from 220 V, as the manuals of other Powercom units say, and so it was
// measured going up. It lets go of it later, so as not to change all the time: that one was measured on this unit.
const RAISES = 200,
  LETS_GO = 208,
  LOWERS = 240;
const NOMINAL = 220;
/** What its transformer does to the voltage with each step: raising it, lowering it, or neither. */
const STEPS = { 1: 1.14, 0: 1, [-1]: 0.87 };
const givenBy = (volts, step) => Math.round(volts * STEPS[step]);
/** The step it is in with some volts. It remembers the one it had: between two of them, it depends on where they come from. */
function stepAt(volts, had) {
  if (volts <= RAISES) return 1;
  if (volts >= LOWERS) return -1;
  const holds = had > 0 ? volts < LETS_GO : had < 0 && volts > 2 * NOMINAL - LETS_GO;
  return holds ? had : 0;
}
// What it can give, according to its manual: it comes written on the page.
const [MOST_VA, MOST_W] = document.documentElement.dataset.power.split(",").map(Number),
  OWN_FACTOR = MOST_W / MOST_VA;
/** The ones whose manual is known: the hours of its battery, how many minutes it lasts new, and its weight. */
const MODELS = {
  "650,390": { name: "NEO 650", ah: 7, minutes: [7, 9], kilos: 4.3 },
  "850,510": { name: "NEO 850", ah: 7.2, minutes: [9, 11], kilos: 4.8 },
};
const MODEL = MODELS[`${MOST_VA},${MOST_W}`] ?? null;
/** The number of the one whose answers are known, on the USB. */
const KNOWN_UNIT = "0004";
/** Everything was measured on this one: with another, the sums are only a guess. */
const IS_MEASURED = MOST_VA === 850;
const GAP = 6000; // more than this without a reading, in milliseconds, is a gap

/**
 * What the collector said last. `live` is always that; `now`, what the page shows, is another moment while an outage is played
 * again. `detail`: since when each reading is kept. `recent`: the ones of the last hour,
 * `[ms, input, output, load, battery, hertz]`, with nothing in the place of what did not come. `volts`: each five minutes, as
 * `[start, seconds, lowest, average, highest]` and the same three of the output, the load, the hertz and the battery as far as
 * they are known.
 */
const S = {
  config: null,
  now: null,
  live: null,
  detail: null,
  recent: [],
  volts: [],
  events: [],
  alive: false,
};

/** What a condition leaves out is not written: neither "null" nor "false". */
const isThere = (child) => child != null && child !== false;
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
    else if (key === "data") Object.assign(node.dataset, value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat(Infinity).filter(isThere));
  return node;
}
function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children.flat(Infinity).filter(isThere));
  return node;
}
/** One of the drawings of the page, by its name. */
const icon = (name) =>
  svg("svg", { class: "icon", "aria-hidden": "true" }, svg("use", { href: `#i-${name}` }));
/** Only touches the page if something changed: screen readers say again what is written again. */
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
/** Marks the one that is chosen among some buttons. `name`: where each one keeps its value. */
function mark(box, name, value) {
  for (const b of box.children) b.setAttribute("aria-pressed", b.dataset[name] === String(value));
}
/** Calls back with the value of the button that is touched among some. */
const onPick = (box, name, run) =>
  box.addEventListener("click", (e) => {
    const value = e.target.closest?.(`[data-${name}]`)?.dataset[name];
    if (value) run(value);
  });
/** Where a value is between two others, for the styles: never out of them. */
const placeOf = (v, from, to) => `${Math.min(Math.max((v - from) / Math.max(to - from, 1), 0), 1) * 100}%`;
/** What VoltScope answers, or null if it does not: the page already says so. */
async function ask(path) {
  try {
    return await (await fetch(path)).json();
  } catch {
    return null;
  }
}
/** The stretches of five minutes between two moments in milliseconds. */
const askVolts = (from, to = Date.now()) =>
  ask(`/volts?from=${Math.floor(from / 1000)}&to=${Math.ceil(to / 1000)}`);
/** What this browser remembers by itself. */
const kept = (name, usual) => localStorage.getItem(`voltscope.${name}`) ?? usual;
const keep = (name, value) => localStorage.setItem(`voltscope.${name}`, value);

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const clock = (ms, seconds = false) =>
  new Date(ms).toLocaleTimeString(LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    second: seconds ? "2-digit" : undefined,
    hourCycle: "h23",
  });
/** What a date needs to say its year too: nothing, if it is this one. */
const yearOf = (ms) => (new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" });
function when(ms) {
  if (sameDay(ms, Date.now())) return L(`Hoy, ${clock(ms)}`, `Today, ${clock(ms)}`);
  if (sameDay(ms, Date.now() - 864e5)) return L(`Ayer, ${clock(ms)}`, `Yesterday, ${clock(ms)}`);
  return `${new Date(ms).toLocaleDateString(LOCALE, { day: "numeric", month: "short", ...yearOf(ms) })}, ${clock(ms)}`;
}
function duration(ms) {
  const s = Math.max(Math.round(ms / 1000), 1),
    h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60;
  if (h >= 48)
    return L(
      `${Math.floor(h / 24)} días${h % 24 ? ` ${h % 24} h` : ""}`,
      `${Math.floor(h / 24)} days${h % 24 ? ` ${h % 24} h` : ""}`,
    );
  return h ? `${h} h${m ? ` ${m} min` : ""}` : m ? `${m} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`;
}
const midnight = () => new Date().setHours(0, 0, 0, 0);
const isOpen = (kind) => S.now?.open.find((e) => e.kind === kind);
/** Whether an event is the one that is going on, and until when it lasted, so far if it is. */
const isGoing = (e) => isOpen(e.kind)?.start === e.start;
const untilOf = (e) => e.end ?? (isGoing(e) ? Date.now() : e.start + seenOf(e));
/** An outage that turned the PC off, and how long into it was the last that was seen. */
const tookPc = (e) => e.kind === "outage" && !e.end && !isGoing(e);
const seenOf = (e) => e.curve?.at(-1)?.[0] ?? 0;
/** "low", "normal" or "high". */
const zoneOf = (v) => (v < S.config.low ? "low" : v > S.config.high ? "high" : "normal");
const ZONE_NAMES = { low: L("baja", "low"), normal: "normal", high: L("alta", "high") };
const colourOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
/** How big a letter is here: the page grows with the window, and what is drawn on a canvas has to follow. */
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

/** The last reading, or nothing if it is too old to say it as if it were now. */
const fresh = () => (S.alive && !isOpen("silent") ? S.now?.reading : null);
/** How many volts the UPS adds or takes away now, or nothing if it lets them through as they come. */
function correction() {
  const r = fresh();
  return r && (isOpen("boost") || isOpen("trim")) ? r.output - r.input : null;
}

/**
 * How what comes in is, and its name. While the UPS corrects it, it is on the edge even if the limits call it normal: it
 * has not come back enough for the UPS to let go of it.
 */
function inputNow() {
  const { input } = fresh(),
    zone = zoneOf(input),
    by = correction();
  if (!by || zone !== "normal") return { zone, name: ZONE_NAMES[zone] };
  return { zone: by > 0 ? "low" : "high", name: L("en el límite", "on the edge"), edge: true };
}

/** What is going on, in the words of the page. `tone` gives its colour to everything. */
function status() {
  const n = S.now,
    r = n?.reading;
  if (!S.alive)
    return {
      tone: "silent",
      title: L("VoltScope no responde", "VoltScope does not answer"),
      more: remote
        ? L(
            "La PC puede estar apagada, suspendida o en otra red. Reintentando.",
            "The PC may be off, asleep or on another network. Still trying.",
          )
        : L(
            "Se cerró o se está reiniciando. Reintentando.",
            "It was closed or it is restarting. Still trying.",
          ),
    };
  if (!r)
    return {
      tone: "wait",
      title: n?.connected
        ? L("Esperando la primera lectura", "Waiting for the first reading")
        : L("No se encuentra el UPS", "The UPS cannot be found"),
      more: !n?.connected
        ? L(
            "Verifica que el cable USB esté conectado en ambos extremos. VoltScope lee los UPS con electrónica de Powercom, como los TRV NEO 650 y 850. Los modelos terminados en A no tienen USB.",
            "Check that the USB cable is in at both ends. VoltScope reads the UPS with electronics of Powercom, like the TRV NEO 650 and 850. The ones that end in A have no USB.",
          )
        : n.unit && n.unit !== KNOWN_UNIT
          ? L(
              `Es un Powercom que VoltScope todavía no reconoce, el 0D9F:${n.unit}. Si en un minuto no aparecen datos, infórmalo en GitHub: el enlace está en Ajustes, Ayuda.`,
              `It is a Powercom that VoltScope does not know yet, the 0D9F:${n.unit}. If nothing shows in a minute, tell it on GitHub: the link is in Settings, Help.`,
            )
          : "",
    };
  const outage = isOpen("outage"),
    off = r.output < 50;
  if (isOpen("silent"))
    return {
      tone: "silent",
      title: L("El UPS no responde", "The UPS does not answer"),
      more: L(
        `Última lectura: ${when(n.at).toLowerCase()}. La causa más común es el cable USB.`,
        `Last reading: ${when(n.at).toLowerCase()}. It is usually the USB cable.`,
      ),
    };
  if (outage)
    return off
      ? {
          tone: "outage",
          title: L("Sin energía y sin batería", "No power and no battery"),
          more: L("Las tomas quedaron sin tensión.", "The outlets were left without voltage."),
        }
      : {
          tone: "battery",
          title: L("Sin energía, con batería", "No power, on battery"),
          more: L("Guarda tu trabajo.", "Save what you are doing."),
        };
  if (off)
    return {
      tone: "off",
      title: L("Tomas apagadas", "Outlets off"),
      more: L("Hay energía, pero el UPS cortó su salida.", "There is power, but the UPS cut its output."),
    };
  const { zone: tone, name, edge } = inputNow(),
    by = correction(),
    title = edge
      ? L("Tensión en el límite", "Voltage on the edge")
      : L(`Tensión ${name}`, `${capital(name)} voltage`);
  if (!by) return { tone, title, more: todaySaid() };
  const volts = fmtV(Math.abs(by)),
    up = by > 0;
  return {
    tone,
    title: L(
      `${title}: el UPS la ${up ? "eleva" : "reduce"}`,
      `${title}: the UPS ${up ? "raises" : "lowers"} it`,
    ),
    more: !edge
      ? L(
          `${up ? "Suma" : "Resta"} ${volts}, un ${nf0.format((Math.abs(by) / r.input) * 100)} %, sin usar la batería.`,
          `It ${up ? "adds" : "takes away"} ${volts}, ${nf0.format((Math.abs(by) / r.input) * 100)} %, without using the battery.`,
        )
      : up
        ? L(
            `Suma ${volts}. Empieza a elevarla cerca de ${RAISES} V y deja de hacerlo cerca de ${LETS_GO} V, para no conmutar de forma continua.`,
            `It adds ${volts}. It begins to raise it near ${RAISES} V and lets go near ${LETS_GO} V, so as not to change all the time.`,
          )
        : L(
            `Resta ${volts}. Empieza a reducirla cerca de ${LOWERS} V y deja de hacerlo más abajo, para no conmutar de forma continua.`,
            `It takes away ${volts}. It begins to lower it near ${LOWERS} V and lets go further down, so as not to change all the time.`,
          ),
  };
}
function todaySaid() {
  const { low, high } = sumUp(S.volts, [], midnight(), Date.now());
  return low
    ? L(`Entrada de hoy: ${between(low.v, high.v)}.`, `Today it came in ${between(low.v, high.v)}.`)
    : "";
}
