/* ---------- settings ---------- */
const form = $("settings"),
  fields = form.elements;
const outletNames = () => S.config.outlets.split("|");
const TOPICS = ["notice_outage", "notice_range", "notice_correction", "notice_silent"];
let startsAlone = null, // with Windows: only the PC knows
  since = null; // the first moment that is kept
/** Each group: its drawing, its name and how it is now, in a few words. */
const PANES = {
  tomas: ["plug", "Tomas", () => outletNames().filter(Boolean).join(", ") || "Sin cargar"],
  tension: ["gauge", "Tensión normal", () => `De ${S.config.low} a ${S.config.high} V`],
  avisos: [
    "bell",
    "Avisos",
    () => {
      const on = TOPICS.filter((name) => S.config[name] === "on").length;
      if (S.config.notices === "off" || !on) return "Apagados";
      return on === TOPICS.length ? "Todos activos" : `${on} de ${TOPICS.length} activos`;
    },
  ],
  windows: [
    "outlet",
    "En Windows",
    () => (startsAlone == null ? "" : startsAlone ? "Arranca con la PC" : "No arranca solo"),
  ],
  celular: [
    "phone",
    "Celular",
    () =>
      !S.config.phone
        ? "Apagado"
        : door?.looking
          ? count(door.looking, "página abierta", "páginas abiertas")
          : "Activado",
  ],
  apariencia: [
    "looks",
    "Apariencia",
    () => ({ auto: "Como Windows", light: "Clara", dark: "Oscura" })[kept("theme", "auto")],
  ],
  archivos: [
    "data",
    "Tus datos",
    () => (since ? `Desde el ${new Date(since).toLocaleDateString("es-AR")}` : "En esta PC"),
  ],
  ayuda: ["help", "Ayuda", () => "Qué quiere decir cada cosa"],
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
async function fillForm() {
  outletNames().forEach((name, i) => {
    fields[`outlet${i}`].value = name;
  });
  for (const name of ["low", "high"]) fields[name].value = S.config[name];
  for (const name of ["notices", ...TOPICS]) fields[name].checked = S.config[name] === "on";
  fields.figure.checked = S.config.plain_icon === "off";
  followNotices();
  try {
    fields.autostart.checked = startsAlone = (await (await fetch("/autostart")).text()) === "on";
    renderSide();
  } catch {
    /* the page already says that it does not answer */
  }
}
/** Without notices, which ones is of no use. */
function followNotices() {
  for (const name of TOPICS) fields[name].disabled = !fields.notices.checked;
}
/** Tells the PC. Gives why not, or nothing if it went well. */
async function send(path, body = "") {
  try {
    const answer = await fetch(path, { method: "POST", body });
    return answer.ok ? "" : await answer.text();
  } catch {
    return "VoltScope no contesta, así que no se guardó.";
  }
}
const onOff = (on) => (on ? "on" : "off");
/** What each field changes: where it goes and what is sent. */
function changeOf({ name, value, checked }) {
  if (name.startsWith("outlet")) {
    const names = [0, 1, 2, 3].map((i) => fields[`outlet${i}`].value.replace(/[|\r\n]/g, " ").trim());
    return ["/config", `outlets=${names.join("|")}`];
  }
  if (name === "autostart") return ["/autostart", onOff(checked)];
  if (name === "figure") return ["/config", `plain_icon=${onOff(!checked)}`];
  if (name === "low" || name === "high") return ["/config", `${name}=${value}`];
  return ["/config", `${name}=${onOff(checked)}`];
}
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("change", async (e) => {
  if (!e.target.name || e.target.name === "relief") return;
  followNotices();
  const why = await send(...changeOf(e.target));
  if (e.target.name === "autostart" && !why) startsAlone = e.target.checked;
  $("saved").dataset.tone = why ? "outage" : "normal";
  setText($("saved"), why || "Guardado");
  setTimeout(renderSide, 300); // the new settings come with the next news
});
$("try-notice").addEventListener("click", () => send("/notice"));
$("folder").addEventListener("click", () => send("/folder"));

async function askKept() {
  let volts;
  try {
    volts = await (await fetch("/volts?since=0")).json();
  } catch {
    return;
  }
  since = volts.length ? volts[0][0] * 1000 : null;
  const measured = volts.reduce((sum, one) => sum + one[1], 0);
  $("kept").replaceChildren(
    tally(
      "Desde",
      since ? new Date(since).toLocaleDateString("es-AR") : "Hoy",
      since ? `A las ${clock(since)}` : "",
    ),
    tally("Medido", measured ? duration(measured * 1000) : "Nada todavía", "Con VoltScope abierto"),
    tally("Eventos", nf0.format(S.events.length), "Cortes, bajas, subas y demás"),
  );
  renderSide();
}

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
for (const name of Object.keys(LOOKS))
  $(name).addEventListener("click", (e) => {
    const value = e.target.dataset?.[name];
    if (value) chooseLook(name, value);
  });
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
  el("h3", {}, "Cuánto creerle a cada dato"),
  el("ul", { className: "key" }, explained()),
  el("h3", {}, "Los colores"),
  el(
    "ul",
    { className: "key" },
    [
      ["low", "Tensión baja"],
      ["normal", "Normal"],
      ["high", "Tensión alta"],
      ["outage", "Sin luz, o algo que hay que mirar"],
      ["battery", "La batería"],
    ].map(([tone, text]) => el("li", { data: { tone } }, el("i", { className: "swatch" }), text)),
  ),
  el("h3", {}, "Si algo no anda"),
  el(
    "ul",
    { className: "plain-list" },
    [
      "Si dice «UPS desconectado», revisá el cable USB en los dos extremos y probá otro puerto de atrás de la PC.",
      "Si se corta seguido, casi siempre es el cable. En Datos, «Conexión USB» cuenta cuántas veces se cayó.",
      "Si el UPS está prendido pero sus tomas no tienen tensión, fijate si no saltó su fusible: se aprieta para que vuelva.",
    ].map((text) => el("li", {}, text)),
  ),
  el(
    "p",
    { className: "actions" },
    remote ? null : el("a", { className: "plain", href: "#/bienvenida" }, "Ver la bienvenida"),
    el(
      "a",
      {
        className: "plain",
        href: "https://github.com/wolkowyski/voltscope",
        target: "_blank",
        rel: "noopener noreferrer",
      },
      "Ver el código",
    ),
  ),
);
