/* ---------- from what the UPS says of its load to watts ---------- */
// The percentage that it says is not how much of it is used: with a 10 % the processor and the graphics card alone were
// already using more than the 10 % of 510 W. It grows with the square of the current. This many amps are its 100 %: worked out from readings of
// this UPS next to what the PC measured of itself (docs/RESEARCH.md). A bigger or smaller one is taken as the same in its size.
const FULL_AMPS = 2.77 * (MOST_VA / 850);
/** Of the power supplies of today. The one of the UPS is another thing. */
const USUAL_FACTOR = 0.95;
/** What the estimate can be wrong by, and with the help of a meter. */
const DOUBT = IS_MEASURED ? 0.2 : 0.3,
  DOUBT_LESS = 0.1;
/** The watts of what is plugged in, `[lowest, middle, highest]`, or null. Below 1 % the UPS says 0. */
function wattsOf(load, volts) {
  if (load == null || !(volts >= 50)) return null;
  const gauge = Number(S.config.gauge) || 1,
    doubt = S.config.gauge ? DOUBT_LESS : DOUBT;
  const middle = (percent) => FULL_AMPS * Math.sqrt(percent / 100) * volts * USUAL_FACTOR * gauge;
  if (load < 1) return [0, middle(0.25), middle(1)];
  return [1 - doubt, 1, 1 + doubt].map((k) => middle(load) * k);
}
/** The other way around: what the UPS would say with some watts. */
const loadOf = (watts, volts) =>
  100 * (watts / (FULL_AMPS * volts * USUAL_FACTOR * (Number(S.config.gauge) || 1))) ** 2;
/** How much of what the UPS can give some watts are, in percent. src/answer.rs has the same sum. */
const shareOf = (watts) => (watts / MOST_W) * 100;
/**
 * What a new battery of 12 V and 7.2 Ah gives, `[minutes, watts]`: the table of the CSB GP1272, down to 10 V. The UPS loses
 * about a fifth of it on the way.
 */
const NEW_BATTERY = [
    [2, 454],
    [5, 293],
    [10, 189],
    [15, 141],
    [30, 84.6],
  ],
  ON_THE_WAY = 0.8;
/** The minutes that a new battery would last with some watts. Between two of the table, by the same proportion. */
function minutesOf(watts) {
  if (!(watts > 0)) return null;
  const wanted = watts / ON_THE_WAY / ((MODEL?.ah ?? 7.2) / 7.2),
    i = NEW_BATTERY.findIndex(([, gives]) => gives <= wanted),
    [[m1, w1], [m2, w2]] = NEW_BATTERY.slice(...(i < 0 ? [-2] : i ? [i - 1, i + 1] : [0, 2]));
  return m1 * (m2 / m1) ** (Math.log(wanted / w1) / Math.log(w2 / w1));
}
/** Few of them deserve no more than that: it is a sum, not a measure. */
const fmtMinutes = (m) =>
  m == null
    ? "—"
    : m < 1.5
      ? L("alrededor de 1 min", "about 1 min")
      : m > 45
        ? L("más de 45 min", "over 45 min")
        : L(`unos ${nf0.format(m)} min`, `about ${nf0.format(m)} min`);
/** The ones of now. In the laboratory they are chosen, and there is nothing to work out. */
const wattsNow = () => {
  const r = fresh();
  return r && (S.now.watts ?? wattsOf(r.load, r.output));
};
/** To the nearest ten: more would look like a measure. */
const fmtW = (w) => `${nf0.format(Math.round(w / 10) * 10)} W`;
/** Watt-hours, or thousands of them when there are enough. `unit`: how much makes the change, if it is not this one. */
const fmtWh = (wh, unit = wh) =>
  unit < 1000 ? nf0.format(wh) : number(unit < 10_000 ? 1 : 0).format(wh / 1000);
const fmtKwh = (wh) => `${fmtWh(wh)} ${wh < 1000 ? "Wh" : "kWh"}`;
const cost = (wh) => (wh / 1000) * Number(S.config.tariff);
const fmtMoney = (money) => `$ ${number(money < 100 ? 2 : 0).format(money)}`;

/* ---------- what a stretch of time adds up to ---------- */
/** From a moment to another in milliseconds: how the voltage was, and how much there was of each event. */
function sumUp(volts, events, from, to) {
  // `used`: the watt-hours, from the least to the most they can be, and for how long they were known.
  const known = { used: [0, 0, 0], usedFor: 0, peak: null },
    all = { seconds: 0, normal: 0, average: null, low: null, high: null, out: null, ...known };
  let sum = 0;
  for (const [start, seconds, low, average, high, outLow, out, outHigh, , load, loadHigh] of volts) {
    const at = start * 1000;
    if (at < from || at >= to) continue;
    if (!all.low || low < all.low.v) all.low = { v: low, at };
    if (!all.high || high > all.high.v) all.high = { v: high, at };
    if (outLow != null)
      all.out = [Math.min(all.out?.[0] ?? outLow, outLow), Math.max(all.out?.[1] ?? outHigh, outHigh)];
    const watts = wattsOf(load, out);
    if (watts) {
      all.used = all.used.map((wh, i) => wh + (watts[i] * seconds) / 3600);
      all.usedFor += seconds;
      const most = wattsOf(loadHigh, out)[1];
      if (!all.peak || most > all.peak.v) all.peak = { v: most, at };
    }
    all.seconds += seconds;
    sum += average * seconds;
    if (average >= S.config.low && average <= S.config.high) all.normal += seconds;
  }
  if (all.seconds) all.average = sum / all.seconds;
  /** How many of each kind there were, how long they took inside of this time, and the furthest. */
  all.of = {};
  for (const e of events) {
    const end = untilOf(e);
    if (e.start >= to || Math.max(end, e.start) < from) continue;
    const one = (all.of[e.kind] ??= { n: 0, ms: 0, most: 0 });
    one.n++;
    one.ms += Math.max(Math.min(end, to) - Math.max(e.start, from), 0);
    one.most = Math.max(one.most, e.worst ?? 0);
  }
  all.corrected = (all.of.boost?.ms ?? 0) + (all.of.trim?.ms ?? 0);
  return all;
}
/** Newest first, with what is still going on. */
function allEvents() {
  const open = S.now?.open ?? [],
    known = new Set(open.map((e) => `${e.kind}${e.start}`));
  return [...S.events.filter((e) => !known.has(`${e.kind}${e.start}`)), ...open].sort(
    (a, b) => b.start - a.start,
  );
}
