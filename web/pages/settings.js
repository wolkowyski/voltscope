/* ---------- settings ---------- */
const form = $("settings"),
  fields = form.elements;
const outletNames = () => S.config.outlets.split("|");
/** Its outlets as they are seen from behind, to write what is in each one. */
const outletPlate = () =>
  [
    L("Blanca, sin batería", "White, without battery"),
    L("Negra superior", "Black, upper"),
    L("Negra inferior izquierda", "Black, lower left"),
    L("Negra inferior derecha", "Black, lower right"),
  ].map((name, i) =>
    el(
      "label",
      { className: i ? "socket" : "socket white" },
      el("span", {}, name),
      el("input", {
        name: `outlet${i}`,
        maxLength: 24,
        autocomplete: "off",
        placeholder: L("Libre", "Free"),
      }),
    ),
  );
$("outlet-plate").append(...outletPlate());
const TOPICS = [
  "notice_outage",
  "notice_range",
  "notice_correction",
  "notice_load",
  "notice_silent",
  "notice_dates",
];
/** The hours when the alarm of the UPS is silent. */
const HOURS = ["quiet_from", "quiet_to"];
/** The dates and the months of what was bought. */
const PAPERS = ["bought", "warranty", "battery_warranty", "battery_life"];
let startsAlone = null, // with Windows: only the PC knows
  since = null; // the first moment that is kept
/** Each group: its drawing, its name and how it is now, in a few words. */
const PANES = {
  tomas: [
    "plug",
    L("Tomas", "Outlets"),
    () => outletNames().filter(Boolean).join(", ") || L("Sin completar", "Not filled in"),
  ],
  ups: [
    "battery",
    L("Tu UPS", "Your UPS"),
    () => L(`${MODEL?.name ?? "Otro"}, ${MOST_W} W`, `${MODEL?.name ?? "Another"}, ${MOST_W} W`),
  ],
  compra: [
    "paper",
    L("Compra y garantías", "Purchase and warranties"),
    () => {
      const next = termsOf(S.config)
        .filter(({ to }) => to > Date.now())
        .sort((a, b) => a.to - b.to)[0];
      return next ? `${next.name}: ${dayOf(next.to)}` : L("Sin fechas", "No dates");
    },
  ],
  tension: [
    "gauge",
    L("Tensión normal", "Normal voltage"),
    () => L(`De ${S.config.low} a ${S.config.high} V`, `From ${S.config.low} to ${S.config.high} V`),
  ],
  avisos: [
    "bell",
    L("Avisos y alarma", "Notices and alarm"),
    () => {
      const on = TOPICS.filter((name) => S.config[name] === "on").length;
      if (S.config.quiet === "on")
        return L(
          `Silencio de ${S.config.quiet_from} a ${S.config.quiet_to}`,
          `Silent from ${S.config.quiet_from} to ${S.config.quiet_to}`,
        );
      if (S.config.notices === "off" || !on) return L("Apagados", "Off");
      return on === TOPICS.length
        ? L("Todos activos", "All on")
        : L(`${on} de ${TOPICS.length} activos`, `${on} of ${TOPICS.length} on`);
    },
  ],
  consumo: [
    "meter",
    L("Consumo", "Consumption"),
    () =>
      S.config.tariff
        ? L(`$ ${S.config.tariff} el kWh`, `$ ${S.config.tariff} per kWh`)
        : L("Precio y precisión", "Price and precision"),
  ],
  windows: [
    "outlet",
    L("En Windows", "On Windows"),
    () =>
      startsAlone == null
        ? ""
        : startsAlone
          ? L("Se inicia con la PC", "Starts with the PC")
          : L("Inicio manual", "Does not start by itself"),
  ],
  celular: [
    "phone",
    L("Teléfono", "Phone"),
    () =>
      !S.config.phone
        ? L("Apagado", "Off")
        : door?.looking
          ? count(door.looking, L("página abierta", "page open"), L("páginas abiertas", "pages open"))
          : L("Activado", "On"),
  ],
  apariencia: [
    "looks",
    L("Apariencia", "Looks"),
    () =>
      ({ auto: L("Como Windows", "Like Windows"), light: L("Clara", "Light"), dark: L("Oscura", "Dark") })[
        kept("theme", "auto")
      ],
  ],
  archivos: [
    "data",
    L("Tus datos", "Your data"),
    () =>
      since
        ? L(
            `Desde el ${new Date(since).toLocaleDateString(LOCALE)}`,
            `Since ${new Date(since).toLocaleDateString(LOCALE)}`,
          )
        : L("En esta PC", "On this PC"),
  ],
  ayuda: ["help", L("Ayuda", "Help"), () => L("Significado de cada dato", "What each thing means")],
};
const FROM_FAR = ["apariencia", "ayuda"]; // what another device can see
const panes = Object.keys(PANES).filter((name) => !remote || FROM_FAR.includes(name));
$("side").append(
  ...panes.map((name) =>
    el(
      "a",
      { href: `#/ajustes/${name}`, data: { side: name } },
      icon(PANES[name][0]),
      el("b", {}, PANES[name][1]),
      el("small"),
    ),
  ),
);
function renderSide() {
  for (const a of $("side").children) setText(a.lastChild, PANES[a.dataset.side][2]());
}
function showSettings(part) {
  const name = panes.includes(part) ? part : panes[0];
  for (const pane of form.querySelectorAll("[data-pane]")) pane.hidden = pane.dataset.pane !== name;
  for (const a of $("side").children) {
    if (a.dataset.side === name) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  }
  setText($("saved"), "");
  if (!remote) {
    fillForm();
    askDoor();
    if (name === "archivos") askKept();
  }
  renderSide();
}
async function askAlone() {
  try {
    startsAlone = (await (await fetch("/autostart")).text()) === "on";
  } catch {
    /* the page already says that it does not answer */
  }
}
// Every half hour, always in the 24 hours of the rest of the page.
for (const name of HOURS)
  fields[name].append(
    ...Array.from({ length: 48 }, (_, i) => {
      const time = `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
      return el("option", { value: time }, time);
    }),
  );
let filledWith = "";
async function fillForm() {
  filledWith = JSON.stringify(S.config);
  // What is being written stays as it is.
  const write = (name, value) => {
    if (fields[name] !== document.activeElement) fields[name].value = value;
  };
  outletNames().forEach((name, i) => write(`outlet${i}`, name));
  for (const name of ["low", "high", "tariff", ...PAPERS, ...HOURS]) write(name, S.config[name]);
  write("battery_day", batteries().at(-1)?.text.slice(0, 10) ?? "");
  renderTerms();
  renderGauge();
  for (const name of ["notices", "quiet", ...TOPICS]) fields[name].checked = S.config[name] === "on";
  fields.figure.checked = S.config.plain_icon === "off";
  fields.mini.checked = S.config.mini === "on";
  followSwitches();
  renderAlarm();
  await askAlone();
  fields.autostart.checked = !!startsAlone;
  renderSide();
}
/** They can also be changed from the icon, or from another page. */
function followConfig() {
  if (filledWith !== JSON.stringify(S.config)) fillForm();
}
/** Without notices, which ones is of no use, and neither are the hours without the silence. */
function followSwitches() {
  for (const name of TOPICS) fields[name].disabled = !fields.notices.checked;
  for (const name of HOURS) fields[name].disabled = !fields.quiet.checked;
}
/** Whether it is one of the hours of silence: src/config.rs does the same. */
function isQuiet({ quiet, quiet_from: from, quiet_to: to }, now = clock(Date.now())) {
  return quiet === "on" && (from <= to ? now >= from && now < to : now >= from || now < to);
}
/** How the alarm is and what the hours will do with it. */
function alarmSaid(beeper, config, now) {
  const { quiet, quiet_from: from, quiet_to: to, hushed } = config;
  if (![2, 3].includes(beeper))
    return L(
      "El UPS todavía no informó el estado de su alarma.",
      "The UPS has not said how its alarm is yet.",
    );
  if (quiet !== "on") return "";
  if (from === to)
    return L(
      "El inicio y el fin son iguales: el horario no tiene efecto.",
      "It begins and ends at the same time: the hours do nothing.",
    );
  if (beeper === 3)
    return hushed === "on"
      ? L(
          `Silenciada por el horario. Se activa a las ${to}.`,
          `Silenced by the hours. It comes back at ${to}.`,
        )
      : L(
          "La alarma está silenciada de forma permanente. Actívala para que el horario tenga efecto.",
          "The alarm is silenced for good. Turn it on for the hours to do something.",
        );
  return isQuiet(config, now)
    ? L(
        "Horario de silencio en curso, con la alarma activada.",
        "It is one of the hours of silence, with the alarm on.",
      )
    : L(`Activada. Se silencia a las ${from}.`, `On. It is silenced at ${from}.`);
}
function renderAlarm(why) {
  const beeper = S.live?.extras?.beeper;
  $("alarm-now").disabled = orders.busy || ![2, 3].includes(beeper) || !S.live.connected;
  if (!orders.busy) $("alarm-now").checked = beeper === 2;
  setText($("alarm-said"), alarmSaid(beeper, S.config));
  if (why != null) tellSaved(why, "");
}
$("alarm-now").addEventListener("change", ({ target }) =>
  sendOrder(target.checked ? "alarm-on" : "alarm-off"),
);
/** Tells the PC. Gives why not, or nothing if it went well. */
async function send(path, body = "") {
  try {
    const answer = await fetch(path, { method: "POST", body });
    return answer.ok ? "" : await answer.text();
  } catch {
    return L(
      "VoltScope no responde, por lo que no se guardó.",
      "VoltScope does not answer, so it was not saved.",
    );
  }
}
const onOff = (on) => (on ? "on" : "off");
/** What each field changes: where it goes and what is sent. `all`: the ones that are asked together with it. */
function changeOf({ name, value, checked }, all = fields) {
  if (name.startsWith("outlet")) {
    const names = [0, 1, 2, 3].map((i) => all[`outlet${i}`].value.replace(/[|\r\n]/g, " ").trim());
    return ["/config", `outlets=${names.join("|")}`];
  }
  if (name === "autostart") return ["/autostart", onOff(checked)];
  if (name === "figure") return ["/config", `plain_icon=${onOff(!checked)}`];
  if (["low", "high", "tariff", ...PAPERS, ...HOURS].includes(name)) return ["/config", `${name}=${value}`];
  if (name === "battery_day") {
    // It is the day of the one that is there now: the ones before stay as they are.
    const all = batteries(),
      last = all.pop(),
      text = `${value} ${last?.name ?? ""}`.trim();
    return ["/config", `batteries=${[...all.map((b) => b.text), text].join("|")}`];
  }
  return ["/config", `${name}=${onOff(checked)}`];
}
form.addEventListener("submit", (e) => e.preventDefault());
/** Says at the foot of the settings whether it went well. The new ones come at once with the news. */
function tellSaved(why, well = L("Guardado", "Saved")) {
  $("saved").dataset.tone = why ? "outage" : "normal";
  setText($("saved"), why || well);
}
form.addEventListener("change", async (e) => {
  if (!e.target.name || e.target.name === "relief") return;
  followSwitches();
  const why = await send(...changeOf(e.target));
  if (e.target.name === "autostart" && !why) startsAlone = e.target.checked;
  if (why && e.target.type === "date") e.target.focus();
  tellSaved(why);
});
$("gauge-set").addEventListener("click", async () => {
  const watts = Number($("gauge-watts").value);
  tellSaved(
    watts > 0
      ? await tellMeter(watts)
      : L("Escribe cuántos watts indica el medidor.", "Write how many watts the meter says."),
  );
});
$("gauge-off").addEventListener("click", async () => tellSaved(await send("/config", "gauge=")));
$("gauge-ask").addEventListener("click", async () => {
  const there = await ask("/wattscope");
  if (!there?.outlet) {
    tellSaved(L("WattScope no está abierto en esta PC.", "WattScope is not open on this PC."));
    return;
  }
  const watts = Math.round((there.outlet[0] + there.outlet[1]) / 2);
  $("gauge-watts").value = watts;
  tellSaved(
    "",
    L(
      `WattScope estima ${watts} W para la PC. Hay que sumar los monitores y los demás equipos conectados al UPS.`,
      `WattScope estimates ${watts} W for the PC. Add the monitors and whatever else hangs from the UPS.`,
    ),
  );
});
/* Which UPS it is: the page is written again with what the other one can give. */
$("models").append(
  ...Object.entries(MODELS).map(([power, { name, ah, kilos }]) => {
    const [va, watts] = power.split(",");
    return el(
      "button",
      { type: "button", data: { power }, "aria-pressed": power === `${MOST_VA},${MOST_W}` },
      el("b", {}, name),
      el("span", {}, `${va} VA, ${watts} W`),
      el(
        "span",
        {},
        L(
          `Batería de ${fmtHours(ah)}, ${nf1.format(kilos)} kg`,
          `Battery of ${fmtHours(ah)}, ${nf1.format(kilos)} kg`,
        ),
      ),
    );
  }),
);
$("own-va").value = MOST_VA;
$("own-watts").value = MOST_W;
async function choosePower(power) {
  if (power === `${MOST_VA},${MOST_W}`) return;
  const why = await send("/config", `power=${power}`);
  if (why) tellSaved(why);
  else location.reload();
}
onPick($("models"), "power", choosePower);
$("own-set").addEventListener("click", () => choosePower(`${$("own-va").value},${$("own-watts").value}`));
$("try-notice").addEventListener("click", () => send("/notice"));
$("folder").addEventListener("click", () => send("/folder"));

async function askKept() {
  const volts = await askVolts(0);
  if (!volts) return;
  since = volts.length ? volts[0][0] * 1000 : null;
  const measured = volts.reduce((sum, one) => sum + one[1], 0);
  $("kept").replaceChildren(
    tally(
      L("Desde", "Since"),
      since ? new Date(since).toLocaleDateString(LOCALE) : L("Hoy", "Today"),
      since ? L(`Desde las ${clock(since)}`, `At ${clock(since)}`) : "",
    ),
    tally(
      L("Medido", "Measured"),
      measured ? duration(measured * 1000) : L("Sin mediciones", "Nothing yet"),
      L("Con VoltScope abierto", "With VoltScope open"),
    ),
    tally(
      L("Eventos", "Events"),
      nf0.format(S.events.length),
      L("Cortes, tensión alta o baja y otros", "Outages, low, high and the rest"),
    ),
  );
  renderSide();
}

/* ---------- a copy, for another PC ---------- */
/** What a copy brings, in one sentence, or nothing if it is not one. src/backup.rs says how it is written. */
function copySaid(text) {
  if (!text.startsWith("voltscope-copy 1")) return null;
  const linesOf = (name) => {
      const [, after = ""] = text.split(new RegExp(`\\n@ ${name}\\r?\\n`));
      return after.split("\n@ ")[0].split("\n").filter(Boolean);
    },
    days = linesOf("history.csv").map((line) => Number(line.split(",")[0]) * 1000),
    events = new Set(linesOf("events.csv").map((line) => line.split(",", 2).join())).size;
  if (!days.length) return L("No tiene mediciones, solo ajustes.", "It has no measurements, only settings.");
  const [from, to] = [Math.min(...days), Math.max(...days)].map((ms) => dayOf(ms));
  return L(
    `Contiene lo medido del ${from} al ${to}, con ${count(events, "evento", "eventos")}. Se suma a lo de esta PC sin duplicados, y los ajustes pasan a ser los de la copia.`,
    `It has what was measured from ${from} to ${to}, with ${count(events, "event", "events")}. It adds to what is on this PC without repeating anything, and the settings become the ones of the copy.`,
  );
}
let copyRead = "";
/** Asks before taking it, or puts the question away. */
function askCopy(text, said = "") {
  copyRead = text;
  $("copy-ask").hidden = !text;
  setText($("copy-told"), said);
}
$("copy-save").addEventListener("click", (e) => {
  e.target.download = `voltscope ${new Date().toLocaleDateString("sv")}.txt`; // that is how Sweden writes 2026-12-24
});
$("copy-pick").addEventListener("click", () => $("copy-file").click());
$("copy-file").addEventListener("change", async ({ target }) => {
  const text = (await target.files[0]?.text()) ?? "";
  target.value = ""; // the same one can be chosen again
  if (!text) return;
  const said = copySaid(text);
  askCopy(said ? text : "", said ?? "");
  tellSaved(
    said ? "" : L("Ese archivo no es una copia de VoltScope.", "That file is not a copy of VoltScope."),
    "",
  );
});
$("copy-leave").addEventListener("click", () => askCopy(""));
$("copy-take").addEventListener("click", async (e) => {
  e.target.disabled = true;
  const why = await send("/copy", copyRead);
  e.target.disabled = false;
  if (why) tellSaved(why);
  else location.reload(); // the settings can be others, the language too
});

/* ---------- looks, which each browser keeps ---------- */
const LOOKS = { theme: "auto", size: "1", flow: String(flowRate) };
function markLooks() {
  for (const [name, usual] of Object.entries(LOOKS)) mark($(name), name, kept(name, usual));
}
function chooseLook(name, value) {
  keep(name, value);
  if (name === "flow") flowRate = Number(value);
  applyLooks();
  markLooks();
  renderSide();
  ground.wake();
  wake();
  render();
}
for (const name of Object.keys(LOOKS)) onPick($(name), name, (value) => chooseLook(name, value));
fields.relief.value = kept("relief", 1);
fields.relief.addEventListener("input", (e) => {
  keep("relief", e.target.value);
  ground.paint(0);
  ground.wake();
});
markLooks();

/* ---------- help ---------- */
const explained = () =>
  Object.keys(TRUST).map((trust) => el("li", {}, trustMark(trust), el("span", {}, TRUST[trust][1])));
$("trust-key").append(...explained());
$("help").append(
  el("h3", {}, L("Confiabilidad de cada dato", "How much to believe each figure")),
  el("ul", { className: "key" }, explained()),
  el("h3", {}, L("Los colores", "The colours")),
  el(
    "ul",
    { className: "key" },
    [
      ["low", L("Tensión baja", "Low voltage")],
      ["normal", "Normal"],
      ["high", L("Tensión alta", "High voltage")],
      ["outage", L("Sin energía, o una alerta", "No power, or something to look at")],
      ["battery", L("La batería", "The battery")],
    ].map(([tone, text]) => el("li", { data: { tone } }, el("i", { className: "swatch" }), text)),
  ),
  el("h3", {}, L("Solución de problemas", "If something does not work")),
  el(
    "ul",
    { className: "plain-list" },
    [
      L(
        "Si aparece «UPS desconectado», revisa el cable USB en ambos extremos y prueba otro puerto trasero de la PC.",
        "If it says «UPS disconnected», check the USB cable at both ends and try another port at the back of the PC.",
      ),
      L(
        "Si la conexión se interrumpe con frecuencia, la causa más común es el cable. En Datos, «Conexión USB» cuenta las desconexiones.",
        "If it drops often, it is almost always the cable. In Data, «USB connection» counts how many times it dropped.",
      ),
      L(
        "Si el UPS está encendido pero sus tomas no tienen tensión, comprueba el fusible: se presiona para restablecerlo.",
        "If the UPS is on but its outlets have no voltage, check whether its fuse tripped: it is pressed to bring it back.",
      ),
      L(
        "Para que la PC se encienda sola al volver la energía, activa «Restore on AC Power Loss» en la configuración del BIOS. El nombre cambia según el fabricante.",
        "For the PC to turn on by itself when the power comes back, enable «Restore on AC Power Loss» in the BIOS setup. Its name depends on the maker.",
      ),
    ].map((text) => el("li", {}, text)),
  ),
  el(
    "p",
    { className: "actions" },
    remote
      ? null
      : el("a", { className: "plain", href: "#/bienvenida" }, L("Ver la bienvenida", "See the welcome")),
    el(
      "a",
      {
        className: "plain",
        href: "https://github.com/wolkowyski/voltscope",
        target: "_blank",
        rel: "noopener noreferrer",
      },
      L("Ver el código", "See the code"),
    ),
  ),
);
