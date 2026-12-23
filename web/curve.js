/* ---------- the curve of the UPS ---------- */
// What came out for each voltage that came in, since VoltScope measures. Nobody publishes where this UPS changes its
// step: here it can be seen.
let curveCells = [],
  curveFor = "";
const RARE = 3; // fewer times than this is a reading in the middle of a change
/** What it did with a voltage: raise it, lower it or let it through. */
const doesOf = ([input, output]) => (output - input >= 10 ? "up" : input - output >= 10 ? "down" : "same");
/** Where it raises the voltage and where it lets it through, or null while one of the two has not been seen. */
function stepsOf(cells) {
  const known = cells.filter(([, , times]) => times >= RARE),
    inputsOf = (does) => known.filter((cell) => doesOf(cell) === does).map(([input]) => input),
    [raised, straight] = ["up", "same"].map(inputsOf);
  if (!raised.length || !straight.length) return { raised, straight, both: null };
  return { raised, straight, both: [Math.min(...straight), Math.max(...raised)] };
}
async function loadCurve() {
  curveCells = (await ask("/curve")) ?? curveCells;
  renderCurve();
}
function curveSaid({ raised, straight, both }) {
  if (both && both[0] <= both[1])
    return L(
      `Por debajo de ${both[0]} V siempre la subió, y por encima de ${both[1]} V siempre la dejó pasar. Entre medio depende de dónde venga: espera a estar seguro antes de cambiar, para no hacerlo a cada rato.`,
      `Below ${both[0]} V it always raised it, and above ${both[1]} V it always let it through. In between it depends on where it comes from: it waits to be sure before changing, so as not to do it all the time.`,
    );
  if (both)
    return L(
      `Con ${both[1]} V o menos la subió, y con ${both[0]} V o más la dejó pasar.`,
      `With ${both[1]} V or less it raised it, and with ${both[0]} V or more it let it through.`,
    );
  if (raised.length)
    return L(
      "Hasta ahora siempre la estuvo subiendo. Cuando la deje pasar, se va a ver acá en qué tensión cambia.",
      "So far it has always been raising it. When it lets it through, the voltage where it changes will show here.",
    );
  return straight.length
    ? L(
        "Hasta ahora siempre la dejó pasar como venía. Cuando la suba, se va a ver acá en qué tensión empieza.",
        "So far it has always let it through as it came. When it raises it, the voltage where it begins will show here.",
      )
    : L("Se va a ir dibujando con cada lectura.", "It will draw itself with each reading.");
}
function renderCurve() {
  const box = $("ups-curve"),
    r = fresh(),
    wanted = JSON.stringify([curveCells, r?.input, r?.output, S.config.low, S.config.high]);
  if (wanted === curveFor) return;
  curveFor = wanted;
  const cells = curveCells.filter(([, output, times]) => times >= RARE && output >= 50),
    steps = stepsOf(cells);
  setText($("ups-curve-note"), curveSaid(steps));
  const volts = [
      ...cells.flatMap(([a, b]) => [a, b]),
      S.config.low,
      S.config.high,
      ...(r?.input >= UPS_LOW ? [r.input] : []),
    ],
    least = Math.floor((Math.min(...volts) - 4) / 10) * 10,
    most = Math.ceil((Math.max(...volts) + 4) / 10) * 10;
  const [W, H, left, foot] = innerWidth < 700 ? [420, 360, 40, 44] : [860, 420, 52, 44],
    X = (v) => left + ((v - least) / (most - least)) * (W - left - 12),
    Y = (v) => 12 + ((most - v) / (most - least)) * (H - foot - 12),
    line = (from, to, name) =>
      svg("line", { class: name, x1: X(from[0]), y1: Y(from[1]), x2: X(to[0]), y2: Y(to[1]) }),
    text = (x, y, said, more = {}) => svg("text", { x, y, ...more }, said);
  const marks = [];
  for (let v = least; v <= most; v += most - least > 90 || W < 700 ? 20 : 10) marks.push(v);
  const often = Math.max(...cells.map(([, , n]) => n), 1),
    { both } = steps;
  const edge = most / 1.14; // where the raised line leaves the drawing
  box.replaceChildren(
    svg(
      "svg",
      {
        viewBox: `0 0 ${W} ${H}`,
        role: "img",
        "aria-label": L("Lo que sale según lo que entra", "What goes out for what comes in"),
      },
      svg("rect", {
        class: "band",
        x: X(least),
        width: X(most) - X(least),
        y: Y(S.config.high),
        height: Y(S.config.low) - Y(S.config.high),
      }),
      both && both[0] < both[1]
        ? svg("rect", {
            class: "between",
            x: X(both[0]),
            width: X(both[1]) - X(both[0]),
            y: 12,
            height: H - foot - 12,
          })
        : null,
      ...marks.flatMap((v) => [
        line([v, least], [v, most], "grid"),
        line([least, v], [most, v], "grid"),
        text(X(v), H - foot + 20, `${v}`, { "text-anchor": "middle" }),
        text(left - 8, Y(v) + 4, `${v}`, { "text-anchor": "end" }),
      ]),
      text(X(most), H - 6, L("Entra, en volts", "Comes in, in volts"), { "text-anchor": "end" }),
      text(left + 8, 28, L("Sale, en volts", "Goes out, in volts")),
      line([least, least], [most, most], "straight"),
      text(X(most) - 8, Y(most) + 56, L("sale igual", "the same goes out"), { "text-anchor": "end" }),
      steps.raised.length
        ? [
            line([least, least * 1.14], [edge, edge * 1.14], "raised"),
            text(X(edge) - 48, 28, "+14 %", { "text-anchor": "end" }),
          ]
        : null,
      cells.map((cell) => {
        const [input, output, times] = cell;
        return svg(
          "circle",
          {
            class: `cell ${doesOf(cell)}`,
            cx: X(input),
            cy: Y(output),
            r: (3 + 7 * Math.sqrt(times / often)).toFixed(1),
          },
          svg(
            "title",
            {},
            L(
              `Entraron ${input} V y salieron ${output} V, ${nf0.format(times)} veces`,
              `${input} V came in and ${output} V went out, ${nf0.format(times)} times`,
            ),
          ),
        );
      }),
      r?.output >= 50 && r.input >= least
        ? svg("circle", { class: "now", cx: X(r.input), cy: Y(r.output), r: 11 })
        : null,
    ),
  );
}
