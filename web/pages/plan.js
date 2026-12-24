/* ---------- what if I plug this in? ---------- */
/** What is usually plugged in, with the watts that each thing uses more or less. The real ones are on its label. */
const DEVICES = {
  gamer: [L("PC para juegos, en uso", "Gaming PC, playing"), 400],
  office: [L("PC de oficina", "Office PC"), 120],
  notebook: [L("Notebook", "Laptop"), 65],
  console: [L("Consola de juegos, en uso", "Console, playing"), 200],
  wide: [L("Monitor para juegos de 27″", "27″ gaming monitor"), 45],
  monitor: [L("Monitor de 24″", "24″ monitor"), 25],
  tv: [L("Televisor de 50″", "50″ TV"), 100],
  router: [L("Router o módem", "Router or modem"), 12],
  speakers: [L("Parlantes de PC", "PC speakers"), 20],
  charger: [L("Cargador de teléfono", "Phone charger"), 20],
  lamp: [L("Lámpara LED", "LED lamp"), 10],
  printer: [L("Impresora a tinta", "Inkjet printer"), 25],
};
/** What never goes there, and why. */
const NEVER_THERE = [
  [
    L("Impresora láser", "Laser printer"),
    L(
      "El manual lo prohíbe: al calentar, consume de forma repentina más de lo que el UPS puede entregar.",
      "The manual forbids it: while it heats up it suddenly asks for more than the UPS gives.",
    ),
  ],
  [
    L("Estufa, hervidor, secador", "Heater, kettle, hair dryer"),
    L(
      "Consumen de 1000 a 2000 W: de dos a cuatro veces el límite.",
      "They use 1000 to 2000 W: two to four times the limit.",
    ),
  ],
  [
    L("Refrigerador, ventilador, bomba", "Fridge, fan, pump"),
    L(
      "Los motores arrancan con mucha más corriente y no son compatibles con la onda en escalones que entrega el UPS con batería.",
      "Motors start with much more current, and do not get along with the stepped wave that the UPS gives on battery.",
    ),
  ],
];
const MOST_SHOWN = 1.5; // times what the UPS can give: how far its bar goes
const plan = { from: "now", many: {}, other: 0, ...JSON.parse(kept("plan", "{}")) };
/** The watts of what is chosen, one by one: `[name, watts]`. */
function planned() {
  const now = plan.from === "now" ? wattsNow()?.[1] : 0;
  return [
    ...(now ? [[L("Consumo actual", "What you use already"), roundTen(now)]] : []),
    ...Object.entries(plan.many)
      .filter(([key, n]) => DEVICES[key] && n > 0)
      .map(([key, n]) => [n > 1 ? `${n} × ${DEVICES[key][0]}` : DEVICES[key][0], n * DEVICES[key][1]]),
    ...(plan.other > 0 ? [[L("Otro equipo", "Something else"), plan.other]] : []),
  ];
}
/** Whether the UPS stands some watts: the colour, the answer and what would happen. */
function planSaid(watts) {
  const share = watts / MOST_W,
    much = `${nf0.format(share * 100)} %`;
  if (!watts)
    return [
      "quiet",
      L("Selecciona un equipo", "Choose something"),
      L("Elige lo que quieres conectar.", "Touch what you want to plug in."),
    ];
  if (share > 1.3)
    return [
      "outage",
      L("Supera la capacidad", "It cannot stand it"),
      L(
        `Es el ${much} de su capacidad. Según el manual, en un corte se apaga a los 3 segundos.`,
        `It is ${much} of what it gives. According to its manual, in an outage it turns off after 3 seconds.`,
      ),
    ];
  if (share >= 1.1)
    return [
      "outage",
      L("Supera la capacidad", "It cannot stand it"),
      L(
        `Es el ${much} de su capacidad. Según el manual, en un corte se apaga al minuto.`,
        `It is ${much} of what it gives. According to its manual, in an outage it turns off after a minute.`,
      ),
    ];
  if (share > 1)
    return [
      "outage",
      L("Supera el límite", "It goes over the limit"),
      L(
        `Es el ${much} de su capacidad. Puede funcionar con red eléctrica y apagarse en el primer corte.`,
        `It is ${much} of what it gives. It may work with power and turn off in the first outage.`,
      ),
    ];
  if (share >= 0.8)
    return [
      "high",
      L("Es posible, con poco margen", "It fits, but barely"),
      L(
        `Es el ${much}. Un pico de consumo puede superarlo: conviene pasar algún equipo a la toma blanca.`,
        `It is ${much}. A peak of consumption may go over: better leave something in the white outlet.`,
      ),
    ];
  return [
    "normal",
    L("Es adecuado", "It stands it well"),
    L(
      `Es el ${much}: quedan unos ${fmtW(MOST_W - watts)}.`,
      `It is ${much}: some ${fmtW(MOST_W - watts)} are left.`,
    ),
  ];
}
$("plan-devices").append(
  ...Object.entries(DEVICES).map(([key, [name, watts]]) =>
    el(
      "li",
      { data: { device: key } },
      el(
        "button",
        { type: "button", className: "device", data: { add: 1 } },
        el("b", {}, name),
        el("span", {}, `${watts} W`),
      ),
      el(
        "button",
        {
          type: "button",
          className: "device-less",
          data: { add: -1 },
          "aria-label": L(`Quitar: ${name}`, `Take away: ${name}`),
        },
        "−",
      ),
      el("output", { className: "device-many" }),
    ),
  ),
);
$("plan-never").append(
  ...NEVER_THERE.map(([name, why]) => el("li", {}, el("b", {}, name), el("span", {}, why))),
);
setText($("plan-most"), `${MOST_W} W`);
let planFor = "";
function renderPlan() {
  const all = planned(),
    watts = all.reduce((sum, [, w]) => sum + w, 0),
    { state } = batteryNow(),
    wanted = JSON.stringify([all, plan, state]);
  if (planFor === wanted) return;
  planFor = wanted;
  mark($("plan-from"), "from", plan.from);
  for (const item of $("plan-devices").children) {
    const n = plan.many[item.dataset.device] ?? 0;
    item.toggleAttribute("data-in", n > 0);
    setText(item.lastChild, n ? `${n}` : "");
    item.children[1].hidden = !n;
  }
  const [tone, title, more] = planSaid(watts),
    full = MOST_W * MOST_SHOWN;
  $("plan-result").dataset.tone = tone;
  spin($("plan-watts"), watts ? nf0.format(watts) : "0");
  setText($("plan-title"), title);
  setText($("plan-more"), more);
  // Each thing, one beside the other, over what the UPS can give.
  $("plan-bar").replaceChildren(
    ...all.map(([name, w], i) =>
      el("i", {
        style: { width: `${(w / Math.max(full, watts)) * 100}%`, "--nth": i },
        title: `${name}: ${nf0.format(w)} W`,
      }),
    ),
  );
  $("plan-limit").style.left = `${(MOST_W / Math.max(full, watts)) * 100}%`;
  $("plan-list").replaceChildren(
    ...all.map(([name, w], i) =>
      el("li", { style: { "--nth": i } }, el("i"), el("span", {}, name), el("b", {}, `${nf0.format(w)} W`)),
    ),
  );
  setText(
    $("plan-lasts"),
    watts > MOST_W * 1.3 ? "3 s" : watts >= MOST_W * 1.1 ? "1 min" : capital(fmtMinutes(minutesOf(watts))),
  );
  setText(
    $("plan-battery"),
    state === "spent"
      ? L(
          "Con una batería nueva. Con la actual, nada: en el último corte no resistió.",
          "With a new battery. With yours, nothing: it did not hold in the last outage.",
        )
      : L(
          "Con una batería nueva, según la tabla de una equivalente. Una de dos o tres años dura bastante menos.",
          "With a new battery, worked out with the table of one like it. One of two or three years gives quite less.",
        ),
  );
}
function changePlan(change) {
  change();
  keep("plan", JSON.stringify(plan));
  renderPlan();
}
$("plan-devices").addEventListener("click", (e) => {
  const by = Number(e.target.closest("button")?.dataset.add),
    key = e.target.closest("[data-device]")?.dataset.device;
  if (!by || !key) return;
  changePlan(() => {
    plan.many[key] = Math.min(Math.max((plan.many[key] ?? 0) + by, 0), 9);
  });
});
$("plan-other").addEventListener("input", (e) =>
  changePlan(() => {
    plan.other = Math.min(Math.max(Math.round(Number(e.target.value)) || 0, 0), 5000);
  }),
);
$("plan-other").value = plan.other || "";
onPick($("plan-from"), "from", (from) => changePlan(() => Object.assign(plan, { from })));
$("plan-clear").addEventListener("click", () =>
  changePlan(() => {
    Object.assign(plan, { many: {}, other: 0 });
    $("plan-other").value = "";
  }),
);
