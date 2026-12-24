/* ---------- the black box: a moment, reading by reading ---------- */
// The program writes down each reading. Of the last days it keeps all of them, and for ever the ones around what
// matters: src/recorder.rs has the same two rules.
const WHOLE_DAYS = 7,
  FOR_EVER = ["outage", "off", "glitch", "died"];
const SIDE = 12e4, // how much shows to each side, in milliseconds
  FASTER = 10; // than it was, when it plays
/** Whether what was read around a moment is still there. `kind`: of the event that it was, if it was one. */
const isKept = (ms, kind) =>
  S.detail != null &&
  ms >= S.detail - SIDE &&
  (ms > Date.now() - WHOLE_DAYS * 864e5 || FOR_EVER.includes(kind));

/** What is seen. `zero`: the moment that everything is told from. `at`: the one that is pointed at. */
const closeup = { event: null, zero: 0, from: 0, points: [], at: 0, playing: false, paper: null };
const closeupBox = $("closeup"),
  scrub = $("closeup-scrub");

/** "−1:15": how far from the moment. */
function offsetOf(ms) {
  const s = Math.round(Math.abs(ms) / 1000),
    two = (n) => String(n).padStart(2, "0"),
    hours = Math.floor(s / 3600);
  return `${ms <= -500 ? "−" : s ? "+" : ""}${hours ? `${hours}:${two(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${two(s % 60)}`;
}
/** What the UPS does with what comes in, as in its curve. Without voltage at the outlets, nothing. */
const helpOf = ([, input, output]) => (output >= 50 ? doesOf([input, output]) : "same");
const LEAP = 10, // volts from a reading to the next one
  LEAP_W = 100;
/** What changed from each reading to the next one, in words: `[ms, text]`. */
function changesOf(points) {
  const found = [];
  points.slice(1).forEach((now, i) => {
    const [before, was, gave, used] = points[i],
      [t, input, output, load] = now,
      say = (text) => found.push([t, text]),
      then = points[i + 2] ?? now, // the output takes a reading to catch up: alone, it is not the UPS doing something
      [helped, helps] = [points[i], now].map(helpOf),
      by = fmtV(Math.abs(then[2] - then[1])),
      [spent, spends] = [wattsOf(used, gave), wattsOf(load, output)];
    if (t - before > GAP)
      found.push([
        before,
        L(
          `El UPS no responde durante ${duration(t - before)}`,
          `The UPS does not answer for ${duration(t - before)}`,
        ),
      ]);
    if (was >= 50 && input < 50) say(L("Se corta la energía", "The power goes out"));
    else if (was < 50 && input >= 50)
      say(L(`Vuelve la energía, con ${fmtV(input)}`, `The power is back, with ${fmtV(input)}`));
    else if (Math.abs(input - was) >= LEAP)
      say(
        L(
          `La entrada ${input < was ? "cae" : "sube"} de ${nf0.format(was)} a ${fmtV(input)}`,
          `The input ${input < was ? "drops" : "jumps"} from ${nf0.format(was)} to ${fmtV(input)}`,
        ),
      );
    if (gave >= 50 && output < 50)
      say(L("Las tomas quedan sin tensión", "The outlets are left without voltage"));
    else if (gave < 50 && output >= 50)
      say(L("Las tomas vuelven a tener tensión", "The outlets have voltage again"));
    else if (helped !== helps && was >= 50 && input >= 50 && helpOf(then) === helps)
      say(
        helps !== "same"
          ? L(
              `El UPS empieza a ${helps === "up" ? "elevarla: suma" : "reducirla: resta"} ${by}`,
              `The UPS begins to ${helps === "up" ? "raise it: it adds" : "lower it: it takes away"} ${by}`,
            )
          : L("El UPS la deja pasar sin cambios", "The UPS lets it through as it comes"),
      );
    if (spent && spends && Math.abs(spends[1] - spent[1]) >= LEAP_W)
      say(
        L(
          `El consumo ${spends[1] > spent[1] ? "sube" : "baja"} de ${fmtW(spent[1])} a ${fmtW(spends[1])}`,
          `The consumption goes ${spends[1] > spent[1] ? "up" : "down"} from ${fmtW(spent[1])} to ${fmtW(spends[1])}`,
        ),
      );
  });
  return found;
}
const BEGINS = {
  low: L("Queda por debajo de lo normal", "It stays below the normal"),
  high: L("Queda por encima de lo normal", "It stays above the normal"),
  load: L("El consumo se acerca al límite del UPS", "The consumption gets close to the limit of the UPS"),
  glitch: TITLES.glitch,
  died: TITLES.died,
};
/** All that happened between two moments, in order. */
function storyOf(points, from, to) {
  // A low voltage also ends if the power goes out, or if the UPS stops answering.
  const isBack = ({ kind, end }) => {
    const next = end && (kind === "low" || kind === "high") && points.find(([t]) => t >= end);
    return next && next[0] - end < GAP && next[1] >= 50 && zoneOf(next[1]) === "normal";
  };
  /** The last thing that was read of what was going on at a moment. */
  const lastOf = (ms) =>
    runsOf(points, GAP)
      .find((run) => run.at(-1)[0] >= ms)
      ?.at(-1)[0] ?? ms;
  const told = allEvents().flatMap((e) => [
    ...(BEGINS[e.kind] ? [[e.start, BEGINS[e.kind]]] : []),
    ...(isBack(e) ? [[e.end, L("Vuelve a lo normal", "It is back to normal")]] : []),
    ...(tookPc(e) ? [[lastOf(e.start), L("La PC se apaga", "The PC turns off")]] : []),
  ]);
  return [...changesOf(points), ...told].filter(([t]) => t >= from && t <= to).sort((a, b) => a[0] - b[0]);
}

/** The voltage that came in and the one that went out, each reading until the next one, and under them the watts. */
function plotCloseup(canvas) {
  const { low, high } = S.config,
    { from, points, zero, at } = closeup,
    to = from + 2 * SIDE,
    volts = points.flatMap((p) => [p[1], p[2]]).filter((v) => v >= 50),
    bottom = Math.floor((Math.min(low - 6, ...volts) - 3) / 10) * 10,
    top = Math.ceil((Math.max(high + 6, ...volts) + 3) / 10) * 10,
    paper = paperOf(canvas, { from, to, bottom, top, under: 92 });
  closeup.paper = paper;
  if (!paper) return;
  const { pen, H, k, pad, end, right, x, y } = paper,
    runs = runsOf(points, GAP);
  /** Each reading lasts until the next one, and the last one a second. */
  const untilNext = (run, i) => x(run[i + 1]?.[0] ?? Math.min(run[i][0] + 1000, to));
  /** A value as a stair. Where there is none, the pen goes up. */
  const stair = (value, place, least = 0) => {
    pen.beginPath();
    for (const run of runs) {
      let up = true;
      run.forEach((p, i) => {
        const v = value(p);
        if (v == null || v < least) {
          up = true;
          return;
        }
        pen[up ? "moveTo" : "lineTo"](x(p[0]), place(v));
        pen.lineTo(untilNext(run, i), place(v));
        up = false;
      });
    }
    pen.stroke();
  };
  pen.globalAlpha = 0.09;
  pen.fillStyle = colourOf("normal");
  pen.fillRect(pad.l, y(high), right - pad.l, y(low) - y(high));
  const every = top - bottom > 90 ? 20 : 10;
  for (let v = Math.ceil(bottom / every) * every; v <= top; v += every)
    drawLevel(paper, v, v === NOMINAL ? 1 : 0.45);
  drawLimit(paper, high, "high", "");
  drawLimit(paper, low, "low", "");
  drawHours(paper, { from, to, step: innerWidth < 700 ? 60 : 30, zero, name: (t) => offsetOf(t - zero) });
  pen.save();
  pen.beginPath();
  pen.rect(pad.l, 0, right - pad.l, H);
  pen.clip();
  drawEvents(paper, from, to);
  // The moment that everything is told from.
  pen.globalAlpha = 0.5;
  pen.strokeStyle = colourOf("ink");
  pen.setLineDash([2 * k, 5 * k]);
  pen.lineWidth = 1.5 * k;
  pen.beginPath();
  pen.moveTo(x(zero), pad.t);
  pen.lineTo(x(zero), H - pad.b);
  pen.stroke();
  pen.setLineDash([]);
  pen.globalAlpha = 0.8;
  pen.lineWidth = 1.75 * k;
  stair((p) => p[2], y, 50);
  pen.globalAlpha = 1;
  pen.lineWidth = 2.75 * k;
  inZones(paper, () => stair((p) => p[1], y, 50));

  // The watts, over the ground of their own.
  const ground = H - pad.b,
    watts = (p) => wattsOf(p[3], p[2])?.[1],
    most = Math.max(200, ...points.map((p) => watts(p) ?? 0)),
    rise = (w) => ground - (w / most) * (ground - end - 30 * k);
  pen.strokeStyle = pen.fillStyle = colourOf("ink");
  pen.globalAlpha = 0.14;
  for (const run of runs) {
    pen.beginPath();
    pen.moveTo(x(run[0][0]), ground);
    run.forEach((p, i) => {
      pen.lineTo(x(p[0]), rise(watts(p) ?? 0));
      pen.lineTo(untilNext(run, i), rise(watts(p) ?? 0));
    });
    pen.lineTo(untilNext(run, run.length - 1), ground);
    pen.fill();
  }
  pen.globalAlpha = 1;
  pen.lineWidth = 1.5 * k;
  stair(watts, rise);
  // Where the mouse, the keys or the replay are.
  pen.lineWidth = 1.5 * k;
  pen.beginPath();
  pen.moveTo(x(at), pad.t);
  pen.lineTo(x(at), ground);
  pen.stroke();
  const now = pointAt(at);
  pen.fillStyle = colourOf("panel");
  pen.lineWidth = 2 * k;
  for (const v of now ? [now[2], now[1]] : [])
    if (v >= 50) {
      pen.beginPath();
      pen.arc(x(at), y(v), 5 * k, 0, 7);
      pen.fill();
      pen.stroke();
    }
  pen.restore();
  pen.fillStyle = colourOf("ink-2");
  pen.textAlign = "right";
  pen.fillText("W", pad.l - 9 * k, ground - 5 * k);
  if (points.length) pen.fillText(nf0.format(roundTen(most)), pad.l - 9 * k, rise(most));
}
/** The last reading at a moment, or nothing if it is too old by then. */
function pointAt(ms) {
  const before = closeup.points.filter(([t]) => t <= ms + 1).at(-1);
  return before && ms - before[0] <= GAP ? before : null;
}

const CLOSEUP_FIGURES = {
  at: L("Momento", "Moment"),
  in: L("Entrada", "Comes in"),
  out: L("Salida", "Goes out"),
  watts: L("Consumo", "Consumption"),
  battery: L("Batería", "Battery"),
};
$("closeup-figures").append(
  ...Object.entries(CLOSEUP_FIGURES).map(([name, text]) => {
    const one = tally(text, "");
    one.id = `closeup-${name}`;
    return one;
  }),
);
function renderCloseup() {
  const { at, zero, points } = closeup,
    now = pointAt(at),
    // It comes in one of each two answers.
    battery = points.filter(([t, , , , v]) => v != null && t <= at + 1 && at - t < 2 * GAP).at(-1),
    watts = now && wattsOf(now[3], now[2]);
  const write = (name, figure, more, tone) => {
    const box = $(`closeup-${name}`);
    spin(box.children[1], figure);
    setText(box.children[2], more);
    if (tone) box.dataset.tone = tone;
    else delete box.dataset.tone;
  };
  const volts = (name, v) =>
    write(
      name,
      v == null ? "—" : `${nf0.format(v)} V`,
      v == null ? "" : v >= 50 ? capital(ZONE_NAMES[zoneOf(v)]) : L("Sin tensión", "No voltage"),
      v == null ? null : v >= 50 ? zoneOf(v) : "outage",
    );
  write("at", offsetOf(at - zero), clock(at, true));
  volts("in", now?.[1]);
  volts("out", now?.[2]);
  write(
    "watts",
    watts ? `${nf0.format(roundTen(watts[1]))} W` : "—",
    watts
      ? L(`${nf0.format(shareOf(watts[1]))} % del UPS`, `${nf0.format(shareOf(watts[1]))} % of the UPS`)
      : "",
  );
  write(
    "battery",
    battery ? fmtV1(battery[4]) : "—",
    !battery || !now
      ? ""
      : now[1] >= 50
        ? L("La del cargador", "The one of the charger")
        : L("En uso", "Working"),
  );
  scrub.value = at - closeup.from;
  scrub.setAttribute("aria-valuetext", `${offsetOf(at - zero)}, ${clock(at, true)}`);
  for (const b of $("closeup-story").querySelectorAll("button"))
    b.toggleAttribute("aria-current", Math.abs(b.dataset.at - at) < 1000);
  plotCloseup($("closeup-chart"));
}
function pointTo(ms) {
  closeup.at = Math.min(Math.max(ms, closeup.from), closeup.from + 2 * SIDE);
  renderCloseup();
}

/** Brings what was read around a moment. */
async function lookAround(ms, at = ms) {
  stopPlaying();
  const from = ms - SIDE,
    to = ms + SIDE,
    points = (await ask(`/detail?from=${Math.round(from)}&to=${Math.round(to)}`)) ?? [];
  Object.assign(closeup, { from, points });
  const story = storyOf(points, from, to);
  $("closeup-empty").hidden = points.length > 0;
  $("closeup-play").disabled = !points.length;
  $("closeup-later").disabled = to >= Date.now();
  $("closeup-story").replaceChildren(
    ...story.map(([t, text]) =>
      el(
        "li",
        {},
        el(
          "button",
          { type: "button", data: { at: t } },
          el("b", {}, offsetOf(t - closeup.zero)),
          el("span", {}, text),
        ),
      ),
    ),
  );
  $("closeup-told").hidden = !story.length;
  pointTo(at);
}
/** Of something that happened, or of any other moment. */
async function openCloseup(ms, event = null) {
  Object.assign(closeup, { event, zero: ms, from: ms - SIDE, points: [], at: ms });
  setText($("closeup-title"), event ? TITLES[event.kind] : L("Detalle", "Close up"));
  setText($("closeup-when"), event ? `${when(ms)}. ${tellEvent(event)}` : when(ms));
  $("closeup-ends").hidden = !event || untilOf(event) - event.start < SIDE;
  $("closeup-replay").hidden = event?.kind !== "outage" || isGoing(event) || !scene.drawing;
  $("closeup-replay").href = `#/ahora/repetir/${ms}`;
  if (!closeupBox.open) closeupBox.showModal();
  await lookAround(ms);
}

/* Playing it again, faster than it was. */
function stopPlaying() {
  closeup.playing = false;
  $("closeup-play").replaceChildren(icon("play"), L("Reproducir", "Play"));
}
function playAgain() {
  const until = Math.min(closeup.from + 2 * SIDE, (closeup.points.at(-1)?.[0] ?? 0) + 1000);
  if (closeup.at >= until - 1000) pointTo(closeup.points[0][0]);
  closeup.playing = true;
  $("closeup-play").replaceChildren(icon("pause"), L("Pausa", "Pause"));
  let before = performance.now();
  requestAnimationFrame(function go(now) {
    if (!closeup.playing || !closeupBox.open) return;
    pointTo(Math.min(closeup.at + Math.max(now - before, 0) * FASTER, until));
    before = now;
    if (closeup.at < until) requestAnimationFrame(go);
    else stopPlaying();
  });
}
$("closeup-play").addEventListener("click", () => (closeup.playing ? stopPlaying() : playAgain()));
$("closeup-earlier").addEventListener("click", () => lookAround(closeup.from, closeup.from));
$("closeup-later").addEventListener("click", () =>
  lookAround(closeup.from + 2 * SIDE, closeup.from + 2 * SIDE),
);
$("closeup-start").addEventListener("click", () => lookAround(closeup.event.start));
$("closeup-end").addEventListener("click", () => lookAround(untilOf(closeup.event)));
scrub.max = 2 * SIDE;
scrub.addEventListener("input", () => {
  stopPlaying();
  pointTo(closeup.from + Number(scrub.value));
});
$("closeup-story").addEventListener("click", (e) => {
  const at = e.target.closest("button")?.dataset.at;
  if (!at) return;
  stopPlaying();
  pointTo(Number(at));
});
/** With the mouse or a finger over the drawing. */
$("closeup-chart").addEventListener("pointermove", (e) => {
  if (closeup.playing || !closeup.paper) return;
  const { pad, right } = closeup.paper;
  pointTo(closeup.from + ((e.offsetX - pad.l) / (right - pad.l)) * 2 * SIDE);
});
new ResizeObserver(() => {
  if (closeupBox.open) plotCloseup($("closeup-chart"));
}).observe($("closeup-chart"));
closeupBox.addEventListener("close", stopPlaying);
$("closeup-replay").addEventListener("click", () => closeupBox.close());
closeupBox.addEventListener("click", (e) => {
  if (e.target === closeupBox) closeupBox.close();
});
$("closeup-close").append(icon("close"));

/** The lists of what happened open what they name. */
for (const box of [$("latest"), $("events")])
  box.addEventListener("click", (e) => {
    const [kind, start] = e.target.closest("button")?.dataset.event?.split(" ") ?? [],
      event = allEvents().find((one) => one.kind === kind && one.start === Number(start));
    if (event) openCloseup(event.start, event);
  });
