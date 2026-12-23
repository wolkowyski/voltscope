/* ---------- the voltage profile ---------- */
// Like the profile of a road on a map: how high it was at each moment, with the colours of the relief.
const chart = $("chart"),
  pen = chart.getContext("2d"),
  chartTip = $("chart-tip");
const MARKS = { 300: 60, 3600: 600, 86400: 10800 }; // seconds between marks
let span = Number(localStorage.getItem("voltscope.span")),
  hover = null,
  plot = null;
if (!MARKS[span]) span = 3600;

/** `[ms, lowest, middle, highest]` of what shows. */
function charted(from) {
  if (span === 86400)
    return S.volts
      .filter(([t]) => t * 1000 >= from - 3e5)
      .map(([t, low, average, high]) => [t * 1000 + 15e4, low, average, high]);
  return S.recent.filter(([t, v]) => t >= from && v >= 50).map(([t, v]) => [t, v, v, v]);
}
function drawChart() {
  const W = chart.clientWidth,
    H = chart.clientHeight;
  if (!W || !S.config) return;
  const dpr = Math.min(devicePixelRatio, 2);
  if (chart.width !== Math.round(W * dpr)) chart.width = Math.round(W * dpr);
  if (chart.height !== Math.round(H * dpr)) chart.height = Math.round(H * dpr);
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, W, H);
  const now = Date.now(),
    from = now - span * 1000,
    points = charted(from),
    gap = span === 86400 ? 7e5 : GAP;
  const lows = points.map((p) => p[1]),
    highs = points.map((p) => p[3]),
    { low, high } = S.config;
  const bottom = Math.floor((Math.min(low - 6, ...lows) - 2) / 10) * 10,
    top = Math.ceil((Math.max(high + 6, ...highs) + 2) / 10) * 10;
  const pad = { l: 44, r: 12, t: 14, b: 26 },
    x = (t) => pad.l + ((t - from) / (span * 1000)) * (W - pad.l - pad.r),
    y = (v) => pad.t + ((top - v) / (top - bottom)) * (H - pad.t - pad.b);
  plot = { from, x, y, points, pad, W, H };
  const ink = colourOf("ink-2"),
    rule = colourOf("rule"),
    style = (px, weight = 400) => {
      pen.font = `${weight} ${px}px Bahnschrift, "DIN Alternate", system-ui, sans-serif`;
    };

  // The normal, and what is out of it.
  pen.globalAlpha = 0.09;
  pen.fillStyle = colourOf("normal");
  pen.fillRect(pad.l, y(high), W - pad.l - pad.r, y(low) - y(high));
  pen.globalAlpha = 1;
  style(12);
  pen.textBaseline = "middle";
  pen.textAlign = "right";
  pen.lineWidth = 1;
  for (let v = bottom; v <= top; v += 10) {
    pen.strokeStyle = rule;
    pen.globalAlpha = v === NOMINAL ? 1 : 0.45;
    pen.beginPath();
    pen.moveTo(pad.l, Math.round(y(v)) + 0.5);
    pen.lineTo(W - pad.r, Math.round(y(v)) + 0.5);
    pen.stroke();
    pen.globalAlpha = 1;
    pen.fillStyle = ink;
    pen.fillText(v, pad.l - 8, y(v));
  }
  for (const [v, name] of [
    [high, "high"],
    [low, "low"],
  ]) {
    pen.strokeStyle = colourOf(name);
    pen.setLineDash([5, 5]);
    pen.beginPath();
    pen.moveTo(pad.l, y(v));
    pen.lineTo(W - pad.r, y(v));
    pen.stroke();
    pen.setLineDash([]);
    pen.fillStyle = colourOf(name);
    pen.textAlign = "left";
    pen.fillText(
      `${v} V, ${name === "high" ? "máxima" : "mínima"} normal`,
      pad.l + 8,
      y(v) + (name === "high" ? -9 : 10),
    );
  }
  pen.textAlign = "center";
  pen.fillStyle = ink;
  const zone = new Date().getTimezoneOffset() * 60,
    step = MARKS[span];
  for (let t = Math.ceil((from / 1000 - zone) / step) * step + zone; t * 1000 < now; t += step) {
    const at = x(t * 1000);
    if (at < pad.l + 18 || at > W - pad.r - 18) continue;
    pen.fillText(clock(t * 1000), at, H - 10);
    pen.strokeStyle = rule;
    pen.beginPath();
    pen.moveTo(at, H - pad.b);
    pen.lineTo(at, H - pad.b + 5);
    pen.stroke();
  }

  // Outages and silences take the whole height: they are not a voltage.
  for (const e of S.events.concat(S.now?.open ?? [])) {
    const until = e.end ?? (isOpen(e.kind)?.start === e.start ? now : e.start);
    if (until < from || !["outage", "off", "silent"].includes(e.kind)) continue;
    const a = Math.max(x(e.start), pad.l),
      b = Math.max(x(until), a + 3);
    if (e.kind === "silent") hatch(a, b, pad, H, ink);
    else {
      pen.globalAlpha = 0.28;
      pen.fillStyle = colourOf("outage");
      pen.fillRect(a, pad.t, b - a, H - pad.t - pad.b);
      pen.globalAlpha = 1;
      pen.fillRect(a, pad.t, 2, H - pad.t - pad.b);
    }
  }

  const runs = [];
  for (const p of points) {
    const last = runs.at(-1);
    if (last && p[0] - last.at(-1)[0] < gap) last.push(p);
    else runs.push([p]);
  }
  const zones = [
    ["high", pad.t - 10, y(high)],
    ["normal", y(high), y(low)],
    ["low", y(low), H],
  ];
  for (const [name, a, b] of zones) {
    pen.save();
    pen.beginPath();
    pen.rect(0, a, W, b - a);
    pen.clip();
    const colour = colourOf(name);
    pen.strokeStyle = pen.fillStyle = colour;
    pen.lineJoin = "round";
    pen.lineCap = "round";
    for (const run of runs) {
      if (span === 86400) {
        // between the lowest and the highest of each five minutes
        pen.globalAlpha = 0.3;
        pen.beginPath();
        run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[3]) - 0.5));
        [...run].reverse().forEach((p) => pen.lineTo(x(p[0]), y(p[1]) + 0.5));
        pen.fill();
      } else {
        pen.globalAlpha = 0.13;
        pen.beginPath();
        pen.moveTo(x(run[0][0]), H - pad.b);
        run.forEach((p) => pen.lineTo(x(p[0]), y(p[2])));
        pen.lineTo(x(run.at(-1)[0]), H - pad.b);
        pen.fill();
      }
      pen.globalAlpha = 1;
      pen.lineWidth = 2;
      pen.beginPath();
      run.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]), y(p[2])));
      if (run.length === 1) pen.lineTo(x(run[0][0]) + 0.1, y(run[0][2]));
      pen.stroke();
    }
    pen.restore();
  }

  // The summit and the valley of what shows.
  if (points.length > 1) {
    const peak = points.reduce((a, b) => (b[3] > a[3] ? b : a)),
      valley = points.reduce((a, b) => (b[1] < a[1] ? b : a));
    style(13, 600);
    for (const [p, v, up] of [
      [peak, peak[3], 1],
      [valley, valley[1], -1],
    ]) {
      const px = Math.min(Math.max(x(p[0]), pad.l + 22), W - pad.r - 22),
        py = y(v) - up * 6;
      pen.fillStyle = colourOf(zoneOf(v));
      pen.beginPath();
      pen.moveTo(px, py - up * 7);
      pen.lineTo(px - 5, py);
      pen.lineTo(px + 5, py);
      pen.fill();
      pen.fillStyle = colourOf("ink");
      pen.fillText(fmtV(v), px, py - up * 16);
    }
    const said = `${between(valley[1], peak[3]).replace(/^./, (c) => c.toUpperCase())} en ${{ 300: "los últimos 5 minutos", 3600: "la última hora", 86400: "las últimas 24 horas" }[span]}.`;
    if (chart.getAttribute("aria-label") !== said) chart.setAttribute("aria-label", said);
    setText($("chart-note"), said);
  } else
    setText($("chart-note"), "Todavía no hay lecturas de este rato. El perfil se va a ir dibujando solo.");
  drawHover();
}
function hatch(a, b, pad, H, ink) {
  pen.save();
  pen.beginPath();
  pen.rect(a, pad.t, b - a, H - pad.t - pad.b);
  pen.clip();
  pen.strokeStyle = ink;
  pen.globalAlpha = 0.4;
  pen.lineWidth = 1;
  pen.beginPath();
  for (let q = a - H; q < b; q += 7) {
    pen.moveTo(q, H);
    pen.lineTo(q + H, 0);
  }
  pen.stroke();
  pen.restore();
}
function drawHover() {
  chartTip.hidden = hover == null || !plot?.points.length;
  if (chartTip.hidden) return;
  const { points, x, y, pad, W, H } = plot,
    p = points.reduce((a, b) => (Math.abs(x(b[0]) - hover) < Math.abs(x(a[0]) - hover) ? b : a)),
    px = x(p[0]);
  pen.strokeStyle = colourOf("ink");
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(px, pad.t);
  pen.lineTo(px, H - pad.b);
  pen.stroke();
  pen.fillStyle = colourOf("sheet");
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(px, y(p[2]), 4.5, 0, 7);
  pen.fill();
  pen.stroke();
  setText(
    chartTip,
    span === 86400
      ? `${clock(p[0] - 15e4)}: ${nf0.format(p[2])} V (${nf0.format(p[1])} a ${nf0.format(p[3])})`
      : `${clock(p[0], true)}: ${fmtV(p[2])}`,
  );
  const wide = chartTip.offsetWidth;
  chartTip.style.left = `${Math.min(Math.max(px - wide / 2, pad.l), W - wide - pad.r)}px`;
}
chart.addEventListener("pointermove", (e) => {
  hover = e.clientX - chart.getBoundingClientRect().left;
  drawChart();
});
chart.addEventListener("pointerleave", () => {
  hover = null;
  drawChart();
});
$("spans").addEventListener("click", (e) => {
  const chosen = Number(e.target.dataset?.span);
  if (chosen) {
    span = chosen;
    localStorage.setItem("voltscope.span", span);
    markSpan();
    drawChart();
  }
});
const markSpan = () => {
  for (const b of $("spans").children) b.setAttribute("aria-pressed", Number(b.dataset.span) === span);
};
markSpan();
new ResizeObserver(drawChart).observe(chart);
