/* ---------- pages, and the line to the collector ---------- */
const PAGES = ["bienvenida", "ahora", "historial", "datos", "ajustes"];
if (remote) $("brand").href = "#/ahora"; // the welcome is about setting up the PC
let page = "";
function route() {
  // With a bar, so that the browser does not look for a part of the page with that name and go to it.
  const [, asked, part] = location.hash.split("/"),
    first = !S.config?.welcomed || S.config.welcomed === "on" || remote ? "ahora" : "bienvenida",
    next = PAGES.includes(asked) && !(remote && asked === "bienvenida") ? asked : first;
  if (!S.config) return;
  if (page === "bienvenida" && next !== page) leaveHello();
  const changed = page !== next;
  page = document.body.dataset.page = next;
  for (const id of PAGES) $(id).hidden = id !== page;
  for (const a of $("menu").children) {
    if (a.hash === `#/${page}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (changed) scrollTo({ top: 0, behavior: "instant" });
  if (page === "historial") loadHistory();
  if (page === "ajustes") showSettings(part);
  if (page === "ahora") enterScene();
  ground.wake();
  render();
}
addEventListener("hashchange", route);
// The icon on the home screen opens with the key in the address: it is of no use any more.
if (remote && location.hash && !location.hash.startsWith("#/")) history.replaceState(null, "", "/");

function render() {
  renderNow();
  if (page === "ahora") {
    drawChart();
    if (!awake) drawStill();
  }
  if (page === "datos") renderFacts();
  if (page === "bienvenida") renderHello();
  if (sheet.open && sheetFact) renderSheet();
}

/** The settings come with everything else, because they can change from the icon or from another page. Their numbers are text. */
function adopt(now) {
  const { config } = now;
  S.now = now;
  S.config = { ...config, low: Number(config.low), high: Number(config.high) };
}
const PATIENCE = 25000; // the collector says something every 10 s
let line = null,
  heardAt = 0,
  noted = -1,
  entered = false,
  version = null;
async function connect() {
  line?.close();
  try {
    const answer = await fetch("/state");
    // The key is not the one of now: the page that asks for it is in the same place.
    if (answer.status === 401) {
      location.reload();
      return;
    }
    const state = await answer.json();
    // Another version answers: this page may not understand it.
    if (version && version !== state.version) {
      location.reload();
      return;
    }
    version = state.version;
    adopt(state.now);
    Object.assign(S, { recent: state.recent, volts: state.volts, events: state.events, alive: true });
    noted = state.now.noted;
  } catch {
    lost();
    return;
  }
  if (!entered) {
    entered = true;
    startScene();
    route();
  } else render();
  heardAt = Date.now();
  line = new EventSource("/live");
  line.onmessage = ({ data }) => {
    heardAt = Date.now();
    S.alive = true;
    hear(JSON.parse(data));
  };
  line.onerror = () => {
    line.close();
    lost();
  };
}
function hear(now) {
  const before = S.now?.at,
    was = S.now?.reading;
  adopt(now);
  if (now.reading && now.at !== before) {
    const { input, output } = now.reading;
    S.recent.push([now.at, input, output]);
    while (S.recent[0]?.[0] < now.at - 36e5) S.recent.shift();
    if (!isOpen("outage")) keepStretch(now.at, now.at - before, input, output);
  }
  if (now.noted !== noted) {
    noted = now.noted;
    fetch("/events")
      .then((r) => r.json())
      .then((events) => {
        S.events = events;
        render();
        if (page === "historial") loadHistory();
      })
      .catch(() => {});
  }
  if (was?.input !== now.reading?.input) wake();
  render();
}
/** The five minutes that are going on: the page works them out like the collector does. */
function keepStretch(ms, passed, input, output) {
  const start = Math.floor(ms / 3e5) * 300,
    last = S.volts.at(-1),
    seconds = passed > 0 && passed <= 5000 ? passed / 1000 : 0;
  if (last?.[0] !== start) {
    S.volts.push([start, seconds, input, input, input, output, output, output]);
    while (S.volts[0][0] < start - 86400) S.volts.shift();
    if (page === "historial") loadHistory();
    return;
  }
  last[1] += seconds;
  const share = last[1] ? seconds / last[1] : 0;
  [input, output].forEach((v, i) => {
    const at = 2 + i * 3;
    if (last[at] == null) last.splice(at, 3, v, v, v);
    last[at] = Math.min(last[at], v);
    last[at + 1] += (v - last[at + 1]) * share;
    last[at + 2] = Math.max(last[at + 2], v);
  });
}
let retry = 0;
function lost() {
  S.alive = false;
  if (S.config) render();
  else setText($("link-text"), "VoltScope no contesta");
  clearTimeout(retry);
  retry = setTimeout(connect, 3000);
}
setInterval(() => {
  if (S.alive && Date.now() - heardAt > PATIENCE) {
    line?.close();
    lost();
  } else if (S.alive && S.config && !document.hidden) {
    // How long it has been going on.
    if (S.now?.open.length) {
      renderNow();
      if (page === "historial") renderEvents();
    }
    if (page === "ahora") drawChart();
  }
}, 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.config) render();
});

/* The button of the top that goes from dark to light and back. */
$("shade").append(icon("sun"), icon("moon"));
$("shade").addEventListener("click", () =>
  chooseLook("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark"),
);
$("close").append(icon("close"));
connect();
