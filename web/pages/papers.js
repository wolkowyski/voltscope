/* ---------- when it was bought, and until when it is covered ---------- */
/** The same day some months later. The 31st of a month that is shorter is its last day: src/dates.rs does the same. */
function monthsLater(ms, months) {
  const day = new Date(ms),
    wanted = day.getDate();
  day.setDate(1);
  day.setMonth(day.getMonth() + months);
  day.setDate(Math.min(wanted, new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()));
  return day.getTime();
}
const dayMs = (text) => new Date(`${text}T00:00`).getTime();
/** How many months a battery lasts: its manual says three years, and it can be changed. */
const batteryLife = () => Number(S.config.battery_life) || LIFE_MONTHS;
/** Each term that has a date and a length: from when, until when, and its name. */
function termsOf(config) {
  const battery = batteries().at(-1)?.at,
    bought = config.bought && dayMs(config.bought);
  return [
    ["ups", bought, config.warranty, L("Garantía del UPS", "Warranty of the UPS")],
    ["battery", battery, config.battery_warranty, L("Garantía de la batería", "Warranty of the battery")],
    ["battery", battery, config.battery_life, L("Vida útil de la batería", "Life of the battery")],
  ].flatMap(([of, from, months, name]) =>
    from && Number(months) ? [{ of, name, from, to: monthsLater(from, Number(months)) }] : [],
  );
}
/** What is left of a term, in words and with its colour. */
function termSaid({ from, to }, now = Date.now()) {
  const left = to - now;
  if (left <= 0) return [L(`Terminó el ${dayOf(to)}`, `It ended on ${dayOf(to)}`), "quiet"];
  const long =
    left < 45 * DAY_MS ? count(Math.ceil(left / DAY_MS), L("día", "day"), L("días", "days")) : ageOf(left);
  return [
    L(`Hasta el ${dayOf(to)}, quedan ${long}`, `Until ${dayOf(to)}, ${long} left`),
    left < 30 * DAY_MS ? "high" : left < (to - from) * 0.2 ? "battery" : "normal",
  ];
}
let termsFor = "";
function renderTerms() {
  const terms = termsOf(S.config),
    wanted = JSON.stringify([terms, dayOf(Date.now())]);
  if (termsFor === wanted) return;
  termsFor = wanted;
  for (const box of ["ups", "battery"])
    $(`terms-${box}`).replaceChildren(
      ...terms
        .filter(({ of }) => of === box)
        .map((term) => {
          const [said, tone] = termSaid(term);
          return el(
            "div",
            { className: "term", data: { tone } },
            el("b", {}, term.name),
            el("span", {}, said),
            el(
              "div",
              { className: "life-bar", style: { "--gone": placeOf(Date.now(), term.from, term.to) } },
              el("i"),
            ),
          );
        }),
    );
}
