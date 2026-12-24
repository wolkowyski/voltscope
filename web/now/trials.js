/* ---------- something to try with each part ---------- */
// What is done here also happens in the drawing of the part: what has to move moves, and the electricity runs where it does.
/** What moves by itself moves while it is seen, and only one at a time. */
let running = null;
function keepRunning(step) {
  const mine = (running = {});
  let before = performance.now();
  requestAnimationFrame(function go(now) {
    if (running !== mine) return;
    if (motionOn() && looking()) step(Math.min(now - before, 100) / 1000);
    before = now;
    requestAnimationFrame(go);
  });
}
/** Some buttons of which one is chosen. `options`: `[value, name]`. */
function pickOne(label, options, value, run) {
  const box = el(
    "div",
    { className: "choice", role: "group", "aria-label": label },
    options.map(([id, name]) => el("button", { type: "button", data: { pick: id } }, name)),
  );
  const set = (id) => {
    mark(box, "pick", id);
    run(id);
  };
  onPick(box, "pick", set);
  slidingSizes.observe(box);
  box.start = () => set(value);
  return box;
}
/** Something that slides between two figures, and says how much it is. */
function slideOne(label, { min, max, step = 1, value, say }, run) {
  // Its name goes on it: a label belongs to the first thing inside of it, and that is the figure.
  const input = el("input", { type: "range", min, max, step, "aria-label": label }),
    figure = el("output", {}),
    box = el("label", { className: "slide" }, el("span", {}, label), figure, input);
  input.value = value;
  const set = () => {
    setText(figure, say(Number(input.value)));
    run(Number(input.value));
  };
  input.addEventListener("input", set);
  box.start = set;
  box.input = input;
  return box;
}
const sheetOfSvg = (height, ...children) =>
  svg("svg", { viewBox: `0 0 480 ${height}`, "aria-hidden": "true" }, ...children);
/** Something of the drawing in three dimensions changed: without motion, nobody else draws it. */
const moved = () => awake || redraw();
/** Straight stretches from each place to the next one, as the curves where the electricity runs. */
const through = (...places) =>
  places
    .slice(1)
    .map((to, i) => [0, 1 / 3, 2 / 3, 1].map((k) => places[i].map((v, axis) => v + (to[axis] - v) * k)));
/** Bits of light along some curves: how many, how big in millimetres, how much of the way per second, and their colour. */
const stream =
  (curves, { n, size, pace, tone }) =>
  (dye) =>
    Array.from({ length: n }, (_, i) => {
      const t = (((i / n + sparkTime * pace) % 1) + 1) % 1,
        at = t * curves.length;
      return [
        Solids.bezier(curves[Math.floor(at)], at % 1),
        dye(tone),
        size,
        Math.min(Math.min(t, 1 - t) * n * 1.4, 1) * 0.95,
      ];
    });
const streams =
  (...all) =>
  (dye) =>
    all.flatMap((one) => one(dye));
/** A wire wound around the iron of the transformer, as places: `wide` and `deep` from its middle, turn over turn. */
function windings(wide, deep, [low, high], turns) {
  const shape = Inside.AROUND(wide, deep, 6),
    all = Array.from({ length: turns * shape.length + 1 }, (_, i) => {
      const [x, z] = shape[i % shape.length];
      return [x, low + ((high - low) * i) / (turns * shape.length), z];
    });
  return through(...all);
}
const word = (x, y, text, more = {}) => svg("text", { x, y, ...more }, text);
const trail = (d, more = {}) => svg("path", { d, ...more });

/** Each one gets its box, that of its controls and how to say what is seen. Gives what to do with each new reading, if anything. */
const TRIALS = {
  transformer(box, controls, say) {
    const Y = (v) => 16 + ((285 - v) / 135) * 190,
      left = trail("", { class: "wire" }),
      right = trail("", { class: "wire" }),
      sun = word(36, 0, "", { class: "figure-in" }),
      moon = word(444, 0, "", { class: "figure-in", "text-anchor": "end" }),
      taps = [-34, 0, 34].map((dy) => svg("circle", { cx: 268, cy: 111 + dy, r: 4, class: "tap" }));
    const coil = (x, turns, side) =>
      Array.from({ length: turns }, (_, i) => {
        const step = 104 / turns;
        return `M${x} ${59 + i * step}a${step / 2 + 3} ${step / 2} 0 0 ${side} 0 ${step}`;
      }).join("");
    box.append(
      sheetOfSvg(
        224,
        svg("rect", {
          x: 28,
          y: Y(S.config.high),
          width: 424,
          height: Y(S.config.low) - Y(S.config.high),
          class: "usual",
        }),
        word(32, Y(S.config.high) + 15, L("normal", "the normal"), { class: "small" }),
        svg("rect", { x: 232, y: 50, width: 4, height: 122, class: "iron" }),
        svg("rect", { x: 241, y: 50, width: 4, height: 122, class: "iron" }),
        trail(coil(222, 7, 1), { class: "copper" }),
        trail(coil(256, 9, 0), { class: "copper" }),
        taps,
        left,
        right,
        sun,
        moon,
      ),
    );
    // In the drawing, the wire that is used and the field that goes around by the iron.
    const field = [23.4, 76.6].map((x) =>
        through([50, 15, 214], [50, 57, 214], [x, 57, 214], [x, 15, 214], [50, 15, 214]),
      ),
      turns = windings(17.4, 28, [21.4, 36.6], 8);
    // It remembers, as the UPS does: that is why between two voltages it depends on where it comes from.
    let step = Math.sign(correction() ?? 0);
    const slide = slideOne(
      L("Entrada", "Comes in"),
      {
        min: UPS_LOW,
        max: UPS_HIGH,
        value: Math.min(Math.max(fresh()?.input || 214, UPS_LOW), UPS_HIGH),
        say: fmtV,
      },
      (v) => {
        step = stepAt(v, step);
        const out = givenBy(v, step),
          tap = 111 - step * 34;
        left.setAttribute("d", `M28 ${Y(v)}H150C190 ${Y(v)} 190 59 222 59`);
        right.setAttribute("d", `M268 ${tap}C300 ${tap} 300 ${Y(out)} 330 ${Y(out)}H452`);
        left.dataset.tone = zoneOf(v);
        right.dataset.tone = zoneOf(out);
        for (const [node, volts] of [
          [sun, v],
          [moon, out],
        ]) {
          node.setAttribute("y", Y(volts) - 10);
          setText(node, fmtV(volts));
        }
        taps.forEach((one, i) => one.classList.toggle("on", i === 1 - step));
        act.bits = step
          ? streams(
              stream(step > 0 ? turns : turns.slice(0, Math.round(turns.length * 0.7)), {
                n: 22,
                size: 5,
                pace: 0.09,
                tone: zoneOf(v),
              }),
              ...field.map((way) => stream(way, { n: 7, size: 6, pace: 0.35, tone: "ink" })),
            )
          : null;
        moved();
        const between = v > RAISES && v < LETS_GO;
        say(
          step > 0
            ? between
              ? L(
                  `Con ${v} V la sigue elevando: deja de hacerlo en ${LETS_GO} V. Si la tensión viniera de más arriba, la dejaría pasar.`,
                  `With ${v} V it goes on raising it: it only lets go at ${LETS_GO} V. If you came from further up, it would let it through.`,
                )
              : L(
                  `Por debajo de ${RAISES} V usa la derivación con más vueltas: suma un 14 % y entrega ${out} V.`,
                  `Below ${RAISES} V it uses the end with more turns: it adds 14 % and ${out} V go out.`,
                )
            : step < 0
              ? L(
                  `Cerca de ${LOWERS} V pasa a la derivación con menos vueltas: resta un 13 % y entrega ${out} V. Este dato proviene de los manuales de otros Powercom: en este UPS todavía no se registró.`,
                  `Near ${LOWERS} V it goes to the end with fewer turns: it takes away 13 % and ${out} V go out. This is what the manuals of other Powercom say: it has not been seen on this UPS yet.`,
                )
              : between
                ? L(
                    `Con ${v} V la deja pasar, porque venía de más arriba. Baja hasta ${RAISES} V y vuelve a subir para ver la diferencia.`,
                    `With ${v} V it lets it through, because it came from further up. Go down to ${RAISES} V and come back: you will see that then it does not let go.`,
                  )
                : L(
                    `Con ${v} V no necesita corregir: la salida es igual a la entrada.`,
                    `With ${v} V there is no need to correct: the same goes out.`,
                  ),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  relays(box, controls, say) {
    const drawing = sheetOfSvg(
      200,
      // The coil around its iron, and its two wires.
      svg("rect", { x: 122, y: 74, width: 14, height: 96, class: "iron" }),
      svg("rect", { x: 122, y: 164, width: 96, height: 10, class: "iron" }),
      svg("rect", { x: 208, y: 48, width: 10, height: 126, class: "iron" }),
      Array.from({ length: 8 }, (_, i) => trail(`M108 ${84 + i * 9}h42`, { class: "copper" })),
      trail("M20 84H108M20 147H108", { class: "wire coil" }),
      word(20, 74, "12 V", { class: "small" }),
      svg(
        "g",
        { class: "arm" },
        svg("rect", { x: 112, y: 44, width: 106, height: 8, class: "iron" }),
        trail("M218 48H330", { class: "copper" }),
        svg("circle", { cx: 326, cy: 53, r: 5, class: "tap on" }),
      ),
      svg("circle", { cx: 326, cy: 79, r: 5, class: "tap on" }),
      trail("M326 84V120H452", { class: "wire load" }),
      trail("M218 48V20H452", { class: "wire load" }),
      word(452, 146, L("a los equipos", "to your devices"), { class: "small", "text-anchor": "end" }),
      word(452, 40, L("de la red", "from the wall"), { class: "small", "text-anchor": "end" }),
    );
    box.append(drawing);
    // In the drawing: around each coil, and through its contacts.
    const inEach = [
      [44, 186],
      [61, 186],
      [61, 208],
    ].flatMap(([x, z]) => {
      const [X, Y, Z] = [x + 7, 107.4, z + 6.8],
        coil = Array.from({ length: 49 }, (_, i) => [
          X + Math.cos(i / 1.9) * 4.7,
          Y + 1.6 + i * 0.13,
          Z + Math.sin(i / 1.9) * 4.7,
        ]);
      return [
        stream(through(...coil), { n: 9, size: 2.4, pace: 0.16, tone: "battery" }),
        stream(
          through(
            [X, Y + 11, z + 1.4],
            [X, Y + 9.8, z + 12],
            [X, Y + 6.4, z + 15.8],
            [X + 3.2, Y + 4.6, z + 16],
            [X + 3.2, Y - 1.6, z + 17.6],
          ),
          { n: 5, size: 3, pace: 0.5, tone: "normal" },
        ),
      ];
    });
    const choice = pickOne(
      L("La bobina", "The coil"),
      [
        ["off", L("Bobina sin corriente", "Coil without current")],
        ["on", L("Con corriente", "With current")],
      ],
      "off",
      (id) => {
        drawing.dataset.on = id;
        const from = act.slides.relay ?? 0,
          to = id === "on" ? 1 : 0;
        glide(120, (k) => {
          act.slides.relay = from + (to - from) * k;
          moved();
        });
        act.bits = to ? streams(...inEach) : null;
        say(
          id === "on"
            ? L(
                "La corriente convierte la bobina en un imán que baja la chapa. Los contactos se tocan y producen el clic. Con solo 12 V se controla toda la corriente de los equipos.",
                "The current turns the coil into a magnet, which pulls the plate down. The contacts touch: that is the click. With barely 12 V all the current of your devices is driven.",
              )
            : L(
                "Sin corriente no hay imán: un resorte levanta la chapa y los contactos quedan separados. Si el UPS se queda sin energía, vuelve por sí solo a esta posición.",
                "Without current there is no magnet: a spring lifts the plate and the contacts stay apart. If the UPS is left without anything, it goes back to this position by itself.",
              ),
        );
      },
    );
    controls.append(choice);
    choice.start();
  },
  battery(box, controls, say) {
    const X = (s) => 44 + (s / 10) * 420,
      Y = (v) => 14 + ((14.2 - v) / 4.6) * 160,
      cut = eventsOf("outage").find((e) => e.curve?.length > 1);
    const path = (points) =>
        points
          .map(
            ([s, v], i) =>
              `${i ? "L" : "M"}${X(Math.min(s, 10)).toFixed(1)} ${Y(Math.max(v, 9.6)).toFixed(1)}`,
          )
          .join(""),
      flat = [
        [0, 13.7],
        [10, 13.7],
      ],
      healthy = [
        [0, 13.7],
        [0.4, 12.6],
        [1.2, 12.3],
        [10, 12.2],
      ],
      own = cut && [[0, cut.curve[0][1]], ...cut.curve.map(([ms, v]) => [ms / 1000, v])];
    // In the drawing: cell by cell, over the bridges, and by the bar that goes back to the red terminal.
    const cells = [];
    for (let k = 5; k >= 0; k--) {
      const z = 34.8 + k * 24.6,
        [minus, plus] = k % 2 ? [70, 30] : [30, 70];
      cells.push([minus, 87, z + (k < 5 ? 8 : 0)], [minus, 84, z], [plus, 84, z], [plus, 87, z - 8]);
    }
    const drains = through(
        [71, 101, 160],
        ...cells,
        [70, 91, 27],
        [22, 91, 27],
        [22, 91, 158],
        [29, 101, 160],
      ),
      charges = [...drains].reverse().map((curve) => [...curve].reverse());
    const good = trail("", { class: "trace model" }),
      yours = trail("", { class: "trace own" });
    box.append(
      sheetOfSvg(
        204,
        [14, 12, 10].flatMap((v) => [
          trail(`M44 ${Y(v)}H464`, { class: "level-line" }),
          word(36, Y(v) + 4, `${v} V`, { class: "small", "text-anchor": "end" }),
        ]),
        trail(`M44 ${Y(10.5)}H464`, { class: "limit" }),
        word(464, Y(10.5) + 15, L("agotada", "empty"), { class: "small", "text-anchor": "end" }),
        word(44, 198, "0 s", { class: "small" }),
        word(464, 198, "10 s", { class: "small", "text-anchor": "end" }),
        good,
        yours,
      ),
    );
    const choice = pickOne(
      L("Cuándo", "When"),
      [
        ["mains", L("Con red eléctrica", "With power")],
        ["cut", L("En un corte", "In an outage")],
      ],
      isOpen("outage") ? "cut" : "mains",
      (id) => {
        const falls = id === "cut";
        act.bits = stream(falls ? drains : charges, {
          n: falls ? 40 : 16,
          size: falls ? 9 : 7,
          pace: falls ? 0.12 : 0.035,
          tone: "battery",
        });
        moved();
        good.setAttribute("d", path(falls ? healthy : flat));
        yours.setAttribute("d", falls ? (own ? path(own) : "") : path(flat));
        for (const line of [good, yours]) redrawTrace(line);
        say(
          !falls
            ? L(
                "Con red eléctrica, una batería sana y una agotada se ven iguales: lo que se mide es el cargador, cerca de 13,7 V.",
                "With power, a healthy battery and a spent one look the same: what is measured is the charger, near 13.7 V.",
              )
            : own
              ? L(
                  `En un corte trabaja sola y se nota la diferencia. La línea gruesa es la de este UPS, ${when(cut.start).toLowerCase()}; la punteada, un ejemplo de una sana.`,
                  `In an outage it is on its own, and it shows. The thick line is yours, ${when(cut.start).toLowerCase()}; the dashed one, an example of a healthy one.`,
                )
              : L(
                  "En un corte trabaja sola y se nota la diferencia. La punteada es un ejemplo de una sana; la de este UPS se dibuja aquí con el próximo corte.",
                  "In an outage it is on its own, and it shows. The dashed line is an example of a healthy one; yours will be drawn here with the next outage.",
                ),
        );
      },
    );
    controls.append(choice);
    choice.start();
  },
  mosfets(box, controls, say) {
    const X = (ms) => 20 + (ms / 40) * 440,
      Y = (v) => 150 - v * 44, // from −1 to 1
      wave = (ms) => [1, 0, -1, 0][Math.floor(((ms + 17.5) % 20) / 5)], // 5 ms to a side, 5 ms resting
      line = (at) =>
        Array.from(
          { length: 401 },
          (_, i) => `${i ? "L" : "M"}${X(i / 10).toFixed(1)} ${Y(at(i / 10)).toFixed(1)}`,
        ).join("");
    const head = trail("M0 98V202", { class: "needle" }),
      groups = ["A", "B"].map((name, i) =>
        svg(
          "g",
          { class: "bank" },
          svg("rect", { x: 128 + i * 130, y: 16, width: 94, height: 52, rx: 6 }),
          word(175 + i * 130, 48, L(`Grupo ${name}`, `Group ${name}`), { "text-anchor": "middle" }),
        ),
      );
    box.append(
      sheetOfSvg(
        216,
        word(20, 38, "12 V", {}),
        word(20, 56, L("batería", "battery"), { class: "small" }),
        groups,
        word(460, 38, "220 V", { "text-anchor": "end" }),
        word(460, 56, L("a los equipos", "to your devices"), { class: "small", "text-anchor": "end" }),
        trail(`M20 ${Y(0)}H460`, { class: "level-line" }),
        trail(
          line((ms) => Math.sin((ms / 10) * Math.PI)),
          { class: "trace model" },
        ),
        trail(line(wave), { class: "trace own" }),
        head,
      ),
    );
    // In the drawing: the first two are a group, and the last two the other one.
    const inGroup = [
      [188, 199],
      [210, 221],
    ].map((group) =>
      group.map((z) =>
        stream(
          through(
            [12.2, 127, z + 4],
            [12.2, 118, z + 4],
            [11, 114.6, z + 4.6],
            [11.6, 112.4, z + 6.8],
            [11.8, 104.6, z + 6.8],
          ),
          { n: 6, size: 4, pace: 0.7, tone: "battery" },
        ),
      ),
    );
    let ms = 0,
      held = false;
    const show = (at) => {
      ms = at;
      const side = wave(at);
      act.bits = side ? streams(...inGroup[side > 0 ? 0 : 1]) : null;
      moved();
      head.setAttribute("transform", `translate(${X(at)} 0)`);
      groups[0].classList.toggle("on", side > 0);
      groups[1].classList.toggle("on", side < 0);
    };
    const slide = slideOne(
      L("Cámara lenta", "Slow motion"),
      { min: 0, max: 40, step: 0.1, value: 0, say: (v) => `${nf1.format(v)} ms` },
      show,
    );
    slide.input.addEventListener("pointerdown", () => (held = true));
    slide.input.addEventListener("keydown", () => (held = true));
    controls.append(slide);
    slide.start();
    say(
      L(
        "Un grupo impulsa la corriente en un sentido y el otro en el contrario, con una pausa entre ambos. El transformador la eleva a 220 V. La línea punteada es la onda de la red: la del UPS es una aproximación en escalones, suficiente para una PC.",
        "One group pushes the current one way, the other the opposite way, and in between they rest. The transformer raises that to 220 V. The dashed line is the wave of the mains: the one of the UPS is an approximation in steps, which is enough for a PC.",
      ),
    );
    keepRunning((seconds) => {
      if (held) return;
      slide.input.value = (ms + seconds * 8) % 40;
      slide.start();
    });
  },
  caps(box, controls, say) {
    const X = (ms) => 20 + (ms / 40) * 440,
      Y = (v) => 184 - v * 150,
      raw = (ms) => Math.abs(Math.sin((ms / 10) * Math.PI)),
      path = (at) =>
        Array.from(
          { length: 401 },
          (_, i) => `${i ? "L" : "M"}${X(i / 10).toFixed(1)} ${Y(at[i]).toFixed(1)}`,
        ).join(""),
      bumps = Array.from({ length: 401 }, (_, i) => raw(i / 10)),
      out = trail("", { class: "trace own" });
    box.append(
      sheetOfSvg(
        200,
        trail(`M20 ${Y(0)}H460`, { class: "level-line" }),
        trail(path(bumps), { class: "trace model" }),
        out,
      ),
    );
    // In the drawing: up by a leg and around the sheets. The more they keep, the more there is in them.
    const inside = [33, 19.5].map((x) =>
      through(
        [x - 1.9, 104, 246],
        [x - 1.9, 108.6, 246],
        ...Array.from({ length: 41 }, (_, i) => [
          x + Math.sin(i / 2.2) * 5.6,
          109.6 + i * 0.36,
          246 + Math.cos(i / 2.2) * 5.6,
        ]),
      ),
    );
    const slide = slideOne(
      L("Capacidad", "How much they keep"),
      { min: 0, max: 100, value: 35, say: (v) => (v ? `${v} %` : L("Nada", "Nothing")) },
      (v) => {
        const loses = v ? 0.1 * 0.955 ** v * 1.2 : 1;
        let level = 1;
        for (let i = 0; i < 200; i++) level = Math.max(raw(i / 10), level * (1 - loses)); // until it repeats itself
        const all = bumps.map((_, i) => (level = Math.max(raw(i / 10), level * (1 - loses)))),
          low = Math.min(...all);
        out.setAttribute("d", path(all));
        act.bits = v
          ? streams(
              ...inside.map((way) =>
                stream(way, { n: 3 + Math.round(v / 6), size: 3, pace: 0.12, tone: "battery" }),
              ),
            )
          : null;
        moved();
        say(
          !v
            ? L(
                "Sin capacitores la tensión cae a cero 100 veces por segundo: el microcontrolador se apagaría en cada una.",
                "Without capacitors the voltage falls to zero 100 times per second: the microcontroller would turn off in each one.",
              )
            : L(
                `Entre un pico y el siguiente, los capacitores sostienen la tensión: solo baja hasta el ${nf0.format(low * 100)} %. ${low > 0.85 ? "Con este valor la placa trabaja estable." : "Uno gastado almacena menos, y la tensión empieza a oscilar así."}`,
                `Between a peak and the next one they hold it: it only falls to ${nf0.format(low * 100)} %. ${low > 0.85 ? "With this the board works at ease." : "A worn one keeps less, and the voltage begins to shake like this."}`,
              ),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  chip(box, controls, say) {
    // What travels: the figures of the last answer, in their order.
    const FIELDS = [
      [(r) => r.input.toFixed(1), "input"],
      [(r) => r.fault.toFixed(1), "fault"],
      [(r) => r.output.toFixed(1), "output"],
      [(r) => String(r.load).padStart(3, "0"), "load"],
      [(r) => r.hertz.toFixed(1), "hertz"],
      [() => (S.now.volts ?? 0).toFixed(1), "volts"],
      [() => (S.now.temperature ?? 25).toFixed(1), "temperature"],
      [(r) => r.bits.toString(2).padStart(8, "0"), "state"],
    ];
    const line = el("div", { className: "answer" }, "(");
    let chosen = "input";
    // In the drawing: from some legs to the silicon, and out by others, each one in its turn.
    const wires = Array.from({ length: 20 }, (_, i) => {
      const [k, way] = [i % 10, i < 10 ? -1 : 1],
        z = 215.45 + k * 2.6,
        near = 226.6 + (k - 4.5) * 0.98,
        legs = [
          [49.5 + way * 6.6, 106, z],
          [49.5 + way * 6, 108.4, z],
          [49.5 + way * 5, 108.3, z],
          [49.5 + way * 4.2, 108.5, near],
          [49.5 + way * 3, 109.9, near],
          [49.5 + way * 2, 108.9, 223.9 + k * 0.6],
        ];
      return stream(through(...(i % 3 ? legs : legs.reverse())), {
        n: 1,
        size: 1.7,
        pace: 0.5 + (i % 4) * 0.13,
        tone: i % 3 ? "normal" : "battery",
      });
    });
    act.bits = streams(...wires);
    for (const [, key] of FIELDS) line.append(el("button", { type: "button", data: { field: key } }, "—"));
    box.append(line);
    const tell = () => {
      const fact = FACTS[chosen];
      for (const b of line.querySelectorAll("button"))
        b.setAttribute("aria-pressed", b.dataset.field === chosen);
      say(
        `${fact.name}: ${fact.value()}. ${fact.brief} ${fact.trust === "false" ? TRUST.false[1] : ""}`.trim(),
      );
    };
    onPick(line, "field", (key) => {
      chosen = key;
      tell();
    });
    const decides = el("p", { className: "note" });
    controls.append(decides);
    return () => {
      const r = fresh();
      line.querySelectorAll("button").forEach((b, i) => setText(b, r ? FIELDS[i][0](r) : "—"));
      const v = r?.input;
      setText(
        decides,
        !r
          ? ""
          : v < 50
            ? L("Mide 0 V y decide pasar a la batería.", "It measures 0 V and decides: to the battery.")
            : correction()
              ? L(`Mide ${v} V y decide corregir.`, `It measures ${v} V and decides: it has to be corrected.`)
              : L(
                  `Mide ${v} V, entre ${RAISES} y ${LOWERS}, y decide dejarla pasar.`,
                  `It measures ${v} V, it is between ${RAISES} and ${LOWERS}, and decides: let it through as it comes.`,
                ),
      );
      tell();
    };
  },
  buzzer(box, controls, say) {
    // Seconds of silence between beeps, and how long each one is.
    const RHYTHMS = {
      battery: [
        2,
        0.25,
        L(
          "Con batería: un tono cada 2 segundos al principio, y después uno por minuto. Hay tiempo para guardar.",
          "On battery: one every 2 seconds at first, and then one per minute. There is time to save.",
        ),
      ],
      low: [
        0.5,
        0.15,
        L(
          "Batería baja: dos tonos por segundo. Queda muy poco tiempo, y este aviso no se puede silenciar.",
          "Low battery: two per second. There is very little left, and this one cannot be silenced.",
        ),
      ],
      over: [
        0,
        1,
        L(
          "Sobrecarga: tono continuo. Hay que desconectar equipos de inmediato, porque se apaga en un minuto o en 3 segundos, según el exceso.",
          "Overload: without stopping. Unplug something now, because it turns off in a minute or in 3 seconds, depending on how far over you are.",
        ),
      ],
    };
    const X = (s) => 20 + (s / 8) * 440,
      beeps = svg("g", { class: "beeps" }),
      head = trail("M0 24V116", { class: "needle" });
    box.append(
      sheetOfSvg(
        140,
        beeps,
        head,
        word(20, 134, "0 s", { class: "small" }),
        word(460, 134, "8 s", { class: "small", "text-anchor": "end" }),
      ),
    );
    let at = 0,
      kind = "battery",
      sound = null;
    const isOn = (s) => {
      const [every, long] = RHYTHMS[kind];
      return !every || s % every < long;
    };
    const choice = pickOne(
      L("Situación", "What is going on"),
      [
        ["battery", L("En un corte", "In an outage")],
        ["low", L("Batería baja", "Low battery")],
        ["over", L("Sobrecarga", "Overload")],
      ],
      "battery",
      (id) => {
        kind = id;
        at = 0;
        const [every, long, told] = RHYTHMS[id];
        beeps.replaceChildren(
          ...(every
            ? Array.from({ length: Math.ceil(8 / every) }, (_, i) => [i * every, long])
            : [[0, 8]]
          ).map(([from, wide]) =>
            svg("rect", { x: X(from), y: 44, width: (wide / 8) * 440, height: 52, rx: 2 }),
          ),
        );
        say(told);
      },
    );
    const listen = el(
      "button",
      { type: "button", className: "plain", "aria-pressed": "false" },
      L("Escuchar", "Listen"),
    );
    listen.addEventListener("click", () => {
      if (sound) stopSound();
      else {
        const air = new AudioContext(),
          voice = air.createOscillator(),
          level = air.createGain();
        voice.type = "square";
        voice.frequency.value = 2700;
        level.gain.value = 0;
        voice.connect(level).connect(air.destination);
        voice.start();
        sound = { air, level };
        at = 0;
      }
      listen.setAttribute("aria-pressed", !!sound);
      setText(listen, sound ? L("Detener", "Quiet") : L("Escuchar", "Listen"));
    });
    const stopSound = () => {
      sound?.air.close();
      sound = null;
    };
    controls.append(choice, listen);
    choice.start();
    keepRunning((seconds) => {
      at = (at + seconds) % 8;
      head.setAttribute("transform", `translate(${X(at)} 0)`);
      head.classList.toggle("on", isOn(at));
      act.slides.disc = isOn(at) ? Math.sin(performance.now() / 14) : 0; // much slower than the real one
      sound?.level.gain.setTargetAtTime(isOn(at) ? 0.03 : 0, sound.air.currentTime, 0.004);
    });
    return { stop: stopSound };
  },
  bridge(box, controls, say) {
    // Each answer can be read for 0.4 s. They come one after another like this, in milliseconds.
    const X = (ms) => 20 + (ms / 8000) * 440,
      answers = [300, 2200, 2860, 4760, 5420, 7320],
      windows = answers.map((from) =>
        svg("rect", { x: X(from), y: 34, width: X(400) - X(0), height: 40, rx: 3, class: "window" }),
      ),
      looks = svg("g", { class: "looks" });
    box.append(
      sheetOfSvg(
        152,
        word(20, 22, L("Cada dato está disponible 0,4 s", "Each figure can be seen for 0.4 s"), {
          class: "small",
        }),
        trail("M20 74H460", { class: "level-line" }),
        windows,
        looks,
        word(20, 146, L("Cada consulta de la PC", "Each time the PC looks"), { class: "small" }),
      ),
    );
    // In the drawing: from the plug of behind to the chip, and from it to the cable.
    const route = through(
      [30, 110, 253],
      [23, 111, 258.4],
      [20, 114, 259.4],
      [24.4, 112, 258.4],
      [26, 119, 272],
      [30, 119.4, 276],
      [30, 119.4, 292],
    );
    const slide = slideOne(
      L("La PC consulta cada", "The PC looks every"),
      { min: 100, max: 2000, step: 50, value: 200, say: (v) => `${nf1.format(v / 1000)} s` },
      (every) => {
        act.bits = stream(route, { n: 7, size: 3.4, pace: Math.min(80 / every, 0.6), tone: "normal" });
        moved();
        const all = Array.from({ length: Math.floor(8000 / every) + 1 }, (_, i) => i * every),
          seen = answers.map((from) => all.some((t) => t >= from && t < from + 400));
        looks.replaceChildren(...all.map((t) => trail(`M${X(t)} 92V120`)));
        windows.forEach((one, i) => one.classList.toggle("lost", !seen[i]));
        const lost = seen.filter((one) => !one).length;
        say(
          lost
            ? L(
                `Se pierden ${lost} de ${answers.length}. Es lo que ocurre con los programas que consultan con poca frecuencia.`,
                `${lost} of ${answers.length} are lost. It is what happens to the programs that ask every now and then.`,
              )
            : every === 200
              ? L(
                  "Así consulta VoltScope, 5 veces por segundo: no se pierde ninguna.",
                  "This is how VoltScope looks, 5 times per second: it misses none.",
                )
              : L("No se pierde ninguna.", "None is lost."),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  board(box, controls, say) {
    const block = (key, x, y, name, wide = 92) => {
      const link = svg(
        "a",
        { href: `#/ahora/${key}`, class: "block", "data-block": key },
        svg("rect", { x, y, width: wide, height: 34, rx: 5 }),
        word(x + wide / 2, y + 22, name, { "text-anchor": "middle" }),
      );
      return link;
    };
    const paths = {
      straight: "M10 47H76M168 47H470",
      raised: "M10 47H76M122 64V103H166M290 103H330V47H470",
      charge: "M122 64V178H176",
      cut: "M268 178H314M364 161V103H290M330 103V47H470",
    };
    const lines = Object.entries(paths).map(([name, d]) => trail(d, { class: "wire", "data-way": name }));
    box.append(
      sheetOfSvg(
        212,
        lines,
        word(10, 34, L("Red", "Mains"), { class: "small" }),
        word(470, 34, L("Los equipos", "Your devices"), { class: "small", "text-anchor": "end" }),
        block("relays", 76, 30, L("Relés", "Relays")),
        block("transformer", 166, 86, L("Transformador", "Transformer"), 124),
        block("battery", 176, 161, L("Batería", "Battery")),
        block("mosfets", 314, 161, L("Transistores", "Transistors"), 100),
      ),
    );
    // In the drawing, over the copper: from where each one comes to where it goes.
    const [IN, OUT, COPPER, BAT] = [
      [80, 114, 210],
      [80, 114, 190],
      [66, 108, 206],
      [36, 108, 186],
    ];
    const over = {
      straight: [IN, [74, 108, 207], COPPER, [66, 108, 186], [74, 108, 184], OUT],
      raised: [IN, [74, 108, 207], COPPER, [56, 108, 230], [66, 108, 262], [78, 108, 230], OUT],
      charge: [COPPER, [48, 108, 207], [31, 108, 206], [31, 108, 184], BAT],
      cut: [BAT, [31, 108, 190], [18, 112, 208], [31, 108, 214], [56, 108, 232], [78, 108, 230], OUT],
    };
    const WAYS = {
      mains: [
        ["straight", "charge"],
        L(
          "La red pasa de forma directa por los relés y, al mismo tiempo, carga la batería.",
          "The mains go straight through the relays, and charge the battery on the way.",
        ),
      ],
      raised: [
        ["raised", "charge"],
        L(
          "Los relés la envían por el transformador, que le suma un escalón.",
          "The relays send it through the transformer, which adds a step.",
        ),
      ],
      cut: [
        ["cut"],
        L(
          "Los relés se separan de la red. La batería alimenta los transistores, y el transformador eleva la tensión a 220 V.",
          "The relays let go of the mains. The battery feeds the transistors, and the transformer takes that to 220 V.",
        ),
      ],
    };
    const choice = pickOne(
      L("Situación", "What is going on"),
      [
        ["mains", L("Con red eléctrica", "With power")],
        ["raised", L("Tensión baja", "Low voltage")],
        ["cut", L("En un corte", "In an outage")],
      ],
      isOpen("outage") ? "cut" : correction() ? "raised" : "mains",
      (id) => {
        const [ways, told] = WAYS[id];
        const toneOf = (way) =>
          id === "cut" || way === "charge" ? "battery" : id === "raised" ? "low" : "normal";
        for (const line of lines) {
          line.classList.toggle("off", !ways.includes(line.dataset.way));
          line.dataset.tone = toneOf(line.dataset.way);
        }
        act.bits = streams(
          ...ways.map((way) =>
            stream(through(...over[way]), { n: 10, size: 6, pace: 0.2, tone: toneOf(way) }),
          ),
        );
        moved();
        say(told);
      },
    );
    controls.append(choice);
    choice.start();
  },
};
/** A line that draws itself again from its beginning. */
function redrawTrace(line) {
  line.classList.remove("draws");
  void line.getBoundingClientRect();
  line.classList.add("draws");
}
