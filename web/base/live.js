/* ---------- pages, and the line to the collector ---------- */
const PAGES = ["bienvenida", "ahora", "consumo", "historial", "datos", "ajustes"];
if (remote) $("brand").href = "#/ahora"; // the welcome is about setting up the PC
let page = "";
/** What some pages need: how it is brought, when they open and with each five minutes that end, and how it is shown. */
const NEEDS = {
  historial: { bring: bringHistory, has: () => past, show: renderHistory },
  consumo: { bring: bringPower, has: () => spent, show: showPower },
  datos: { bring: bringCurve, has: () => curveCells.length, show: renderCurve },
};
/** Brings again what the page that is seen needs. */
function refresh() {
  const seen = page,
    { bring, show } = NEEDS[seen] ?? {};
  bring?.().then(() => page === seen && show());
}
const HURRIED = 600; // the most that a page is waited for, in milliseconds
async function route() {
  // With a bar, so that the browser does not look for a part of the page with that name and go to it.
  const [, asked, part, which] = location.hash.split("/"),
    first = !S.config?.welcomed || S.config.welcomed === "on" || remote ? "ahora" : "bienvenida",
    next = PAGES.includes(asked) && !(remote && asked === "bienvenida") ? asked : first;
  if (!S.config) return;
  // It is not seen until it has something to show: empty, it would be small for an instant, and then jump.
  const { bring, has } = NEEDS[next] ?? {},
    { hash } = location;
  if (bring && !has()) {
    await Promise.race([bring(), new Promise((go) => setTimeout(go, HURRIED))]);
    if (location.hash !== hash) return;
  }
  if (!page || next === page) go(next, part, which);
  else melt(PAGES.indexOf(next) > PAGES.indexOf(page) ? "next" : "back", () => go(next, part, which));
}
/** While they melt, the figures at the top are the ones of the page that is seen. */
function go(next, part, which = "") {
  if (["repetir", "laboratorio"].includes(part) && !canPretend()) {
    part = undefined;
    history.replaceState(null, "", "#/ahora");
  }
  if (page === "bienvenida" && next !== page) leaveHello();
  const changed = page !== next;
  page = document.body.dataset.page = next;
  if (changed) document.body.dataset.hero = page === "ahora" ? "yes" : "no";
  for (const id of PAGES) $(id).hidden = id !== page;
  const here = part === "laboratorio" && !narrow.matches ? location.hash : `#/${page}`;
  for (const a of $("menu").children) {
    if (a.hash === here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (changed) scrollTo({ top: 0, behavior: "instant" });
  if (NEEDS[page]?.has()) NEEDS[page].show();
  refresh();
  if (page === "ajustes") showSettings(part);
  if (page === "ahora") {
    enterScene();
    showPart(part);
    showReplay(part === "repetir" ? which : null);
    showLab(part === "laboratorio");
  } else {
    showPart(null);
    showReplay(null);
    showLab(false);
  }
  changeStills();
  ground.wake();
  render();
}
addEventListener("hashchange", () => {
  document.querySelector("dialog[open]")?.close(); // it was about the page that is left
  route();
});
new IntersectionObserver(([entry]) => {
  if (page === "ahora") document.body.dataset.hero = entry.isIntersecting ? "yes" : "no";
}).observe($("volts"));
// The icon on the home screen opens with the key in the address: it is of no use any more.
if (remote && location.hash && !location.hash.startsWith("#/")) history.replaceState(null, "", "/");

function render() {
  renderNow();
  if (page === "ahora") {
    renderPart();
    if (!partShown) drawChart();
    if (!awake) drawStill();
  }
  if (page === "datos") {
    renderFacts();
    renderCurve();
  }
  if (page === "consumo") {
    renderMeters();
    renderPlan();
  }
  if (page === "ajustes") {
    renderSide();
    if (!remote) {
      renderGauge();
      renderTerms();
      renderAlarm();
      followConfig();
    }
  }
  if (page === "bienvenida") renderHello();
  if (sheet.open && sheetFact) renderSheet();
}

/** The settings come with everything else, because they can change from the icon or from another page. Their numbers are text. */
function adopt(now) {
  const { config } = now;
  // Another page chose another UPS: what this one says is written with the figures of the one before.
  if (config.power && config.power !== `${MOST_VA},${MOST_W}`) location.reload();
  S.live = now;
  S.now = pretending?.now(now) ?? now;
  if (pretending && !canPretend()) location.hash = "#/ahora";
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
    const { detail, recent, volts, events } = state;
    Object.assign(S, { detail, recent, volts, events, alive: true });
    noted = state.now.noted;
  } catch {
    lost();
    return;
  }
  if (!entered) {
    entered = true;
    startScene();
    route();
    for (const { bring } of Object.values(NEEDS)) bring();
    if (!remote) askAlone().then(render);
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
    const { input, output, load, hertz } = now.reading;
    S.recent.push([now.at, input, output, load, now.volts, hertz]);
    S.detail ??= now.at;
    while (S.recent[0]?.[0] < now.at - 36e5) S.recent.shift();
    if (!now.open.some((e) => e.kind === "outage"))
      keepStretch(now.at, now.at - before, [input, output, load, hertz, now.volts]);
  }
  if (now.noted !== noted) {
    noted = now.noted;
    fetch("/events")
      .then((r) => r.json())
      .then((events) => {
        S.events = events;
        render();
        if (page === "historial" && past) renderHistory();
      })
      .catch(() => {});
  }
  if (was?.input !== now.reading?.input) wake();
  render();
}
/** The five minutes that are going on: the page works them out like the collector does. */
function keepStretch(ms, passed, figures) {
  const start = Math.floor(ms / 3e5) * 300,
    last = S.volts.at(-1),
    seconds = passed > 0 && passed <= 5000 ? passed / 1000 : 0;
  if (last?.[0] !== start) {
    S.volts.push([start, seconds, ...figures.flatMap((v) => [v, v, v])]);
    while (S.volts[0][0] < start - 86400) S.volts.shift();
    refresh();
    return;
  }
  last[1] += seconds;
  const share = last[1] ? seconds / last[1] : 0;
  figures.forEach((v, i) => {
    const at = 2 + i * 3;
    if (v == null) return;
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
  else setText($("link-text"), L("VoltScope no responde", "VoltScope does not answer"));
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
  melt("looks", () =>
    chooseLook("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark"),
  ),
);
/* And the one of the language. */
async function chooseLang(next) {
  if (next === lang) return;
  if (remote) keep("lang", next);
  else if (await send("/config", `lang=${next}`)) return; // the page already says that it does not answer
  location.reload();
}
$("lang").addEventListener("click", () => chooseLang(lang === "es" ? "en" : "es"));
onPick($("langs"), "lang", chooseLang);
mark($("langs"), "lang", lang);
$("close").append(icon("close"));
connect();
