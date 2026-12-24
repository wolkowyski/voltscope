/* ---------- the data of a time, in a table ---------- */
/** How much time each row is, by how much is seen: five minutes, an hour, a day or a month. */
const ROW_OF = { day: null, week: "hour", month: "day", year: "month" };
const TABLE_FEW = 24; // how many rows are seen until somebody asks for all
/** `[its name, how it is said, how many decimals]`: each one gets its figure from a row by its place. */
const COLUMNS = [
  [L("Momento", "Moment"), (row) => row.name],
  [L("Mínima", "Lowest"), 0, "V"],
  [L("Promedio", "Average"), 0, "V"],
  [L("Máxima", "Highest"), 0, "V"],
  [L("Salida", "Output"), 0, "V"],
  [L("Normal", "Normal"), 0, "%"],
  [L("Consumo", "Used"), 0, "W"],
  [L("Batería", "Battery"), 1, "V"],
  [L("Frecuencia", "Frequency"), 1, "Hz"],
];
const table = { open: kept("table", "no") === "yes", sort: 0, down: true, all: false, for: "" };
/** What a stretch of time is, from its five minutes: `figures` in the order of the columns. */
function rowOf(start, volts, name) {
  let seconds = 0,
    normal = 0;
  const sums = {},
    mean = (key, value, long) => {
      if (value == null) return;
      const [sum, whole] = sums[key] ?? [0, 0];
      sums[key] = [sum + value * long, whole + long];
    };
  let least = Infinity,
    most = -Infinity;
  for (const one of volts) {
    const [, long, low, average, high, , out, , , load, , , hertz, , , battery] = one;
    least = Math.min(least, low);
    most = Math.max(most, high);
    seconds += long;
    if (zoneOf(average) === "normal") normal += long;
    mean("in", average, long);
    mean("out", out, long);
    mean("watts", wattsOf(load, out)?.[1], long);
    mean("battery", battery, long);
    mean("hertz", hertz, long);
  }
  const of = (key) => (sums[key]?.[1] ? sums[key][0] / sums[key][1] : null);
  return {
    start,
    name,
    figures: [
      start,
      least,
      of("in"),
      most,
      of("out"),
      seconds ? (normal / seconds) * 100 : null,
      of("watts"),
      of("battery"),
      of("hertz"),
    ],
  };
}
/** The rows of what is seen, in order of time. */
function rowsOf({ volts }) {
  const size = ROW_OF[scale],
    groups = new Map();
  for (const one of volts) {
    const day = new Date(one[0] * 1000);
    if (size === "hour") day.setMinutes(0, 0, 0);
    if (size === "day") day.setHours(0, 0, 0, 0);
    if (size === "month") [day.setDate(1), day.setHours(0, 0, 0, 0)];
    const start = day.getTime();
    if (!groups.has(start)) groups.set(start, []);
    groups.get(start).push(one);
  }
  const names = {
    day: (ms) => clock(ms),
    week: (ms) => `${long(ms, { weekday: "short", day: "numeric" })}, ${clock(ms)}`,
    month: (ms) => long(ms, { weekday: "short", day: "numeric", month: "short" }),
    year: (ms) => capital(long(ms, { month: "long" })),
  };
  return [...groups].map(([start, own]) => rowOf(start, own, names[scale](start)));
}
const cellSaid = (i, row) => {
  if (!i) return row.name;
  const [, digits, unit] = COLUMNS[i],
    v = row.figures[i];
  return v == null ? "—" : `${number(digits).format(i === 6 ? roundTen(v) : v)} ${unit}`;
};
/** The ones that somebody looks for, in the order that was asked. */
function tableRows() {
  const wanted = $("table-search").value.trim().toLowerCase(),
    odd = $("table-odd").checked,
    way = table.down ? -1 : 1;
  return rowsOf(past)
    .filter(
      (row) =>
        (!odd || zoneOf(row.figures[1]) !== "normal" || zoneOf(row.figures[3]) !== "normal") &&
        (!wanted || COLUMNS.some((_, i) => cellSaid(i, row).toLowerCase().includes(wanted))),
    )
    .sort((a, b) => {
      const [x, y] = [a, b].map(({ figures }) => figures[table.sort]);
      // What is not known goes at the end whatever the order.
      return x == null || y == null ? (x == null) - (y == null) : (x - y) * way;
    });
}
function renderTable() {
  if (!past) return;
  $("table-box").hidden = $("table-tools").hidden = !table.open;
  $("table-open").setAttribute("aria-expanded", table.open);
  setText($("table-open"), table.open ? L("Ocultar", "Hide") : L("Ver la tabla", "See the table"));
  if (!table.open) {
    setText(
      $("table-note"),
      L(
        "Mínimo, promedio y máximo de cada intervalo, para ordenar y buscar.",
        "The lowest, the average and the highest of each stretch, to sort and search.",
      ),
    );
    return;
  }
  const rows = tableRows(),
    shown = table.all ? rows : rows.slice(0, TABLE_FEW),
    wanted = JSON.stringify([scale, table.sort, table.down, shown.map((row) => [row.start, row.figures])]);
  setText(
    $("table-note"),
    !rows.length
      ? L("Ningún intervalo coincide.", "No stretch matches.")
      : L(
          `${count(rows.length, "intervalo", "intervalos")} de ${{ day: "5 minutos", week: "una hora", month: "un día", year: "un mes" }[scale]}. Mínima, promedio y máxima son de la entrada; los watts, una estimación.`,
          `${count(rows.length, "stretch", "stretches")} of ${{ day: "5 minutes", week: "an hour", month: "a day", year: "a month" }[scale]}. The lowest, the average and the highest are of the input; the watts, an estimate.`,
        ),
  );
  if (table.for === wanted) return;
  table.for = wanted;
  const focused = document.activeElement?.dataset?.column;
  $("table-box").replaceChildren(
    el(
      "table",
      {},
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          COLUMNS.map(([name], i) =>
            el(
              "th",
              {
                scope: "col",
                "aria-sort": i !== table.sort ? "none" : table.down ? "descending" : "ascending",
              },
              el("button", { type: "button", data: { column: i } }, name),
            ),
          ),
        ),
      ),
      el(
        "tbody",
        {},
        shown.map((row) =>
          el(
            "tr",
            {},
            COLUMNS.map((_, i) => {
              const tone = i > 0 && i < 4 ? zoneOf(row.figures[i]) : null;
              return el(
                i ? "td" : "th",
                { ...(i ? {} : { scope: "row" }), data: tone && tone !== "normal" ? { tone } : {} },
                cellSaid(i, row),
              );
            }),
          ),
        ),
      ),
    ),
    ...(rows.length > shown.length
      ? [
          el(
            "button",
            { type: "button", className: "plain", id: "table-all" },
            L(`Mostrar los ${rows.length}`, `Show all ${rows.length}`),
          ),
        ]
      : []),
  );
  if (focused != null) $("table-box").querySelector(`[data-column="${focused}"]`)?.focus();
}
$("table-open").addEventListener("click", () => {
  table.open = !table.open;
  keep("table", table.open ? "yes" : "no");
  renderTable();
});
$("table-box").addEventListener("click", (e) => {
  if (e.target.closest("#table-all")) table.all = true;
  const column = e.target.closest("[data-column]")?.dataset.column;
  if (column != null) {
    table.down = table.sort === Number(column) ? !table.down : true;
    table.sort = Number(column);
  }
  renderTable();
});
for (const id of ["table-search", "table-odd"])
  $(id).addEventListener("input", () => {
    table.all = false;
    renderTable();
  });
