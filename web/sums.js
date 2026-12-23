/* ---------- what a stretch of time adds up to ---------- */
/** From a moment to another in milliseconds: how the voltage was, and how much there was of each event. */
function sumUp(volts, events, from, to) {
  const all = { seconds: 0, normal: 0, average: null, low: null, high: null, out: null };
  let sum = 0;
  for (const [start, seconds, low, average, high, outLow, , outHigh] of volts) {
    const at = start * 1000;
    if (at < from || at >= to) continue;
    if (!all.low || low < all.low.v) all.low = { v: low, at };
    if (!all.high || high > all.high.v) all.high = { v: high, at };
    if (outLow != null)
      all.out = [Math.min(all.out?.[0] ?? outLow, outLow), Math.max(all.out?.[1] ?? outHigh, outHigh)];
    all.seconds += seconds;
    sum += average * seconds;
    if (average >= S.config.low && average <= S.config.high) all.normal += seconds;
  }
  if (all.seconds) all.average = sum / all.seconds;
  /** How many of each kind there were, how long they took inside of this time, and the furthest. */
  all.of = {};
  for (const e of events) {
    const open = isOpen(e.kind)?.start === e.start,
      end = e.end ?? (open ? Date.now() : e.start);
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
