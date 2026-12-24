/* ---------- what every profile has ---------- */
/**
 * A canvas as sharp as the screen and clean, or null if it does not show. `k`: how big a letter is here. `from` and `to`
 * are the times at its sides, `bottom` and `top` its lowest and highest values: `x` and `y` say where each one goes.
 * `under`: how much is left free between them and the hours.
 */
function paperOf(canvas, { from, to, bottom, top, under = 0 }) {
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    pen = canvas.getContext("2d");
  if (!W || !H) return null;
  const dpr = Math.min(devicePixelRatio, 2),
    k = rem();
  if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
  if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, W, H);
  pen.lineJoin = pen.lineCap = "round";
  const style = (px, weight = 400) => {
    pen.font = `${weight} ${px * k}px Bahnschrift, "DIN Alternate", system-ui, sans-serif`;
  };
  const pad = { l: 44 * k, r: 14 * k, t: 14 * k, b: 28 * k },
    end = H - pad.b - under * k,
    right = W - pad.r;
  style(12.5);
  pen.textBaseline = "middle";
  pen.lineWidth = 1;
  return {
    ...{ pen, W, H, k, style, pad, end, right },
    x: (t) => pad.l + ((t - from) / (to - from)) * (right - pad.l),
    y: (v) => pad.t + ((top - v) / (top - bottom)) * (end - pad.t),
  };
}
/** A line from side to side at a value, with its figure if it is one of the scale, or what is said in its place. `strong`: how much it is seen. */
function drawLevel({ pen, k, pad, right, y }, v, strong, figure = true) {
  const at = Math.round(y(v)) + 0.5;
  pen.globalAlpha = strong;
  if (figure) pen.strokeStyle = colourOf("rule");
  pen.beginPath();
  pen.moveTo(pad.l, at);
  pen.lineTo(right, at);
  pen.stroke();
  pen.globalAlpha = 1;
  if (!figure) return;
  pen.textAlign = "right";
  pen.fillStyle = colourOf("ink-2");
  pen.fillText(figure === true ? v : figure, pad.l - 9 * k, y(v));
}
/** A text with a rim of its paper around, to be read over any line. */
function rimmed({ pen, k }, text, x, y) {
  pen.save();
  pen.strokeStyle = colourOf("panel");
  pen.lineWidth = 4 * k;
  pen.strokeText(text, x, y);
  pen.restore();
  pen.fillText(text, x, y);
}
/** A value that should not be crossed, with its name over the line or under it. */
function drawLimit(paper, v, colour, name, up = 1) {
  const { pen, k, pad, y } = paper;
  pen.strokeStyle = pen.fillStyle = colourOf(colour);
  pen.setLineDash([5 * k, 5 * k]);
  drawLevel(paper, v, 1, false);
  pen.setLineDash([]);
  pen.textAlign = "left";
  rimmed(paper, name, pad.l + 8 * k, y(v) - up * 10 * k);
}
/** From here on, only what is drawn already shows. `shown`: from 0 to 1. */
function clipTo({ pen, H, k, pad, right }, shown) {
  pen.save();
  pen.beginPath();
  pen.rect(pad.l - 2 * k, 0, (right - pad.l) * shown + 4 * k, H);
  pen.clip();
}
/** The hours along the foot. `step`: seconds between two of them. `zero` and `name`: from where they are counted, if it is not midnight, and how each one is said. */
function drawHours({ pen, H, k, pad, right, x }, { from, to, step, zero, name = clock }) {
  pen.textAlign = "center";
  pen.fillStyle = colourOf("ink-2");
  const zone = zero == null ? new Date(from).getTimezoneOffset() * 60 : zero / 1000,
    foot = H - pad.b;
  for (let t = Math.ceil((from / 1000 - zone) / step) * step + zone; t * 1000 < to; t += step) {
    const at = x(t * 1000);
    if (at < pad.l + 18 * k || at > right - 18 * k) continue;
    pen.fillText(name(t * 1000), at, H - 11 * k);
    pen.strokeStyle = colourOf("rule");
    pen.beginPath();
    pen.moveTo(at, foot);
    pen.lineTo(at, foot + 5 * k);
    pen.stroke();
  }
}
/** Outages and silences take the whole height: they are not a voltage. What the UPS corrects goes at the foot. */
function drawEvents({ pen, k, pad, end, x }, from, to) {
  for (const e of allEvents()) {
    const until = Math.min(untilOf(e), to);
    if (until < from || e.start > to) continue;
    const a = Math.max(x(e.start), pad.l),
      b = Math.max(x(until), a + 3);
    if (e.kind === "silent") hatch(pen, a, b, pad.t, end, colourOf("ink-2"));
    else if (e.kind === "boost" || e.kind === "trim") {
      pen.fillStyle = colourOf("ink");
      pen.fillRect(a, end - 4 * k, b - a, 4 * k);
    } else if (["outage", "off", "died"].includes(e.kind)) {
      pen.globalAlpha = 0.28;
      pen.fillStyle = colourOf("outage");
      pen.fillRect(a, pad.t, b - a, end - pad.t);
      pen.globalAlpha = 1;
      pen.fillRect(a, pad.t, 2, end - pad.t);
    }
  }
}
/** Draws the same thing once for each zone, with its colour and only where it is. */
function inZones({ pen, W, H, pad, y }, draw) {
  const { low, high } = S.config;
  for (const [name, a, b] of [
    ["high", pad.t - 10, y(high)],
    ["normal", y(high), y(low)],
    ["low", y(low), H],
  ]) {
    pen.save();
    pen.beginPath();
    pen.rect(0, a, W, b - a);
    pen.clip();
    pen.strokeStyle = pen.fillStyle = colourOf(name);
    draw();
    pen.restore();
  }
}
/** What can be joined with a line: more than `gap` between two points is a hole. */
function runsOf(points, gap) {
  const runs = [];
  for (const p of points) {
    const last = runs.at(-1);
    if (last && p[0] - last.at(-1)[0] < gap) last.push(p);
    else runs.push([p]);
  }
  return runs;
}
/** What is under the mouse: a line down and a ring at its height. Gives what is needed to say it. */
function drawHover({ pen, k, pad, end, right, x, y }, points, hover) {
  if (hover == null || !points.length) return { point: null };
  const point = points.reduce((a, b) => (Math.abs(x(b[0]) - hover) < Math.abs(x(a[0]) - hover) ? b : a)),
    px = x(point[0]);
  pen.strokeStyle = colourOf("ink");
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(px, pad.t);
  pen.lineTo(px, end);
  pen.stroke();
  pen.fillStyle = colourOf("panel");
  pen.lineWidth = 2 * k;
  pen.beginPath();
  pen.arc(px, y(point[2]), 4.5 * k, 0, 7);
  pen.fill();
  pen.stroke();
  return { point, px, left: pad.l, right };
}
/** Seconds between two hours of a whole day. */
const dayStep = () => (innerWidth < 700 ? 21600 : 10800);
const FIVE = 7e5, // more than this between two stretches of five minutes, in milliseconds, is a gap
  HALF = 15e4;

/* ---------- the voltage profile ---------- */
// Like the profile of a road on a map: how high it was at each moment, with the colours of the relief.
/**
 * Draws a stretch of time on a canvas. `runs`: what can be joined, each one with its points,
 * `[ms, lowest, middle, highest, output, whether it is five minutes]`. `step`: seconds between two marks of the time.
 * `hover`: where the mouse is, or null. `shown`: how much is drawn already, from 0 to 1. Gives what is needed to say
 * what is under the mouse.
 */
function plotVolts(canvas, { from, to, runs, step, hover, shown = 1 }) {
  const { low, high } = S.config,
    points = runs.flat(),
    outs = points.map((p) => p[4]).filter((v) => v >= 50),
    least = Math.min(low - 6, ...points.map((p) => p[1]), ...outs),
    most = Math.max(high + 6, ...points.map((p) => p[3]), ...outs);
  const bottom = Math.floor((least - 3) / 10) * 10,
    top = Math.ceil((most + 3) / 10) * 10,
    paper = paperOf(canvas, { from, to, bottom, top });
  if (!paper) return null;
  const { pen, k, style, pad, end, right, x, y } = paper;

  // The normal, and what is out of it.
  pen.globalAlpha = 0.09;
  pen.fillStyle = colourOf("normal");
  pen.fillRect(pad.l, y(high), right - pad.l, y(low) - y(high));
  for (let v = bottom; v <= top; v += 10) drawLevel(paper, v, v === NOMINAL ? 1 : 0.45);
  clipTo(paper, shown);
  drawEvents(paper, from, to);
  pen.restore();
  drawLimit(paper, high, "high", L(`${high} V, máxima normal`, `${high} V, highest normal`));
  drawLimit(paper, low, "low", L(`${low} V, mínima normal`, `${low} V, lowest normal`), -1.1);
  drawHours(paper, { from, to, step });
  clipTo(paper, shown);

  const trace = (run, value, shift = 0) =>
    run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[value]) + shift));
  // What comes out, under what comes in.
  pen.strokeStyle = colourOf("ink");
  pen.globalAlpha = 0.7;
  pen.lineWidth = 1.25 * k;
  for (const run of runs) {
    pen.beginPath();
    trace(
      run.filter((p) => p[4] >= 50),
      4,
    );
    pen.stroke();
  }
  pen.globalAlpha = 1;
  inZones(paper, () => {
    for (const run of runs) {
      // Between the lowest and the highest, if each point is a while, and down to the ground if it is a moment.
      const wide = run[0][5];
      pen.globalAlpha = wide ? 0.3 : 0.13;
      pen.beginPath();
      if (wide) {
        trace(run, 3, -0.5);
        [...run].reverse().forEach((p) => pen.lineTo(x(p[0]), y(p[1]) + 0.5));
      } else {
        pen.moveTo(x(run[0][0]), end);
        run.forEach((p) => pen.lineTo(x(p[0]), y(p[2])));
        pen.lineTo(x(run.at(-1)[0]), end);
      }
      pen.fill();
      pen.globalAlpha = 1;
      pen.lineWidth = 2 * k;
      pen.beginPath();
      trace(run, 2);
      if (run.length === 1) pen.lineTo(x(run[0][0]) + 0.1, y(run[0][2]));
      pen.stroke();
    }
  });
  pen.restore();

  // The summit and the valley of what shows.
  if (points.length > 1 && shown >= 1) {
    pen.textAlign = "center";
    const peak = points.reduce((a, b) => (b[3] > a[3] ? b : a)),
      valley = points.reduce((a, b) => (b[1] < a[1] ? b : a));
    style(13.5, 600);
    for (const [p, v, up] of [
      [peak, peak[3], 1],
      [valley, valley[1], -1],
    ]) {
      const px = Math.min(Math.max(x(p[0]), pad.l + 22 * k), right - 22 * k),
        py = y(v) - up * 6 * k;
      pen.fillStyle = colourOf(zoneOf(v));
      pen.beginPath();
      pen.moveTo(px, py - up * 7 * k);
      pen.lineTo(px - 5 * k, py);
      pen.lineTo(px + 5 * k, py);
      pen.fill();
      pen.fillStyle = colourOf("ink");
      rimmed(paper, fmtV(v), px, py - up * 16 * k);
    }
  }
  return drawHover(paper, points, hover);
}
function hatch(pen, a, b, top, end, ink) {
  pen.save();
  pen.beginPath();
  pen.rect(a, top, b - a, end - top);
  pen.clip();
  pen.strokeStyle = ink;
  pen.globalAlpha = 0.4;
  pen.lineWidth = 1;
  pen.beginPath();
  for (let q = a - end; q < b; q += 7) {
    pen.moveTo(q, end);
    pen.lineTo(q + end, 0);
  }
  pen.stroke();
  pen.restore();
}
/** Each five minutes as a point in their middle. */
const asPoints = (volts) =>
  volts.map(([t, , low, average, high, , out]) => [t * 1000 + HALF, low, average, high, out, true]);
/**
 * A profile that says what is under the mouse. `spec` gives what to draw, or nothing. `plot` draws it and `tell` says a
 * point in words. `pick` does something with the point that is touched. What it gives draws it again and says what it was,
 * and `reveal` does it from the beginning to the end.
 */
function profile(canvas, tip, spec, plot, tell, pick) {
  let hover = null,
    shown = 1,
    turn = 0,
    drawn = null;
  function draw() {
    const what = S.config && spec();
    drawn = what && plot(canvas, { ...what, hover, shown });
    tip.hidden = !drawn?.point;
    if (tip.hidden) return what;
    setText(tip, tell(drawn.point));
    const wide = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(drawn.px - wide / 2, drawn.left), drawn.right - wide)}px`;
    return what;
  }
  const follow = (e) => {
    hover = e.clientX - canvas.getBoundingClientRect().left;
    draw();
  };
  canvas.addEventListener("pointermove", follow);
  if (pick)
    canvas.addEventListener("click", (e) => {
      follow(e);
      if (drawn?.point) pick(drawn.point);
    });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  // The colours of the theme stay on the canvas until it is drawn again.
  new MutationObserver(draw).observe(document.documentElement, {
    attributeFilter: ["data-theme", "data-size"],
  });
  draw.reveal = () => {
    const mine = ++turn; // the last one that began is the one that counts
    glide(800, (k) => {
      if (mine !== turn) return;
      shown = k;
      draw();
    });
  };
  return draw;
}
function tellVolts([t, low, middle, high, out, five]) {
  const after = out >= 50 ? L(`, salida ${nf0.format(out)} V`, `, ${nf0.format(out)} go out`) : "";
  if (!five)
    return (
      L(`${clock(t, true)}: entrada ${fmtV(middle)}`, `${clock(t, true)}: ${fmtV(middle)} come in`) + after
    );
  const [least, usual, most] = [low, middle, high].map(nf0.format);
  return (
    L(
      `${clock(t - HALF)}: ${usual} V, de ${least} a ${most}`,
      `${clock(t - HALF)}: ${usual} V, from ${least} to ${most}`,
    ) + after
  );
}

/* The one of now. */
const MARKS = { 300: 60, 3600: 600, 86400: 10800 }; // seconds between marks
const SPANS = {
  300: L("los últimos 5 minutos", "the last 5 minutes"),
  3600: L("la última hora", "the last hour"),
  86400: L("las últimas 24 horas", "the last 24 hours"),
};
let span = Number(kept("span", 3600));
if (!MARKS[span]) span = 3600;
/** Reading by reading since VoltScope is open, and before that the five minutes that it kept. */
function charted() {
  const to = Date.now(),
    from = to - span * 1000,
    whole = span === 86400,
    first = whole ? to : (S.recent[0]?.[0] ?? to);
  const before = S.volts.filter(([t]) => t * 1000 + HALF >= from && (whole || t * 1000 + HALF <= first)),
    since = whole ? [] : S.recent.filter(([t, v]) => t >= from && v >= 50);
  const [old, own] =
    series === "volts"
      ? [asPoints(before), since.map(([t, v, out]) => [t, v, v, v, out, false])]
      : [figuresOf(before, true), figuresOf(whole ? [] : S.recent.filter(([t]) => t >= from), false)];
  const runs = [...runsOf(old, FIVE), ...runsOf(own, GAP)];
  return { from, to, runs, step: MARKS[span] };
}
const plotNow = profile($("chart"), $("chart-tip"), charted, plotAny, tellAny);
function drawChart() {
  if (!S.config) return;
  const points = plotNow().runs.flat(),
    said = points.length
      ? L(`${rangeSaid(points)} en ${SPANS[span]}.`, `${rangeSaid(points)} in ${SPANS[span]}.`)
      : L(
          "Todavía no hay lecturas de este período. El gráfico se completa a medida que llegan.",
          "There are no readings of this time yet. The profile will draw itself little by little.",
        );
  if ($("chart").getAttribute("aria-label") !== said) $("chart").setAttribute("aria-label", said);
  setText($("chart-note"), said);
}
onPick($("spans"), "span", (chosen) => {
  span = Number(chosen);
  keep("span", span);
  mark($("spans"), "span", span);
  drawChart();
  plotNow.reveal();
});
mark($("spans"), "span", span);
