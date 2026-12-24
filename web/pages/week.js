/* ---------- the map of each hour of each day ---------- */
/** The colours of a relief map, from the water to the rock: how far a voltage is from 220 V, up to a little past the limits. */
function tintOf(volts) {
  const { low, high } = S.config,
    under = volts < NOMINAL,
    end = under ? low - 8 : high + 8,
    share = Math.min((volts - NOMINAL) / (end - NOMINAL), 1);
  return `color-mix(in oklab, var(--${under ? "low" : "high"}) ${(share * 100).toFixed(0)}%, var(--normal))`;
}
/** Each hour between two moments: what it adds up to, and the outages that began in it. */
function hoursOf(volts, events, from, to) {
  const found = new Map();
  for (const one of volts) {
    const hour = new Date(one[0] * 1000).setMinutes(0, 0, 0);
    if (hour < from || hour >= to) continue;
    if (!found.has(hour)) found.set(hour, []);
    found.get(hour).push(one);
  }
  const cuts = new Map();
  for (const e of events)
    if (["outage", "died"].includes(e.kind) && e.start >= from && e.start < to) {
      const hour = new Date(e.start).setMinutes(0, 0, 0);
      cuts.set(hour, (cuts.get(hour) ?? 0) + 1);
    }
  return { hours: new Map([...found].map(([hour, own]) => [hour, sumUp(own, [], hour, hour + 36e5)])), cuts };
}
const hourSaid = (hour) => {
  const h = new Date(hour).getHours();
  return `${capital(long(hour, { weekday: "long", day: "numeric" }))}, ${L(`de ${h} a ${h + 1} h`, `${h}:00 to ${h + 1}:00`)}`;
};
let weekSaid = "";
function renderWeek({ from, to, volts }) {
  const box = $("week"),
    { hours, cuts } = hoursOf(volts, allEvents(), from, to),
    rows = [];
  let nth = 0;
  for (let day = from; day < to && day <= Date.now(); day = periodOf(day, 1, "day")[0], nth++) {
    const name = long(
        day,
        scale === "week" ? { weekday: "long", day: "numeric" } : { weekday: "short", day: "numeric" },
      ),
      head = el("button", { type: "button", className: "week-day", data: { day } }, capital(name));
    rows.push(
      head,
      ...Array.from({ length: 24 }, (_, h) => {
        const hour = new Date(day).setHours(h),
          sum = hours.get(hour),
          cut = cuts.get(hour),
          said = [
            sum?.low
              ? L(
                  `${fmtV(sum.average)} en promedio, entre ${sum.low.v} y ${sum.high.v}`,
                  `${fmtV(sum.average)} on average, between ${sum.low.v} and ${sum.high.v}`,
                )
              : L("sin medir", "not measured"),
            ...(cut ? [count(cut, L("corte", "outage"), L("cortes", "outages"))] : []),
          ].join(". ");
        return el("i", {
          className: `week-hour${sum?.low ? "" : " none"}${cut ? " cut" : ""}`,
          style: sum?.low ? { "--tint": tintOf(sum.average), "--turn": h + nth * 2 } : {},
          data: { said: `${hourSaid(hour)}: ${said}.`, day },
        });
      }),
    );
  }
  box.replaceChildren(
    el("span"),
    ...Array.from({ length: 24 }, (_, h) => el("span", { className: "week-name" }, h % 3 ? "" : `${h}`)),
    ...rows,
  );
  const known = [...hours].filter(([, sum]) => sum.average),
    by = (better) => known.reduce((a, b) => (better(b[1].average, a[1].average) ? b : a)),
    all = [...cuts.values()].reduce((a, b) => a + b, 0);
  weekSaid = !known.length
    ? L("Todavía no hay mediciones en este tiempo.", "There are no measurements in this time yet.")
    : [
        [L("Lo más bajo", "The lowest"), by((a, b) => a < b)],
        [L("Lo más alto", "The highest"), by((a, b) => a > b)],
      ]
        .map(([name, [hour, sum]]) => `${name}: ${hourSaid(hour).toLowerCase()}, ${fmtV(sum.average)}.`)
        .concat(all ? count(all, L("corte.", "outage."), L("cortes.", "outages.")) : [])
        .join(" ");
  setText($("week-told"), weekSaid);
  const { low, high } = S.config;
  $("week-ends").replaceChildren(...[low - 8, NOMINAL, high + 8].map((v) => el("span", {}, `${v} V`)));
}
$("week").addEventListener("pointerover", (e) => {
  if (e.target.dataset.said) setText($("week-told"), e.target.dataset.said);
});
$("week").addEventListener("pointerleave", () => setText($("week-told"), weekSaid));
$("week").addEventListener("click", (e) => {
  const { day } = e.target.dataset;
  if (day) goTo("day", Number(day));
});
