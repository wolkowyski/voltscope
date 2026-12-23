"use strict";
/* ---------- what everything else uses ---------- */
const $ = (id) => document.getElementById(id);
const number = (digits) =>
  new Intl.NumberFormat("es-AR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const nf0 = number(0),
  nf1 = number(1);
const fmtV = (v) => (v == null ? "—" : `${nf0.format(v)} V`);
const fmtV1 = (v) => (v == null ? "—" : `${nf1.format(v)} V`);
/** "entre 216 y 224 V" */
const between = (low, high) =>
  low === high ? `siempre en ${fmtV(low)}` : `entre ${nf0.format(low)} y ${fmtV(high)}`;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const UPS_LOW = 165,
  UPS_HIGH = 275; // out of here the UPS goes to its battery, according to its manual
const NOMINAL = 220;
const GAP = 6000; // more than this without a reading, in milliseconds, is a gap

/** What the collector said last. `recent`: `[ms, volts]`. `volts`: `[seconds, lowest, average, highest]` of each five minutes. */
const S = { config: null, now: null, recent: [], volts: [], events: [], alive: false };

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}
function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
/** Only touches the page if something changed: screen readers say again what is written again. */
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const clock = (ms, seconds = false) =>
  new Date(ms).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    second: seconds ? "2-digit" : undefined,
    hourCycle: "h23",
  });
function when(ms) {
  if (sameDay(ms, Date.now())) return `Hoy, ${clock(ms)}`;
  if (sameDay(ms, Date.now() - 864e5)) return `Ayer, ${clock(ms)}`;
  return `${new Date(ms).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}, ${clock(ms)}`;
}
function duration(ms) {
  const s = Math.max(Math.round(ms / 1000), 1),
    h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`;
}
const midnight = () => new Date().setHours(0, 0, 0, 0);
/** The lowest and the highest input since midnight, or null. */
function today() {
  const from = midnight(),
    all = [
      ...S.volts.filter(([t]) => t * 1000 >= from).flatMap(([, low, , high]) => [low, high]),
      ...S.recent.filter(([t, v]) => t >= from && v >= 50).map(([, v]) => v),
    ];
  return all.length ? [Math.min(...all), Math.max(...all)] : null;
}
const isOpen = (kind) => S.now?.open.find((e) => e.kind === kind);
/** "low", "normal" or "high". */
const zoneOf = (v) => (v < S.config.low ? "low" : v > S.config.high ? "high" : "normal");
const colourOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

/** The last reading, or nothing if it is too old to say it as if it were now. */
const fresh = () => (S.alive && !isOpen("silent") ? S.now?.reading : null);

/** What is going on, in the words of the page. `tone` gives its colour to everything. */
function status() {
  const n = S.now,
    r = n?.reading;
  if (!S.alive)
    return {
      tone: "silent",
      title: "VoltScope no contesta",
      more: remote
        ? "La PC puede estar apagada, suspendida o en otra red. Sigo intentando."
        : "Se cerró o se está reiniciando. Sigo intentando.",
    };
  if (!r)
    return {
      tone: "wait",
      title: n?.connected ? "Esperando la primera lectura" : "No encuentro el UPS",
      more: n?.connected ? "" : "Revisá que esté el cable USB en los dos extremos.",
    };
  const outage = isOpen("outage"),
    off = r.output < 50;
  if (isOpen("silent"))
    return {
      tone: "silent",
      title: "El UPS no contesta",
      more: `Última lectura: ${when(n.at).toLowerCase()}. Suele ser el cable USB.`,
    };
  if (outage)
    return off
      ? { tone: "outage", title: "Sin luz y sin batería", more: "Las tomas quedaron sin tensión." }
      : { tone: "battery", title: "Sin luz, a batería", more: "Guardá lo que estés haciendo." };
  if (off) return { tone: "off", title: "Tomas apagadas", more: "Hay luz, pero el UPS cortó su salida." };
  const zone = zoneOf(r.input),
    t = today(),
    more = t ? `Hoy, ${between(...t)}` : "";
  return {
    tone: zone,
    title: { low: "Tensión baja", normal: "Tensión normal", high: "Tensión alta" }[zone],
    more,
  };
}
