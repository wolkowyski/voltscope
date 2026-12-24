/* ---------- a time next to another one ---------- */
let against = null, // a moment inside of the other time, or nothing for the one before
  other = null; // its limits and its five minutes
/** From when to when the other one goes. If the one that is seen is not over, the other one is cut at the same point. */
function againstPeriod() {
  const [from, to] = against ? periodOf(against) : periodOf(at, -1),
    [own, end] = periodOf(at);
  return { from, to: end > Date.now() ? Math.min(from + (Date.now() - own), to) : to, whole: [from, to] };
}
async function bringAgainst() {
  const { from, to, whole } = againstPeriod(),
    volts = await askVolts(from, to);
  if (volts) other = { from, to, whole, volts };
}
/**
 * What is compared: its name, its figure in each time, how it is said, and which way is better: 1 up, -1 down, 0 neither.
 * What adds up depends on how long it was measured, so the shares go by the time that was measured.
 */
function comparedRows(a, b) {
  const share = (sum, ms) => (sum.seconds ? (ms / 1000 / sum.seconds) * 100 : null),
    percent = (v) => `${number(v && v < 10 ? 1 : 0).format(v)} %`,
    watts = (sum) => (sum.usedFor ? (sum.used[1] / sum.usedFor) * 3600 : null),
    both = (name, of, say, better = 0) => ({ name, a: of(a), b: of(b), say, better });
  return [
    both(
      L("Tiempo en tensión normal", "Time within the normal"),
      (s) => share(s, s.normal * 1000),
      percent,
      1,
    ),
    both(L("Tensión promedio", "Average voltage"), (s) => s.average, fmtV),
    both(L("Tensión mínima", "Lowest voltage"), (s) => s.low?.v, fmtV, 1),
    both(L("Tensión máxima", "Highest voltage"), (s) => s.high?.v, fmtV, -1),
    both(
      L("Cortes de energía", "Power outages"),
      (s) => (s.seconds ? (s.of.outage?.n ?? 0) : null),
      nf0.format,
      -1,
    ),
    both(
      L("Tiempo con tensión baja", "Time with low voltage"),
      (s) => share(s, s.of.low?.ms ?? 0),
      percent,
      -1,
    ),
    both(
      L("Tiempo con corrección del UPS", "Time corrected by the UPS"),
      (s) => share(s, s.corrected),
      percent,
    ),
    both(L("Consumo medio, estimado", "Average consumption, estimated"), watts, fmtW),
  ];
}
/** The change from the other one to this one, in the unit of the figure, and whether it is for good. */
function changeSaid({ a, b, say, better }) {
  if (a == null || b == null) return ["—", "quiet"];
  const by = a - b;
  if (say(Math.abs(by)) === say(0)) return [L("Igual", "The same"), "quiet"];
  const tone = better ? (by * better > 0 ? "normal" : "high") : "ink";
  const said = `${by > 0 ? "+" : "−"}${say(Math.abs(by))}`;
  // From 40 % to 50 % there are ten points, not a 10 %.
  return [said.replace("%", L("puntos", "points")), tone];
}
/** The name of a time, with its year if it is not this one. */
function shortName([from, to]) {
  const year = new Date(from).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" },
    day = (ms) => long(ms, { day: "numeric", month: "short", ...year });
  return {
    day: () => capital(long(from, { weekday: "short", day: "numeric", month: "short", ...year })),
    week: () => L(`${day(from)} al ${day(to - 1)}`, `${day(from)} to ${day(to - 1)}`),
    month: () => capital(long(from, { month: "long", year: "numeric" })),
    year: () => long(from, { year: "numeric" }),
  }[scale]();
}
/** The average voltage of each hour of the day. */
function byHour(volts) {
  const sums = Array.from({ length: 24 }, () => [0, 0]);
  for (const [start, seconds, , average] of volts) {
    const one = sums[new Date(start * 1000).getHours()];
    one[0] += average * seconds;
    one[1] += seconds;
  }
  return sums.map(([sum, seconds]) => (seconds ? sum / seconds : null));
}
/** Both times along the hours of the day, one line for each. */
function drawBothHours(a, b, names) {
  const known = [...a, ...b].filter((v) => v != null),
    { low, high } = S.config,
    [least, most] = [Math.min(low, ...known) - 3, Math.max(high, ...known) + 3],
    [W, H] = innerWidth < 700 ? [440, 220] : [900, 220],
    X = (h) => 44 + ((h + 0.5) / 24) * (W - 56),
    Y = (v) => 12 + ((most - v) / (most - least)) * (H - 44),
    line = (values) =>
      values
        .map((v, h) =>
          v == null ? "" : `${values[h - 1] == null ? "M" : "L"}${X(h).toFixed(1)} ${Y(v).toFixed(1)}`,
        )
        .join(""),
    // An hour with nothing at its sides would be a line without length.
    dots = (values) =>
      values.flatMap((v, h) =>
        v != null && values[h - 1] == null && values[h + 1] == null ? [[X(h), Y(v)]] : [],
      ),
    text = (x, y, said, more) => svg("text", { x, y, ...more }, said);
  return svg(
    "svg",
    {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": L(
        "Tensión promedio de cada hora, en los dos períodos",
        "Average voltage of each hour, in both times",
      ),
    },
    svg("rect", { class: "band", x: 44, width: W - 56, y: Y(high), height: Y(low) - Y(high) }),
    [low, NOMINAL, high].map((v) => [
      svg("line", { class: "axis", x1: 44, x2: W - 12, y1: Y(v), y2: Y(v) }),
      text(38, Y(v) + 4, `${v}`, { "text-anchor": "end" }),
    ]),
    [0, 6, 12, 18, 23].map((h) => text(X(h), H - 8, `${h} h`, { "text-anchor": "middle" })),
    [
      [b, "other"],
      [a, "own"],
    ].map(([values, kind]) => [
      svg("path", { class: kind, d: line(values) || "M0 0" }, svg("title", {}, names[kind])),
      dots(values).map(([cx, cy]) => svg("circle", { class: kind, cx, cy, r: 3 })),
    ]),
  );
}
let againstFor = "";
function renderAgainst() {
  if (!past || !other) return;
  const own = sumUp(past.volts, allEvents(), past.from, past.to),
    before = sumUp(other.volts, allEvents(), other.from, other.to),
    [name, otherName] = [shortName([past.from, past.to]), shortName(other.whole)],
    rows = comparedRows(own, before);
  setText($("against-name"), otherName);
  $("against-later").disabled = other.whole[1] > Date.now();
  $("against").hidden = $("against-hours").hidden = !own.seconds || !before.seconds;
  const wanted = JSON.stringify([
    rows.map(({ a, b }) => [a, b]),
    name,
    otherName,
    innerWidth < 700,
    S.config.low,
  ]);
  if (againstFor === wanted) return;
  againstFor = wanted;
  setText($("against-said"), againstSaid(own, before, otherName));
  // With little in common, what adds up cannot be compared: it is said.
  const [less, more] = [own.seconds, before.seconds].sort((a, b) => a - b),
    cut = other.to < other.whole[1];
  setText(
    $("against-note"),
    [
      cut
        ? L(
            "El período actual no terminó: el otro se cuenta hasta el mismo momento.",
            "The current one is not over: the other one counts up to the same point.",
          )
        : "",
      less && more / less > 1.25
        ? L(
            `Se midió durante ${duration(own.seconds * 1000)} y ${duration(before.seconds * 1000)}. Los porcentajes tienen en cuenta esa diferencia; los cortes, no.`,
            `It was measured for ${duration(own.seconds * 1000)} and ${duration(before.seconds * 1000)}. The percentages take that into account; the outages do not.`,
          )
        : "",
    ]
      .filter(Boolean)
      .join(" "),
  );
  if ($("against").hidden) return;
  $("against").replaceChildren(
    el(
      "div",
      { className: "against-row against-names" },
      el("span"),
      el("b", { className: "own" }, name),
      el("b", { className: "other" }, otherName),
      el("span", {}, L("Cambio", "Change")),
    ),
    ...rows.map((row) => {
      const [change, tone] = changeSaid(row),
        most = Math.max(row.a ?? 0, row.b ?? 0),
        // A voltage is never near zero: what tells is how far it is from the others.
        base = row.say === fmtV ? Math.min(row.a ?? most, row.b ?? most, S.config.low) - 10 : 0,
        bar = (v, kind) =>
          el(
            "span",
            { className: `against-figure ${kind}` },
            el("em", {}, v == null ? "—" : row.say(v)),
            el("i", { style: { "--long": v == null ? "0%" : placeOf(v, base, most || 1) } }),
          );
      return el(
        "div",
        { className: "against-row" },
        el("span", {}, row.name),
        bar(row.a, "own"),
        bar(row.b, "other"),
        el("strong", { data: { tone } }, change),
      );
    }),
  );
  $("against-hours").replaceChildren(
    el(
      "p",
      { className: "against-key" },
      el("b", {}, L("Tensión promedio de cada hora", "Average voltage of each hour")),
      el("span", { className: "own" }, el("i"), name),
      el("span", { className: "other" }, el("i"), otherName),
    ),
    drawBothHours(byHour(past.volts), byHour(other.volts), { own: name, other: otherName }),
  );
}
/** The most important of it, in one sentence. */
function againstSaid(own, before, name) {
  if (!own.seconds) return L("Este período no tiene mediciones.", "This time was not measured.");
  if (!before.seconds)
    return L(
      `No hay mediciones de ${name.toLowerCase()} para comparar.`,
      `There are no measurements of ${name} to compare with.`,
    );
  const [a, b] = [own, before].map((sum) => (sum.normal / sum.seconds) * 100),
    points = Math.round(Math.abs(a - b)),
    volts = Math.round(own.average - before.average),
    also = volts
      ? L(
          ` El promedio ${volts > 0 ? "subió" : "bajó"} ${fmtV(Math.abs(volts))}.`,
          ` The average went ${volts > 0 ? "up" : "down"} ${fmtV(Math.abs(volts))}.`,
        )
      : L(" El promedio no cambió.", " The average did not change.");
  if (!points)
    return (
      L("La tensión fue igual de estable en ambos períodos.", "The voltage was as steady in both times.") +
      also
    );
  return (
    L(
      `La tensión fue ${a > b ? "más" : "menos"} estable: ${nf0.format(points)} ${points === 1 ? "punto" : "puntos"} ${a > b ? "más" : "menos"} de tiempo en valores normales.`,
      `The voltage was ${a > b ? "steadier" : "less steady"}: ${nf0.format(points)} ${points === 1 ? "point" : "points"} ${a > b ? "more" : "less"} of the time within the normal.`,
    ) + also
  );
}
/** The other one moves without touching the one that is seen. */
function moveAgainst(step) {
  against = periodOf(against ?? periodOf(at, -1)[0], step)[0];
  bringAgainst().then(renderAgainst);
}
$("against-earlier").append(icon("back"));
$("against-later").append(icon("next"));
$("against-earlier").addEventListener("click", () => moveAgainst(-1));
$("against-later").addEventListener("click", () => moveAgainst(1));
