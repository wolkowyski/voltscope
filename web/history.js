/* ---------- the history ---------- */
let days = Number(localStorage.getItem("voltscope.days")) || 14,
  shownKind = "all",
  older = [];
const KINDS = {
  all: "Todo",
  outage: "Cortes",
  low: "Bajas",
  high: "Subas",
  glitch: "Picos",
  silent: "Sin datos",
};

async function loadHistory() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - days + 1);
  try {
    older = await (await fetch(`/volts?since=${Math.floor(from / 1000)}`)).json();
  } catch {
    return;
  } // the page already says that it does not answer
  renderHistory(from);
}
function renderHistory(from) {
  for (const b of $("days-span").children) b.setAttribute("aria-pressed", Number(b.dataset.days) === days);
  const byDay = new Map();
  for (const [t, low, , high] of older) {
    const key = new Date(t * 1000).toDateString(),
      d = byDay.get(key) ?? [low, high];
    byDay.set(key, [Math.min(d[0], low), Math.max(d[1], high)]);
  }
  const all = Array.from({ length: days }, (_, i) => {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    return d;
  });
  const values = [...byDay.values()],
    { low, high } = S.config,
    bottom = Math.min(low, ...values.map((d) => d[0])) - 8,
    top = Math.max(high, ...values.map((d) => d[1])) + 8;
  const up = (v) => 12 + ((v - bottom) / (top - bottom)) * 88; // the lowest part is for the dates
  // The colours change where the limits are, wherever the bar begins.
  const paint = ([a, b]) => {
    const at = (v) => `${Math.min(Math.max((v - a) / Math.max(b - a, 1), 0), 1) * 100}%`;
    return `linear-gradient(to top, var(--low) ${at(low)}, var(--normal) ${at(low)} ${at(high)}, var(--high) ${at(high)})`;
  };
  $("days").replaceChildren(
    ...[high, NOMINAL, low].map((v) =>
      el("div", { className: "level", style: { bottom: `${up(v)}%` } }, el("b", {}, `${v} V`)),
    ),
    ...all.map((d, i) => {
      const range = byDay.get(d.toDateString()),
        cuts = S.events.filter((e) => e.kind === "outage" && sameDay(e.start, d)).length,
        name = d.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
      const said = `${name}: ${range ? `de ${range[0]} a ${range[1]} V` : "sin mediciones"}${cuts ? `, ${cuts} ${cuts === 1 ? "corte" : "cortes"}` : ""}`;
      const every = Math.ceil(days / (innerWidth < 700 ? 5 : 14));
      return el(
        "div",
        { className: "day", tabIndex: 0, title: said, role: "img", "aria-label": said },
        range
          ? el("i", {
              style: {
                bottom: `${up(range[0])}%`,
                height: `${up(range[1]) - up(range[0])}%`,
                "--bar": paint(range),
              },
            })
          : null,
        cuts ? el("em") : null,
        (all.length - 1 - i) % every ? null : el("span", {}, `${d.getDate()}/${d.getMonth() + 1}`),
      );
    }),
  );
  const since = from.getTime(),
    inside = allEvents().filter((e) => e.start >= since),
    count = (kind) => inside.filter((e) => e.kind === kind).length,
    say = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : null);
  const parts = [
    say(count("outage"), "corte", "cortes"),
    say(count("low"), "baja", "bajas"),
    say(count("high"), "suba", "subas"),
    say(count("glitch"), "pico breve", "picos breves"),
  ].filter(Boolean);
  const whole = values.length
    ? `La tensión anduvo ${between(Math.min(...values.map((d) => d[0])), Math.max(...values.map((d) => d[1])))}`
    : "Todavía no hay mediciones";
  setText(
    $("history-sum"),
    values.length
      ? `En los últimos ${days} días, ${parts.length ? `hubo ${new Intl.ListFormat("es").format(parts)}.` : "no hubo cortes ni tensión fuera de lo normal."} ${whole}.`
      : `${whole}. Dejá VoltScope abierto y el historial se arma solo.`,
  );
  renderEvents();
}
function renderEvents() {
  for (const b of $("kinds").children) b.setAttribute("aria-pressed", b.dataset.kind === shownKind);
  const events = allEvents().filter((e) => shownKind === "all" || e.kind === shownKind),
    MOST = 200;
  $("events").replaceChildren(
    ...events.slice(0, MOST).map(eventItem),
    ...(events.length
      ? []
      : [
          el(
            "li",
            { className: "empty" },
            shownKind === "all" ? "Todavía no pasó nada para anotar." : "No hay ninguno de estos.",
          ),
        ]),
    ...(events.length > MOST
      ? [el("li", { className: "empty" }, `Y ${events.length - MOST} más viejos, en events.csv.`)]
      : []),
  );
}
$("kinds").append(
  ...Object.entries(KINDS).map(([kind, name]) => {
    const b = el("button", { type: "button" }, name);
    b.dataset.kind = kind;
    return b;
  }),
);
$("days-span").addEventListener("click", (e) => {
  const chosen = Number(e.target.dataset?.days);
  if (chosen) {
    days = chosen;
    localStorage.setItem("voltscope.days", days);
    loadHistory();
  }
});
$("kinds").addEventListener("click", (e) => {
  const chosen = e.target.dataset?.kind;
  if (chosen) {
    shownKind = chosen;
    renderEvents();
  }
});
