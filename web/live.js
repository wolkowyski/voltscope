/* ---------- pages, and the line to the collector ---------- */
const PAGES = ["ahora", "historial", "datos", "ajustes"];
function route() {
  // With a bar, so that the browser does not look for a part of the page with that name and go to it.
  const asked = location.hash.slice(2),
    page = PAGES.includes(asked) ? asked : PAGES[0],
    changed = $(page).hidden;
  for (const id of PAGES) $(id).hidden = id !== page;
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === `#/${page}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (!S.config) return;
  if (changed) {
    scrollTo(0, 0);
    ground.paint(0);
  }
  if (page === "historial") loadHistory();
  if (page === "ajustes") loadSettings();
  render();
}
addEventListener("hashchange", route);
// The icon on the home screen opens with the key in the address: it is of no use any more.
if (remote && location.hash && !location.hash.startsWith("#/")) history.replaceState(null, "", "/");

function render() {
  renderNow();
  if (!$("datos").hidden) renderFacts();
  if (!$("ahora").hidden) {
    drawChart();
    if (!awake) drawStill();
  }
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
    enterScene();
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
    wasInput = S.now?.reading?.input;
  adopt(now);
  if (now.reading && now.at !== before) {
    S.recent.push([now.at, now.reading.input]);
    while (S.recent[0]?.[0] < now.at - 36e5) S.recent.shift();
    if (!isOpen("outage")) keepStretch(now.at, now.reading.input);
  }
  if (now.noted !== noted) {
    noted = now.noted;
    fetch("/events")
      .then((r) => r.json())
      .then((events) => {
        S.events = events;
        render();
        if (!$("historial").hidden) loadHistory();
      })
      .catch(() => {});
  }
  if (wasInput !== now.reading?.input) wake();
  render();
}
/** The five minutes that are going on: the page works them out like the collector does. */
function keepStretch(ms, v) {
  const start = Math.floor(ms / 3e5) * 300,
    last = S.volts.at(-1);
  if (last?.[0] !== start) {
    S.volts.push([start, v, v, v]);
    while (S.volts[0][0] < start - 86400) S.volts.shift();
    keepStretch.n = 1;
    if (!$("historial").hidden) loadHistory();
    return;
  }
  keepStretch.n = (keepStretch.n ?? 30) + 1;
  last[1] = Math.min(last[1], v);
  last[2] += (v - last[2]) / keepStretch.n;
  last[3] = Math.max(last[3], v);
}
let retry = 0;
function lost() {
  S.alive = false;
  if (S.config) render();
  else {
    setText($("verdict"), "VoltScope no contesta");
    setText($("link-text"), "VoltScope no contesta");
  }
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
      if (!$("historial").hidden) renderEvents();
    }
    if (!$("ahora").hidden) drawChart();
  }
}, 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.config) render();
});
connect();
