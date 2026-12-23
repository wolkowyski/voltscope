/* ---------- the voltage profile ---------- */
// Like the profile of a road on a map: how high it was at each moment, with the colours of the relief.
/**
 * Draws a stretch of time on a canvas. `points`: `[ms, lowest, middle, highest, output]`. `gap`: more than this
 * without a point is a hole. `step`: seconds between two marks of the time. `hover`: where the mouse is, or null.
 * Gives what is needed to say what is under the mouse.
 */
function plotVolts(canvas, { from, to, points, gap, step, hover }) {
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
  const { low, high } = S.config,
    outs = points.map((p) => p[4]).filter((v) => v >= 50),
    least = Math.min(low - 6, ...points.map((p) => p[1]), ...outs),
    most = Math.max(high + 6, ...points.map((p) => p[3]), ...outs);
  const bottom = Math.floor((least - 3) / 10) * 10,
    top = Math.ceil((most + 3) / 10) * 10,
    pad = { l: 44 * k, r: 14 * k, t: 14 * k, b: 28 * k },
    end = H - pad.b,
    right = W - pad.r;
  const x = (t) => pad.l + ((t - from) / (to - from)) * (right - pad.l),
    y = (v) => pad.t + ((top - v) / (top - bottom)) * (end - pad.t);
  const ink = colourOf("ink-2"),
    rule = colourOf("rule"),
    style = (px, weight = 400) => {
      pen.font = `${weight} ${px * k}px Bahnschrift, "DIN Alternate", system-ui, sans-serif`;
    };
  const across = (v) => {
    pen.beginPath();
    pen.moveTo(pad.l, Math.round(y(v)) + 0.5);
    pen.lineTo(right, Math.round(y(v)) + 0.5);
    pen.stroke();
  };

  // The normal, and what is out of it.
  pen.globalAlpha = 0.09;
  pen.fillStyle = colourOf("normal");
  pen.fillRect(pad.l, y(high), right - pad.l, y(low) - y(high));
  pen.globalAlpha = 1;
  style(12.5);
  pen.textBaseline = "middle";
  pen.textAlign = "right";
  pen.lineWidth = 1;
  for (let v = bottom; v <= top; v += 10) {
    pen.strokeStyle = rule;
    pen.globalAlpha = v === NOMINAL ? 1 : 0.45;
    across(v);
    pen.globalAlpha = 1;
    pen.fillStyle = ink;
    pen.fillText(v, pad.l - 9 * k, y(v));
  }
  for (const [v, name] of [
    [high, "high"],
    [low, "low"],
  ]) {
    pen.strokeStyle = pen.fillStyle = colourOf(name);
    pen.setLineDash([5 * k, 5 * k]);
    across(v);
    pen.setLineDash([]);
    pen.textAlign = "left";
    pen.fillText(
      `${v} V, ${name === "high" ? "máxima" : "mínima"} normal`,
      pad.l + 8 * k,
      y(v) + (name === "high" ? -10 : 11) * k,
    );
  }
  pen.textAlign = "center";
  pen.fillStyle = ink;
  const zone = new Date(from).getTimezoneOffset() * 60;
  for (let t = Math.ceil((from / 1000 - zone) / step) * step + zone; t * 1000 < to; t += step) {
    const at = x(t * 1000);
    if (at < pad.l + 18 * k || at > right - 18 * k) continue;
    pen.fillText(clock(t * 1000), at, H - 11 * k);
    pen.strokeStyle = rule;
    pen.beginPath();
    pen.moveTo(at, end);
    pen.lineTo(at, end + 5 * k);
    pen.stroke();
  }

  // Outages and silences take the whole height: they are not a voltage. What the UPS corrects goes at the foot.
  for (const e of allEvents()) {
    const until = Math.min(e.end ?? (isOpen(e.kind)?.start === e.start ? Date.now() : e.start), to);
    if (until < from || e.start > to) continue;
    const a = Math.max(x(e.start), pad.l),
      b = Math.max(x(until), a + 3);
    if (e.kind === "silent") hatch(pen, a, b, pad.t, end, ink);
    else if (e.kind === "boost" || e.kind === "trim") {
      pen.fillStyle = colourOf("ink");
      pen.fillRect(a, end - 4 * k, b - a, 4 * k);
    } else if (e.kind === "outage" || e.kind === "off") {
      pen.globalAlpha = 0.28;
      pen.fillStyle = colourOf("outage");
      pen.fillRect(a, pad.t, b - a, end - pad.t);
      pen.globalAlpha = 1;
      pen.fillRect(a, pad.t, 2, end - pad.t);
    }
  }

  const runs = [];
  for (const p of points) {
    const last = runs.at(-1);
    if (last && p[0] - last.at(-1)[0] < gap) last.push(p);
    else runs.push([p]);
  }
  const trace = (run, value, shift = 0) =>
    run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[value]) + shift));
  pen.lineJoin = pen.lineCap = "round";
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
    for (const run of runs) {
      // Between the lowest and the highest, if each point is a while, and down to the ground if it is a moment.
      const wide = run.some((p) => p[1] !== p[3]);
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
    pen.restore();
  }

  // The summit and the valley of what shows.
  if (points.length > 1) {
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
      pen.fillText(fmtV(v), px, py - up * 16 * k);
    }
  }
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
  volts.map(([t, , low, average, high, , out]) => [t * 1000 + 15e4, low, average, high, out]);
/** A profile that says what is under the mouse. `spec` gives what to draw, or nothing. */
function profile(canvas, tip, spec) {
  let hover = null;
  function draw() {
    const what = S.config && spec(),
      plot = what && plotVolts(canvas, { ...what, hover });
    tip.hidden = !plot?.point;
    if (tip.hidden) return;
    const [t, low, middle, high, out] = plot.point,
      whole = what.gap > GAP;
    const after = out >= 50 ? `, salen ${nf0.format(out)}` : "";
    setText(
      tip,
      whole
        ? `${clock(t - 15e4)}: ${nf0.format(middle)} V, de ${nf0.format(low)} a ${nf0.format(high)}${after}`
        : `${clock(t, true)}: entran ${fmtV(middle)}${after}`,
    );
    const wide = tip.offsetWidth;
    tip.style.left = `${Math.min(Math.max(plot.px - wide / 2, plot.left), plot.right - wide)}px`;
  }
  canvas.addEventListener("pointermove", (e) => {
    hover = e.clientX - canvas.getBoundingClientRect().left;
    draw();
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  return draw;
}

/* The one of now. */
const MARKS = { 300: 60, 3600: 600, 86400: 10800 }; // seconds between marks
const SPANS = { 300: "los últimos 5 minutos", 3600: "la última hora", 86400: "las últimas 24 horas" };
let span = Number(kept("span", 3600));
if (!MARKS[span]) span = 3600;
function charted() {
  const to = Date.now(),
    from = to - span * 1000;
  const points =
    span === 86400
      ? asPoints(S.volts.filter(([t]) => t * 1000 >= from))
      : S.recent.filter(([t, v]) => t >= from && v >= 50).map(([t, v, out]) => [t, v, v, v, out]);
  return { from, to, points, gap: span === 86400 ? 7e5 : GAP, step: MARKS[span] };
}
const plotNow = profile($("chart"), $("chart-tip"), charted);
function drawChart() {
  if (!S.config) return;
  plotNow();
  const { points } = charted(),
    said = points.length
      ? `${capital(between(Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[3]))))} en ${SPANS[span]}.`
      : "Todavía no hay lecturas de este rato. El perfil se va a ir dibujando solo.";
  if ($("chart").getAttribute("aria-label") !== said) $("chart").setAttribute("aria-label", said);
  setText($("chart-note"), said);
}
$("spans").addEventListener("click", (e) => {
  const chosen = Number(e.target.dataset?.span);
  if (!chosen) return;
  span = chosen;
  keep("span", span);
  mark($("spans"), "span", span);
  drawChart();
});
mark($("spans"), "span", span);
