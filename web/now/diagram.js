/* ---------- the circuit, live ---------- */
// The same that the drawing in three dimensions shows, as it would be on a plan: where the electricity goes through, with
// the figures of now. It is also what is seen where the other one cannot be drawn.
/** Where each thing goes, on a wide window and on a narrow one. The names go over it, under it or beside it. */
const PLANS = {
  wide: {
    size: [1200, 490],
    at: {
      wall: [80, 170, "over"],
      fuse: [255, 170, "over"],
      relays: [470, 170, "over"],
      transformer: [690, 170, "over"],
      outlets: [1090, 170, "over"],
      surge: [350, 372, "under"],
      battery: [500, 372, "under"],
      mosfets: [690, 372, "under"],
      chip: [880, 372, "under"],
      bridge: [1090, 372, "under"],
    },
    wires: {
      mains: "M122 170H428",
      surge: "M350 170V330",
      through: "M512 170H648",
      out: "M732 170H1048",
      inverter: "M690 212V330",
      battery: "M542 372H648",
      reads: "M880 170V330",
      usb: "M922 372H1048",
    },
    dots: [
      [350, 170],
      [880, 170],
    ],
  },
  tall: {
    size: [440, 930],
    at: {
      wall: [60, 60, "beside"],
      fuse: [60, 180, "beside"],
      relays: [60, 330, "beside"],
      transformer: [60, 470, "above"],
      outlets: [60, 690, "beside"],
      surge: [275, 250, "beside"],
      mosfets: [275, 496, "beside"],
      battery: [275, 626, "beside"],
      chip: [60, 820, "above"],
      bridge: [275, 846, "beside"],
    },
    wires: {
      mains: "M60 102V288",
      surge: "M60 250H233",
      through: "M60 372V428",
      out: "M60 512V648",
      inverter: "M102 496H233",
      battery: "M275 538V584",
      reads: "M60 732V778",
      usb: "M102 846H233",
    },
    dots: [[60, 250]],
  },
};
/** How each thing is drawn on a plan, around its middle. */
const PLAN_SIGNS = {
  wall: () => [svg("circle", { r: 24 }), svg("path", { d: "M-14 0C-9 -15 -5 -15 0 0S9 15 14 0" })],
  fuse: () => [svg("rect", { x: -22, y: -9, width: 44, height: 18, rx: 3 }), svg("path", { d: "M-30 0H30" })],
  relays: () => [
    svg("path", { d: "M-32 0H-22M22 0H32M0 13V5" }),
    svg("path", { class: "blade", d: "M-19 0H19" }),
    svg("circle", { cx: -20, cy: 0, r: 3 }),
    svg("circle", { cx: 20, cy: 0, r: 3 }),
    svg("rect", { x: -10, y: 13, width: 20, height: 11, rx: 2 }),
  ],
  // One winding with three taps: which one the output is taken from is the step.
  transformer: () => [
    svg("path", { d: "M-10 -26c13 0 13 13 0 13c13 0 13 13 0 13c13 0 13 13 0 13c13 0 13 13 0 13M-20 -26V26" }),
    svg("path", { d: "M8 -18H14M8 0H14M8 18H14" }),
    svg("path", { class: "tap", d: "M32 0H25L17 0" }),
  ],
  outlets: () => [-24, 0, 24].map((x) => svg("g", { transform: `translate(${x})` }, socketSign(9))),
  surge: () => [socketSign(17)],
  battery: () => [svg("path", { d: "M-30 0H-9M9 0H30M-9 -18V18M-3 -9V9M3 -18V18M9 -9V9" })],
  mosfets: () => [
    svg("rect", { x: -26, y: -22, width: 52, height: 44, rx: 3 }),
    svg("path", { d: "M-26 22L26 -22M-19 -12H-5M-19 -7H-5M4 11c3 -7 5 -7 7.500 0s5 7 7.500 0" }),
  ],
  chip: () => [
    svg("rect", { x: -15, y: -15, width: 30, height: 30, rx: 3 }),
    svg("path", {
      d: "M-8 -15V-23M0 -15V-23M8 -15V-23M-8 15V23M0 15V23M8 15V23M-15 -8H-23M-15 0H-23M-15 8H-23M15 -8H23M15 0H23M15 8H23",
    }),
  ],
  bridge: () => [
    svg("rect", { x: -25, y: -20, width: 50, height: 32, rx: 3 }),
    svg("path", { d: "M0 12V21M-13 21H13" }),
  ],
};
/** The outlets of Argentina: two slanted slots and the earth. */
function socketSign(r) {
  const k = r / 17;
  return svg(
    "g",
    { transform: `scale(${k})`, "stroke-width": 2.2 / k },
    svg("rect", { x: -17, y: -17, width: 34, height: 34, rx: 8 }),
    svg("path", { d: "M-5 -8L-9 0M5 -8L9 0M0 5V11" }),
  );
}
const PLAN_NAMES = {
  wall: L("Red eléctrica", "Mains"),
  fuse: L("Fusible", "Fuse"),
  relays: L("Relés", "Relays"),
  transformer: L("Transformador", "Transformer"),
  outlets: L("Tomas con batería", "Outlets with battery"),
  surge: L("Toma sin batería", "Outlet without battery"),
  battery: L("Batería", "Battery"),
  mosfets: L("Inversor", "Inverter"),
  chip: L("Controlador", "Controller"),
  bridge: remote ? L("La PC", "The PC") : L("Esta PC", "This PC"),
};
/** What each wire carries now, by its name: its colour, and whether it goes backwards. The ones that are not here carry nothing. */
function wiresNow() {
  const r = fresh();
  if (!r) return {};
  const outage = !!isOpen("outage"),
    on = r.output >= 50,
    comes = zoneOf(r.input),
    goes = outage ? "battery" : zoneOf(r.output),
    data = { reads: { tone: "ink" }, usb: { tone: "ink" } };
  if (outage)
    return on
      ? {
          battery: { tone: "battery" },
          inverter: { tone: "battery", back: true },
          out: { tone: goes },
          ...data,
        }
      : {};
  return {
    mains: { tone: comes },
    surge: { tone: comes },
    through: { tone: comes },
    ...(on ? { out: { tone: goes } } : {}),
    inverter: { tone: "battery", slow: true },
    battery: { tone: "battery", back: true, slow: true },
    ...data,
  };
}
/** What each thing says under its name: the figure, and something else. */
function planTold() {
  const r = fresh(),
    none = Object.fromEntries(Object.keys(PLAN_NAMES).map((key) => [key, ["—", ""]]));
  if (!r) return { ...none, bridge: [L("Sin datos", "No data"), "USB"] };
  const outage = !!isOpen("outage"),
    on = r.output >= 50,
    by = correction(),
    watts = wattsNow(),
    names = outletNames();
  return {
    wall: [fmtV(r.input), outage ? "" : `${nf1.format(r.hertz)} Hz`],
    fuse: [L("Rearmable", "Resettable"), ""],
    relays: [
      outage
        ? L("Abiertos", "Open")
        : by
          ? by > 0
            ? L("Elevación", "Raising")
            : L("Reducción", "Lowering")
          : L("Paso directo", "Straight"),
      "",
    ],
    transformer: [
      by ? `${signed(by)} V` : outage && on ? L("En trabajo", "Working") : L("En reposo", "At rest"),
      by ? `× ${number(2).format(r.output / r.input)}` : "",
    ],
    outlets: [
      fmtV(r.output),
      on && watts ? `≈ ${fmtW(watts[1])}, ${nf1.format(watts[1] / r.output / USUAL_FACTOR)} A` : "",
    ],
    surge: [outage ? L("Sin tensión", "No voltage") : L("Con tensión", "Live"), names[0]],
    battery: [
      fmtV1(S.now.volts),
      outage ? (on ? L("En descarga", "Discharging") : L("Agotada", "Empty")) : L("En carga", "On charge"),
    ],
    mosfets: [outage && on ? L("Genera 220 V", "Makes 220 V") : outage ? "—" : L("En espera", "Waiting"), ""],
    chip: [L("Midiendo", "Measuring"), ""],
    bridge: [L("Conectada", "Connected"), "USB"],
  };
}
/** Draws it whole for that window. */
function buildPlan(name) {
  const { size, at, wires, dots } = PLANS[name],
    PLACES = {
      over: [0, [-82, -62, -106], "middle"],
      under: [0, [64, 85, 105], "middle"],
      beside: [54, [-13, 7, 25], "start"],
      above: [54, [-27, -7, 11], "start"], // its wire goes under the text
    };
  $("diagram").setAttribute("viewBox", `0 0 ${size.join(" ")}`);
  $("diagram").dataset.plan = name;
  $("diagram").replaceChildren(
    ...Object.entries(wires).map(([key, d]) =>
      svg("g", { class: "wire", "data-wire": key }, svg("path", { d }), svg("path", { class: "flow", d })),
    ),
    ...dots.map(([cx, cy]) => svg("circle", { class: "joint", cx, cy, r: 5 })),
    ...Object.entries(at).map(([key, [x, y, side]]) => {
      const [dx, [name, value, more], anchor] = PLACES[side],
        text = (dy, kind, said = "") =>
          svg("text", { class: kind, x: dx, y: dy, "text-anchor": anchor }, said),
        opens = PARTS[key] && scene.drawing;
      return svg(
        "a",
        {
          class: "node",
          "data-node": key,
          ...(opens
            ? { href: `#/ahora/${key}` }
            : { "data-fact": factOf(key), tabindex: "0", role: "button" }),
          transform: `translate(${x} ${y})`,
        },
        svg("rect", { class: "node-box", x: -42, y: -42, width: 84, height: 84, rx: 12 }),
        svg("g", { class: "sign" }, PLAN_SIGNS[key]()),
        text(name, "node-name", PLAN_NAMES[key]),
        text(value, "node-value"),
        text(more, "node-more"),
      );
    }),
  );
}
function renderDiagram() {
  if ($("diagram").hidden) return;
  const name = narrow.matches ? "tall" : "wide",
    box = $("diagram");
  if (box.dataset.plan !== name) buildPlan(name);
  const on = wiresNow(),
    told = planTold(),
    by = correction();
  box.dataset.step = isOpen("outage") ? "open" : by ? (by > 0 ? "up" : "down") : "same";
  box.style.setProperty("--pace", `${(0.9 / hurry()).toFixed(2)}s`);
  for (const wire of box.querySelectorAll(".wire")) {
    const { tone, back, slow } = on[wire.dataset.wire] ?? {};
    wire.toggleAttribute("data-on", !!tone);
    wire.toggleAttribute("data-back", !!back);
    wire.toggleAttribute("data-slow", !!slow);
    if (tone) wire.style.setProperty("--tone", `var(--${tone})`);
  }
  for (const node of box.querySelectorAll(".node")) {
    const [value, more] = told[node.dataset.node];
    setText(node.querySelector(".node-value"), value);
    setText(node.querySelector(".node-more"), more);
  }
}
narrow.addEventListener("change", () => {
  if (S.config) renderDiagram();
});
// It is opened as a link, but it is not one: the keyboard has to press it too.
$("diagram").addEventListener("keydown", (e) => {
  const key = e.target.closest("[data-fact]")?.dataset.fact;
  if (key && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    openFact(key);
  }
});
