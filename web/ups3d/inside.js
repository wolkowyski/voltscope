/**
 * What the UPS has inside, in the same millimetres as the rest of it (ups.js). Only the kind of parts and their size are
 * real, not their exact place.
 *
 * Each part has what is seen of it (`cover`) and what it has within (`within`). `slides`: what moves while its page
 * shows how it works, by its name and how far it goes.
 */
const Inside = (() => {
  const { times, rounded, angular, Solid } = Solids;
  const inside = true;
  const BOARD = 105.8; // its top
  const STEEL = "#6d7679",
    TIN = "#c9cece",
    BRASS = "#c9a24a",
    COPPER = "#b8672f",
    NYLON = "#d9dcd6",
    COIL = "#5f6a70";

  /** A text that lies on something, read from its side: `x` and `z` are its middle. */
  const flat = (x, y, z, wide, tall) => [
    [x - tall / 2, y, z - wide / 2],
    [x - tall / 2, y, z + wide / 2],
    [x + tall / 2, y, z + wide / 2],
    [x + tall / 2, y, z - wide / 2],
  ];
  /** A text on a wall that looks at the left. */
  const onLeft = (x, [a, b], [low, high]) => [
    [x, low, a],
    [x, low, b],
    [x, high, b],
    [x, high, a],
  ];
  /** The head of a screw that looks along an axis, with its washer. `way`: towards where. */
  function screw(solid, [x, y, z], axis, way, r) {
    const at = (up) => [x, y, z].map((v, i) => (i === axis ? v + (way > 0 ? up : -up) : v)),
      put = (up, radius, tall, sides) =>
        solid.round(at(way > 0 ? up : up + tall), axis, radius, tall, 0, sides);
    solid.look(TIN, 0.92);
    put(0, r * 1.45, r * 0.22, 32);
    solid.look("#aeb6b7", 0.95);
    put(r * 0.22, r, r * 0.6, 6);
    solid.look("#2a3032", 0.4);
    put(r * 0.82, r * 0.42, 0.04, 6);
  }

  /* ---------- the battery ---------- */
  function batteryOf(put, say) {
    const more = { inside, rides: "battery", cover: true },
      battery = new Solid()
        .look("#262c2f", 0.42)
        .box(17.5, 6, 22, 65, 86, 151, 2.5)
        .look("#1f2427", 0.45)
        .box(16.8, 91, 21.3, 66.4, 7, 152.4, 2)
        .look("#0b0e0f", 0.2)
        .box(17, 90.2, 21.7, 66, 0.9, 151.6, 0.1) // where the lid is glued
        // The plate that hides the valves, with the slots where the gas would come out.
        .look("#0f1314", 0.25)
        .box(32.4, 97.4, 29.4, 35.2, 0.75, 117.2, 0.1)
        .look("#252b2e", 0.42)
        .box(33, 97.6, 30, 34, 1.3, 116, 0.6);
    for (const k of times(6, (i) => i))
      for (const x of [32.9, 65.9])
        battery.look("#0b0e0f", 0.2).box(x, 98, 38 + k * 18.8, 1.3, 0.95, 4.4, 0.1);
    // The notches to take it out with two fingers.
    battery.look("#0d1112", 0.3);
    for (const x of [16.75, 82.95]) battery.box(x, 83, 78, 0.3, 5, 34, 0.1);
    // The ribs that keep its sides stiff.
    battery.look("#22282b", 0.42);
    for (const x of [17, 81.8])
      for (const z of [27, 33, 156, 162, 168]) battery.box(x, 10, z, 1.2, 78, 2.2, 0.4);
    for (const x of times(5, (i) => 26 + i * 11))
      battery.box(x, 10, 21.4, 3, 78, 1.2, 0.4).box(x, 10, 172.4, 3, 78, 1.2, 0.4);
    for (const [x, color] of [
      [24, "#b3271f"],
      [66, "#15181a"],
    ]) {
      // Its blade in its step, the clip that holds on to it and the sleeve of the wire.
      battery.look("#101415", 0.4).box(x - 1.4, 97.4, 151.4, 12.8, 1.5, 14, 0.5);
      battery
        .look(TIN, 0.95)
        .box(x + 1.9, 98.6, 158.3, 6.3, 7.8, 0.8, 0.15)
        .box(x + 1.4, 100.4, 157, 7.2, 3.6, 3.4, 0.5);
      battery.look(color, 0.45).turned([x + 5, 103, 158.6], 1, [
        [3.4, 0],
        [3.6, 0.6],
        [3.6, 3],
        [2.7, 4.4],
        [2.5, 6.4],
        [0, 6.4],
      ]);
    }
    battery.look("#d9dcd7", 0.25).box(17.1, 28, 42, 0.5, 46, 112, 0.2).box(82.4, 28, 42, 0.5, 46, 112, 0.2);
    battery.look("#b01637", 0.3).box(17, 66, 42, 0.5, 8, 112, 0.2).box(82.5, 66, 42, 0.5, 8, 112, 0.2);
    battery
      .look("#23292b", 0.3)
      .box(17.05, 37.4, 48, 0.5, 0.35, 100, 0)
      .box(82.45, 37.4, 48, 0.5, 0.35, 100, 0);
    put("battery", battery, { ...more, tinted: true, pin: [17.5, 84, 62] });
    for (const [x, a, b] of [
      [16.9, 48, 148],
      [83.1, 148, 48],
    ]) {
      const side = (low, high, from = a, to = b) => onLeft(x, [from, to], [low, high]);
      say("12 V  7 Ah", side(41, 63), { ...more, ink: 0.92, weight: 700, dye: ["#23292b"] });
      say(
        L("PLOMO-ÁCIDO SELLADA  VRLA  RECICLAR", "SEALED LEAD-ACID  VRLA  RECYCLE"),
        side(33.4, 36.8, a, a + (b - a) * 0.72),
        { ...more, ink: 0.85, dye: ["#23292b"] },
      );
      say(
        L("EN ESPERA 13,5 A 13,8 V   CÍCLICO 14,4 A 15 V", "STANDBY 13.5 TO 13.8 V   CYCLIC 14.4 TO 15 V"),
        side(29.4, 32.4, a, a + (b - a) * 0.72),
        { ...more, ink: 0.7, dye: ["#23292b"] },
      );
      say("Pb", side(29.6, 36.4, b - (b - a) * 0.13, b), {
        ...more,
        ink: 0.85,
        weight: 800,
        dye: ["#23292b"],
      });
      say(L("BATERÍA", "BATTERY"), side(67, 73), { ...more, ink: 0.95, weight: 700 });
    }
    for (const [text, x] of [
      ["+", 29],
      ["−", 71],
    ])
      say(text, flat(x, 98.3, 147.4, 7, 7), { ...more, ink: 0.85, weight: 700 });

    // Six cells in a row. In each one, plates of lead one beside the other, soaked glass between them, and a bar that joins
    // the ones of each side.
    const cells = new Solid(),
      LEAD = "#7f898c",
      RUST = "#5d3322";
    for (const k of times(6, (i) => i)) {
      const from = 24.4 + k * 24.6,
        [plus, minus] = k % 2 ? [26, 66] : [66, 26];
      for (const i of times(9, (n) => n)) {
        const z = from + i * 2.5,
          rust = i % 2;
        cells.look(rust ? RUST : LEAD, rust ? 0.2 : 0.62).box(20.4, 11, z, 59.2, 68, 1.45, 0.25);
        // Its ear, up to the bar of its side.
        cells.look(LEAD, 0.8).box((rust ? plus : minus) + 0.6, 78.6, z + 0.1, 6.8, 5.6, 1.25, 0.1);
        if (i < 8) cells.look("#dfe2dc", 0.12).box(21, 9.6, z + 1.5, 58, 71, 0.9, 0);
      }
      cells.look("#8d979a", 0.85);
      for (const x of [plus, minus]) cells.box(x, 83.4, from - 0.2, 8, 3.4, 21.8, 0.9);
      // The wall between two cells, and the bridge that goes over it.
      if (k < 5)
        cells
          .look("#30373b", 0.35)
          .box(18.8, 8, from + 22.6, 62.4, 74, 1.1, 0.2)
          .look("#8d979a", 0.85)
          .box(minus + 0.8, 84.6, from + 18.4, 6.4, 4.6, 10.2, 1.4);
      // Its valve: a cap of rubber that lets out the gas if the charger goes too far.
      cells
        .look("#3a4246", 0.35)
        .turned([50, 86.4, from + 10.6], 1, [
          [5.2, 0],
          [5.2, 4.4],
          [4.4, 5],
        ])
        .look("#141819", 0.3)
        .turned([50, 89.4, from + 10.6], 1, [
          [6.2, 0],
          [6.2, 3.4],
          [5.7, 4.2],
          [2, 4.4],
          [0, 4.4],
        ]);
    }
    // From the first cell to its terminal, at the other end, and from the last one, which has its own just over it.
    cells
      .look("#8d979a", 0.85)
      .box(66.8, 85, 24.6, 6.4, 5.6, 6, 1)
      .box(20.6, 88.6, 25, 52.6, 2, 4.4, 0.8)
      .box(20.6, 88.6, 25, 3.4, 2, 136, 0.8)
      .box(20.6, 88.6, 156, 11, 2, 5, 0.8)
      .box(66.8, 85, 152, 6.4, 6, 10, 1);
    put(null, cells, { inside, rides: "battery", within: "battery" });
    // One of each, out of the cell: the grid with its paste, the glass and the other plate.
    const OUT = 148.6 + 6;
    const [plate, glass, other] = [new Solid(), new Solid(), new Solid()];
    plate.look("#939da0", 0.85);
    for (const [x, w] of [
      [21, 2.2],
      [76.8, 2.2],
    ])
      plate.box(x, 12, OUT, w, 66, 1.5, 0.3);
    for (const y of [12, 75.6]) plate.box(21, y, OUT, 58, 2.4, 1.5, 0.3);
    for (const i of times(9, (n) => n)) plate.box(27 + i * 5.4, 13, OUT + 0.3, 0.7, 64, 0.9, 0);
    for (const i of times(15, (n) => n)) plate.box(22, 17 + i * 3.9, OUT + 0.4, 56, 0.7, 0.7, 0);
    plate.box(66.6, 77, OUT, 6.8, 7, 1.5, 0.3);
    // The paste is only halfway: under it, the bare grid.
    plate.look(RUST, 0.15).box(23, 14, OUT + 0.25, 54, 33, 1, 0.3);
    glass.look("#e3e6e0", 0.1).box(20.6, 10, OUT + 5, 58.8, 71, 1.2, 0.4);
    other
      .look(LEAD, 0.62)
      .box(21, 12, OUT + 10, 58, 66, 1.5, 0.3)
      .box(26.6, 77, OUT + 10, 6.8, 7, 1.5, 0.3);
    for (const [solid, up, out] of [
      [plate, 66, 8],
      [glass, 44, 12],
      [other, 22, 16],
    ])
      put(null, solid, { inside, rides: "battery", within: "battery", slides: { open: [0, up, out] } });
  }

  /* ---------- the transformer ---------- */
  /** What goes around the leg of iron, seen from above: how far it goes to each side. */
  const AROUND = (x, z, r) => rounded(50 - x, 214 - z, 2 * x, 2 * z, r, 7);
  /** Plates of steel in the shape of an E, closed with an I, and the two wires around the leg in the middle. */
  function transformerOf(put, say) {
    const more = { inside, rides: "transformer", cover: true },
      iron = new Solid(),
      strap = new Solid();
    for (const k of times(46, (i) => i)) {
      const z = 193 + k * 0.913,
        off = (k % 2) * 0.16;
      iron.look(["#5b666b", "#677277", "#525d62"][k % 3], 0.72);
      iron
        .box(18 + off, 9, z, 10.8, 54, 0.88, 0)
        .box(71.2 + off, 9, z, 10.8, 54, 0.88, 0)
        .box(28.8, 9 + off / 2, z, 42.4, 10.8, 0.88, 0)
        .box(28.8, 52.2 - off / 2, z, 42.4, 10.8, 0.88, 0);
    }
    // Where the E meets the I.
    iron.look("#20272a", 0.3);
    for (const z of [192.94, 235.02]) for (const x of [18, 71.2]) iron.box(x, 52.1, z, 10.8, 0.25, 0.06, 0);
    put("transformer", iron, { ...more, tinted: true, pin: [18, 40, 214], veil: 0.1 }); // so many plates would be a fog
    // The strap that holds everything, its feet and the four bolts.
    strap
      .look("#aab3b4", 0.86)
      .box(16.2, 4.6, 205, 2, 60.6, 18, 0.5)
      .box(81.8, 4.6, 205, 2, 60.6, 18, 0.5)
      .box(16.2, 63.2, 205, 67.6, 2, 18, 0.5)
      .box(5.4, 4.5, 205, 12, 1.9, 18, 0.5)
      .box(82.6, 4.5, 205, 12, 1.9, 18, 0.5);
    for (const x of [10.6, 89.4]) screw(strap, [x, 6.4, 214], 1, 1, 2.8);
    for (const x of [23.4, 76.6])
      for (const y of [14.4, 57.6]) {
        screw(strap, [x, y, 193], 2, -1, 2.5);
        screw(strap, [x, y, 235.1], 2, 1, 2.5);
      }
    put(null, strap, more);

    // The spool of nylon, the last turns of the thin wire and the tape over them.
    const spool = new Solid()
      .look(NYLON, 0.35)
      .standing(AROUND(21, 32.4, 5), 20, 21.4, 0.5)
      .standing(AROUND(21, 32.4, 5), 50.6, 52, 0.5)
      .look("#c07b3c", 0.84)
      .wound(AROUND(19.8, 30.2, 7), 21.4, 50.6, 27, 0.54);
    spool.look("#d6b13c", 0.4);
    for (const z of [182.7, 244.5]) spool.box(40, 21.6, z, 20, 28.8, 0.8, 0.2);
    // The ends of its wires, each one in its sleeve, up to the strip where the others are soldered.
    for (const [k, color] of [
      [0, "#8a5a34"],
      [1, "#e4e6e1"],
      [2, "#b7352d"],
      [3, "#15181a"],
    ]) {
      const x = 41.6 + k * 5.6;
      const from = [x, 47, 244.6];
      spool.look(color, 0.4).hose([[from, [x, 53, 250], [x, 57, 245], [x, 60.5, 237.4]]], 0.95, 12, 14);
    }
    spool.look("#6b4a2c", 0.3).box(38, 57.5, 235.2, 24, 9, 1.6, 0.3);
    for (const k of times(4, (i) => i))
      spool
        .look(TIN, 0.95)
        .box(40.4 + k * 5.6, 60, 236.6, 2.4, 9, 0.8, 0.2)
        .look("#dfe4e4", 0.9)
        .turned([41.6 + k * 5.6, 61, 237.2], 2, [
          [1.5, 0],
          [1.2, 0.8],
          [0, 1.2],
        ]);
    put(null, spool, { ...more });
    say("12 / 220 V", onLeft(16.1, [207, 221], [26, 32]), {
      ...more,
      ink: 0.85,
      weight: 700,
      dye: ["#1d2325"],
    });
    // Read from its front.
    const tape = (low, high) => [
      [58.6, low, 182.6],
      [41.4, low, 182.6],
      [41.4, high, 182.6],
      [58.6, high, 182.6],
    ];
    say(L("AISLACIÓN", "INSULATION"), tape(40, 43.4), { ...more, ink: 0.75, dye: ["#3a2a08"] });
    say("130 °C", tape(33, 38), { ...more, ink: 0.85, weight: 700, dye: ["#3a2a08"] });

    // Within: the leg, few turns of a thick wire, paper, and many of a thin one that is cut halfway to see what is under.
    const wound = new Solid();
    for (const k of times(42, (i) => i))
      wound.look(k % 2 ? "#7d888c" : "#6b767a", 0.75).box(39.6, 10, 193 + k, 20.8, 52, 0.94, 0);
    wound.look(NYLON, 0.3).wound(AROUND(11.3, 21.9, 1.5), 20.4, 52);
    for (const k of times(5, (i) => i))
      wound.look("#c77a3f", 0.88).wound(AROUND(12, 22.6, 5), 26.2 + k * 5.2, 30.6 + k * 5.2, 1, 3);
    wound.look("#d9b850", 0.25).wound(AROUND(15.8, 26.4, 6), 20.8, 40);
    put(null, wound, { inside, rides: "transformer", within: "transformer" });
    const thin = new Solid().look("#d58a40", 0.88).wound(AROUND(16.6, 27.2, 6), 21, 37, 20, 0.42);
    put(null, thin, { inside, rides: "transformer", within: "transformer" });
  }

  /* ---------- the main board and what is on it ---------- */
  const RELAYS = [
    [44, 186],
    [61, 186],
    [61, 208],
  ];
  /** A thing with two soldered ends, as small as a grain of rice, that lies along an axis. */
  function grain(solid, [x, y, z], color, along = 0, size = 1) {
    const [l, w, h] = [2.6 * size, 1.4 * size, 0.7 * size],
      box = (from, long, r) =>
        along ? solid.box(x, y, z + from, w, h, long, r) : solid.box(x + from, y, z, long, h, w, r);
    solid.look(TIN, 0.75);
    box(-0.5 * size, 0.7 * size, 0.08);
    box(l - 0.2 * size, 0.7 * size, 0.08);
    solid.look(color, 0.35);
    box(0, l, 0.06);
  }
  function boardOf(put, say) {
    const onBoard = { inside, rides: "board" },
      board = new Solid().look("#0d3f2d", 0.5).box(12, 104, 176, 76, 1.8, 92, 0.3);
    // Its lines of copper under the paint, the wide ones that carry the current with tin on top, and drops of solder.
    board.look("#14593f", 0.55);
    const lines = [
      [16, 236, 60, 1],
      [40, 180, 1, 54],
      [78, 180, 1, 80],
      [16, 262, 40, 1],
      [58, 212, 1, 48],
      [30, 212, 28, 0.8],
      [30, 209.6, 28, 0.8],
      [62, 230, 22, 0.8],
      [62, 232.4, 22, 0.8],
      [36, 236, 0.8, 26],
      [84, 222, 0.8, 40],
      ...times(7, (i) => [28 + i * 1.6, 214 + i * 1.4, 0.6, 30 - i * 3]),
      ...times(6, (i) => [28 + i * 1.6, 214 + i * 1.4, 15 - i * 1.6, 0.6]),
      ...times(5, (i) => [56, 217 + i * 2.6, 10 + i * 2, 0.6]),
    ];
    for (const [x, z, w, d] of lines) board.box(x, BOARD - 0.1, z, w, 0.22, d, 0);
    board.look("#b9c1c0", 0.72);
    for (const [x, z, w, d] of [
      [44, 206, 34, 1.8],
      [30, 180, 3.4, 30],
      [55.6, 180, 3, 5],
      [77, 200, 7, 5],
    ])
      board.box(x, BOARD - 0.1, z, w, 0.45, d, 0.15);
    for (const [x, z] of times(34, (i) => [16 + ((i * 29) % 70), 180 + ((i * 47) % 84)]))
      board.look("#d5dad8", 0.85).turned([x, BOARD - 0.05, z], 1, [
        [1, 0],
        [0.7, 0.35],
        [0.25, 0.7],
        [0, 0.75],
      ]);
    // Where it is screwed on.
    for (const x of [15.5, 84.5])
      for (const z of [179.5, 264.5]) {
        board.look(BRASS, 0.9).round([x, BOARD - 0.05, z], 1, 3.4, 0.16);
        screw(board, [x, BOARD + 0.1, z], 1, 1, 2);
      }
    // Resistors with their rings, and two diodes.
    const across = (x, z, color, rings, radius = 1.3) => {
      board.look(TIN, 0.9).round([x - 6.4, BOARD + radius, z], 0, 0.35, 12.8, 0, 12);
      for (const end of [x - 6.4, x + 6]) board.round([end, BOARD - 1, z], 1, 0.35, radius + 1.3, 0, 12);
      board.look(color, 0.4).turned([x - 3.8, BOARD + radius, z], 0, [
        [0.4, 0],
        [radius * 1.08, 0.5],
        [radius * 1.08, 1.8],
        [radius * 0.9, 2.3],
        [radius * 0.9, 5.3],
        [radius * 1.08, 5.8],
        [radius * 1.08, 7.1],
        [0.4, 7.6],
      ]);
      rings.forEach((ring, i) =>
        board
          .look(ring, 0.4)
          .round([x - 2.8 + i * 1.8, BOARD + radius, z], 0, radius * (i % 3 ? 0.95 : 1.12), 0.8, 0, 28),
      );
    };
    for (const [z, rings] of [
      [215, ["#7a4a20", "#111111", "#c23b32", "#c79a3a"]],
      [220, ["#c23b32", "#c23b32", "#7a4a20", "#c79a3a"]],
      [225, ["#d8b84e", "#7a3f8f", "#c23b32", "#c79a3a"]],
      [230, ["#7a4a20", "#1f7a4d", "#d8792f", "#c79a3a"]],
    ])
      across(34, z, "#b59c69", rings);
    across(70, 234, "#17191b", ["#17191b", "#17191b", "#17191b", "#d9dcd7"], 1.9);
    across(70, 240, "#17191b", ["#17191b", "#17191b", "#17191b", "#d9dcd7"], 1.9);
    // The little ones around the chip.
    times(9, (i) =>
      grain(board, [59 + (i % 3) * 5, BOARD, 215 + Math.floor(i / 3) * 3.4], ["#20262a", "#a5834e"][i % 2]),
    );
    times(4, (i) => grain(board, [38 + i * 2.4, BOARD, 243], ["#a5834e", "#20262a"][i % 2], 1));
    // The discs that eat the spikes, and the connectors of the wires.
    for (const [x, z, color] of [
      [58, 252, "#1f55a0"],
      [67, 252, "#1f55a0"],
      [76, 252, "#b98a2c"],
    ]) {
      board.look(color, 0.45).turned([x, 113, z], 2, [
        [0, 0],
        [4.2, 0.2],
        [5, 1.2],
        [4.2, 2.2],
        [0, 2.4],
      ]);
      for (const leg of [-2.4, 2.4])
        board.look(TIN, 0.9).round([x + leg, BOARD - 1, z + 1.2], 1, 0.35, 4.6, 0, 12);
    }
    for (const [z, long] of [
      [184, 16],
      [206, 12],
    ]) {
      board.look(NYLON, 0.35).box(76, BOARD, z, 8, 7.4, long, 0.5).box(82.6, BOARD, z, 1.4, 9, long, 0.3);
      for (const k of times(long / 4 - 1, (i) => i))
        board
          .look("#8f9794", 0.3)
          .box(77.6, BOARD + 7.3, z + 1.9 + k * 4, 4, 0.2, 2.4, 0)
          .look(TIN, 0.9)
          .box(78.9, BOARD + 5, z + 2.6 + k * 4, 1.2, 3.8, 1.1, 0.1);
    }
    put("board", board, { ...onBoard, pin: [14, 105, 250] });
    for (const [text, x, z, wide] of [
      ["K1", 41, 195, 6],
      ["K2", 41, 210, 6],
      ["U1", 56.8, 240, 6],
      ["C1", 25, 236.5, 6],
      ["Q1 Q4", 27, 186, 9],
      ["TR1", 38, 256, 6],
      ["BT+", 32, 180.5, 8],
      ["BT−", 57, 180.5, 8],
      ["L", 73, 190, 3],
      ["N", 73, 212, 3],
      [L("NEO  PLACA PRINCIPAL", "NEO  MAIN BOARD"), 82, 246, 28],
    ])
      say(text, flat(x, BOARD + 0.35, z, wide, x === 82 ? 2.6 : 3.6), { ...onBoard, ink: 0.75 });

    /** A line from the board to what goes on it, which is only seen when they are apart. */
    const drop = (name, x, z) =>
      put(
        null,
        new Solid()
          .look("#8fa3a5", 0.2)
          .hose([[0, 0.2, 0.4, 0.6].map((up) => [x, BOARD + up, z])], 0.32, 6, 14, true),
        { inside, rides: ["board", name] },
      );
    transistorsOf(put, say);
    drop("mosfets", 16.5, 186);
    drop("mosfets", 16.5, 230);
    relaysOf(put, say);
    for (const [x, z] of RELAYS) drop("relays", x + 7, z + 9.5);
    smallOf(put);
    drop("coil", 47.6, 252);
    capsOf(put, say);
    drop("caps", 33, 246);
    drop("caps", 19.5, 246);
    drop("caps", 80, 238);
    chipOf(put, say);
    drop("chip", 49, 216);
    drop("chip", 49, 238);
    buzzerOf(put, say);
    drop("buzzer", 24, 260);
  }

  /** What gets hot leans on a piece of aluminium with fins. */
  function transistorsOf(put, say) {
    const more = { inside, rides: "mosfets", cover: true },
      sink = new Solid().look("#9aa4a7", 0.82).box(15, BOARD, 184, 3, 25, 48, 0.5);
    for (const k of times(11, (i) => i)) sink.box(17.6, 107, 185 + k * 4.4, 9.6, 23, 1.3, 0.35);
    const each = times(4, (k) => 188 + k * 11),
      LEGS = [1.2, 4, 6.8];
    for (const z of each) {
      sink.look("#dfe3e1", 0.15).box(14.7, 111, z - 0.6, 0.4, 17, 9.2, 0.1); // lets the heat through, not the electricity
      sink.look("#b4bcbd", 0.86).box(13.5, 111.6, z, 1.2, 15.6, 8, 0.25);
      sink.look("#121617", 0.45).box(10.6, 112, z, 3.2, 8.8, 8, 0.45);
      sink.look("#1c2224", 0.4).round([10.55, 119.2, z + 1.2], 0, 0.5, 0.1);
      screw(sink, [13.5, 124.4, z + 4], 0, -1, 1.6);
      sink.look(TIN, 0.92);
      for (const leg of LEGS)
        sink
          .box(12, BOARD - 1.4, z + leg - 0.4, 0.6, 7.8, 0.8, 0.1)
          .box(11.95, BOARD + 3.6, z + leg - 0.7, 0.7, 2.8, 1.4, 0.15);
    }
    put("mosfets", sink, { ...more, tinted: true, pin: [14, 124, 208] });
    for (const z of each)
      say("MOSFET", onLeft(10.5, [z + 1, z + 7], [115.4, 117]), { ...more, ink: 0.75, weight: 700 });
    // The piece of silicon that does everything, on its copper, and its wires: two thick ones for the current, and a thin
    // one that says when.
    const silicon = new Solid();
    for (const z of each) {
      silicon.look("#c77a3f", 0.88).box(13.5, 111.6, z, 1.1, 15.6, 8, 0.25);
      silicon.look("#8f9a9d", 0.9).box(13.2, 113.5, z + 1.3, 0.3, 5, 5.4, 0.1);
      silicon.look("#33507f", 0.97).box(12.8, 113.8, z + 1.6, 0.5, 4.4, 4.8, 0.08);
      silicon.look("#5b7fb8", 0.97);
      for (const i of times(7, (n) => n)) silicon.box(12.74, 114.4, z + 2 + i * 0.6, 0.08, 3.2, 0.25, 0);
      for (const [i, leg] of LEGS.entries()) {
        silicon
          .look(TIN, 0.92)
          .box(12, BOARD - 1.4, z + leg - 0.4, 0.6, 7.8, 0.8, 0.1)
          .box(11.95, 111.6, z + leg - 0.9, 0.7, 1.2, 1.8, 0.15);
        const ends = [[[z + 2.2, 0.1]], [], times(2, (n) => [z + 4 + n * 1.3, 0.26])][i];
        for (const [to, r] of ends)
          silicon.look("#d7dcdc", 0.95).hose(
            [
              [
                [12.1, 112.4, z + leg],
                [10.6, 113.4, z + leg],
                [10.6, 115, to],
                [12.7, 115.6, to],
              ],
            ],
            r,
            10,
            14,
          );
      }
    }
    put(null, silicon, { inside, rides: "mosfets", within: "mosfets" });
  }

  /** The relays that choose the step of the transformer. */
  function relaysOf(put, say) {
    const more = { inside, rides: "relays" },
      boxes = new Solid(),
      works = new Solid(),
      arms = new Solid();
    for (const [x, z] of RELAYS) {
      boxes.look("#123a68", 0.45).box(x + 0.2, BOARD + 0.4, z + 0.2, 13.6, 1.6, 18.6, 0.3);
      boxes.look("#1a56a0", 0.55).box(x, BOARD + 1.9, z, 14, 13.4, 19, 0.9);
      boxes.look("#143f78", 0.5).round([x + 12, BOARD + 15.25, z + 2.2], 1, 0.7, 0.25);
      boxes.look(TIN, 0.9);
      for (const [a, b] of [
        [2, 3],
        [12, 3],
        [2, 16],
        [12, 16],
        [7, 16],
      ])
        boxes.box(x + a - 0.4, BOARD - 2, z + b - 0.4, 0.8, 3, 0.8, 0.1);
      const y = BOARD + 1.6;
      // The wire that makes it a magnet, wound on its spool, the iron in it and the one that closes the way of the field.
      works.look("#16191b", 0.4).box(x + 0.9, y - 0.8, z + 0.9, 12.2, 1, 17.2, 0.3);
      works
        .look("#c07b3c", 0.85)
        .wound(rounded(x + 2.9, z + 2.7, 8.2, 8.2, 4.1, 10), y + 1.4, y + 8.2, 17, 0.24)
        .look(NYLON, 0.35)
        .round([x + 7, y + 0.4, z + 6.8], 1, 5.1, 1)
        .round([x + 7, y + 8.2, z + 6.8], 1, 5.1, 0.8)
        .look("#9da7a9", 0.85)
        .round([x + 7, y + 9, z + 6.8], 1, 1.8, 0.5)
        .box(x + 3, y + 0.2, z + 0.9, 8, 10.4, 1, 0.2)
        .box(x + 3, y + 0.2, z + 0.9, 8, 0.8, 7, 0.2);
      // The two contacts that wait: the one of above is touched at rest, the one of below with the magnet on.
      works.look(BRASS, 0.86);
      works
        .box(x + 5.4, y + 10.6, z + 14.4, 3.2, 0.4, 3.6, 0.1)
        .box(x + 6.2, y - 2, z + 17.6, 1.6, 13, 0.5, 0.1)
        .box(x + 9.4, y + 4, z + 14.4, 1.4, 0.4, 3.4, 0.1)
        .box(x + 5.4, y + 4, z + 14.4, 4.6, 0.4, 2.8, 0.1)
        .box(x + 9.4, y - 2, z + 17.4, 1.4, 6.4, 0.5, 0.1);
      works
        .look("#e6ebea", 0.92)
        .round([x + 7, y + 9.9, z + 15.8], 1, 1.1, 0.7)
        .round([x + 7, y + 4.4, z + 15.8], 1, 1.1, 0.7);
      // What the magnet pulls down, and the blade that it carries.
      arms.look("#aab3b4", 0.86).box(x + 2.8, y + 11, z + 0.9, 8.4, 0.9, 11, 0.2);
      arms.look(NYLON, 0.35).box(x + 5.2, y + 7.6, z + 11.4, 3.6, 4.2, 1.2, 0.2);
      arms.look("#c98a45", 0.88).box(x + 5.6, y + 7.7, z + 12.4, 2.8, 0.35, 4.6, 0.1);
      arms.look("#e6ebea", 0.92).round([x + 7, y + 6.9, z + 15.8], 1, 1.1, 2.6);
    }
    put("relays", boxes, { ...more, cover: true, tinted: true, pin: [52, 121, 190] });
    put(null, works, { ...more, within: "relays" });
    put(null, arms, { ...more, within: "relays", slides: { relay: [0, -1.75, 0] } });
    for (const [x, z] of RELAYS) {
      const top = { ...more, cover: true },
        y = BOARD + 15.35;
      say(L("RELÉ 12 V", "RELAY 12 V"), flat(x + 5, y, z + 9.5, 14, 3.4), { ...top, ink: 0.88, weight: 700 });
      say("10 A 250 V~", flat(x + 9, y, z + 9.5, 12, 2.4), { ...top, ink: 0.65 });
    }
  }

  /** The small transformer that feeds the board. */
  function smallOf(put) {
    const small = new Solid();
    for (const k of times(16, (i) => i))
      small.look(k % 2 ? COIL : STEEL, 0.7).box(40.6, 108, 247.4 + k * 0.62, 14, 11, 0.58, 0);
    small.look("#d0aa3a", 0.4).standing(rounded(43.4, 243.6, 8.4, 17.4, 1.6), BOARD, 119.6, 0.5);
    small.look(COPPER, 0.84).wound(rounded(44, 242.6, 7.2, 19.4, 2), 109.4, 117.8, 12, 0.3);
    small.look(NYLON, 0.35);
    for (const y of [108.6, 117.8]) small.standing(rounded(43, 241.8, 9.2, 21, 1.4), y, y + 0.8, 0.2);
    put(null, small, { inside, rides: "coil" });
  }

  /** Two sheets of aluminium rolled up with paper in between, in a can. */
  function capsOf(put, say) {
    const more = { inside, rides: "caps", cover: true },
      caps = new Solid(),
      little = new Solid(),
      can = (into, x, z, radius, tall, color) => {
        into
          .look(color, 0.52)
          .turned(
            [x, BOARD, z],
            1,
            [
              [radius - 0.5, 0.3],
              [radius, 0.6],
              [radius, 1.8],
              [radius - 0.45, 2.4],
              [radius - 0.45, 2.7],
              [radius, 3.4],
              [radius, tall - 0.9],
              [radius - 0.25, tall - 0.3],
              [radius - 0.8, tall],
              [radius - 1.1, tall - 0.15],
            ],
            64,
          )
          .look("#aeb7b9", 0.86)
          .turned(
            [x, BOARD, z],
            1,
            [
              [radius - 0.8, tall - 0.45],
              [0, tall - 0.4],
            ],
            64,
          );
        // The cross where it would open.
        into.look("#596265", 0.6);
        const wide = radius * 1.15;
        into.box(x - wide / 2, BOARD + tall - 0.44, z - 0.18, wide, 0.1, 0.36, 0);
        into.box(x - 0.18, BOARD + tall - 0.44, z - wide / 2, 0.36, 0.1, wide, 0);
        into.look(TIN, 0.92);
        for (const side of [-1, 1]) into.round([x + side * radius * 0.4, BOARD - 2, z], 1, 0.35, 2.6, 0, 12);
        // The band that says which side is the negative one, around a bit of it.
        into.look("#7f8ba6", 0.42).skin(
          7,
          2,
          (i, j) => {
            const a = Math.PI + (i / 6 - 0.5) * 0.62;
            return [
              x + Math.cos(a) * (radius + 0.05),
              BOARD + (j ? tall - 1.2 : 3.6),
              z + Math.sin(a) * (radius + 0.05),
            ];
          },
          -1,
        );
      };
    for (const x of [33, 19.5]) {
      can(caps, x, 246, 6.4, 22, "#1b2450");
      for (const i of times(3, (n) => n))
        say("−", onLeft(x - 6.6, [244.9, 247.1], [BOARD + 6 + i * 5, BOARD + 8 + i * 5]), {
          ...more,
          ink: 0.9,
          weight: 800,
          dye: ["#10162f"],
        });
      // What it says goes up its side, where it is seen from.
      const upwards = (turn, tall, from, to) =>
        [
          [0.5, from],
          [0.5, to],
          [-0.5, to],
          [-0.5, from],
        ].map(([k, up]) => [
          x + Math.sin(turn) * 6.5 + Math.cos(turn) * tall * k,
          BOARD + up,
          246 + Math.cos(turn) * 6.5 - Math.sin(turn) * tall * k,
        ]);
      say("2200 µF 25 V", upwards(-0.45, 2, 4.4, 19.4), { ...more, ink: 0.9, weight: 700 });
      say("105 °C", upwards(-0.08, 1.5, 4.4, 10.4), { ...more, ink: 0.7 });
    }
    can(little, 80, 238, 3.4, 12, "#1a1f20");
    can(little, 80, 246, 3, 10, "#1a1f20");
    put("caps", caps, { ...more, pin: [19.5, 122, 246] });
    put(null, little, { ...more, aside: true });
    const rolls = new Solid();
    for (const x of [33, 19.5]) {
      const TURNS = 6;
      for (const [i, [color, gloss, tail]] of [
        ["#c6cdce", 0.84, 11],
        ["#b9a479", 0.12, 9.4],
        ["#a3adb0", 0.82, 7.8],
        ["#b9a479", 0.12, 6.2],
      ].entries()) {
        const paper = i % 2;
        rolls
          .look(color, gloss)
          .rolled(
            [x, 246],
            [1.1 + i * 0.19, 4.6 + i * 0.19],
            [BOARD + (paper ? 3.2 : 3.8), BOARD + (paper ? 19.4 : 18.8)],
            TURNS,
            x === 33 ? tail : 0,
            -0.4 - i * 0.55,
          );
      }
      rolls.boxes.push([x - 4.8, BOARD + 3.2, 241.2, x + 4.8, BOARD + 19.4, 250.8]);
      // The rubber that closes it, and a leg for each sheet.
      rolls.look("#23282a", 0.25).turned([x, BOARD + 0.6, 246], 1, [
        [0, 0],
        [5.6, 0],
        [5.6, 1.9],
        [5, 2.2],
        [0, 2.2],
      ]);
      rolls.look(TIN, 0.92);
      for (const side of [-1.9, 1.9])
        rolls
          .round([x + side, BOARD - 2, 246], 1, 0.4, 4.8, 0, 16)
          .box(x + side - 0.6, BOARD + 2.6, 245.8, 1.2, 3.4, 0.4, 0.1);
    }
    put(null, rolls, { inside, rides: "caps", within: "caps" });
  }

  /** The one that thinks, with its legs, and the crystal that keeps its time. */
  function chipOf(put, say) {
    const more = { inside, rides: "chip", cover: true },
      LEGS = times(10, (k) => 215.45 + k * 2.6),
      chip = new Solid()
        .look("#0f1213", 0.48)
        .box(44.2, BOARD + 0.9, 214.2, 10.6, 1.7, 25.6, 0.5)
        .box(44, BOARD + 2.4, 214, 11, 2.1, 26, 0.55)
        .look("#050707", 0.2)
        .round([49.5, BOARD + 4.44, 239.9], 1, 1.5, 0.08)
        .look("#2a3032", 0.3)
        .round([46.2, BOARD + 4.46, 237], 1, 0.75, 0.08);
    chip.look(TIN, 0.9);
    for (const z of LEGS)
      for (const way of [-1, 1]) {
        const x = 49.5 + way * 6;
        chip.box(x - 0.75, BOARD + 2.1, z - 0.75, 1.5, 0.45, 1.5, 0.12);
        chip.box(x + way * 0.75 - 0.25, BOARD + 0.4, z - 0.75, 0.5, 2.1, 1.5, 0.12);
        chip.box(x + way * 0.75 - 0.2, BOARD - 1.8, z - 0.3, 0.4, 2.5, 0.6, 0.08);
      }
    chip
      .look("#d6dcdb", 0.93)
      .slab(rounded(58.6, BOARD + 0.4, 3.6, 4.4, 1.7, 8), 222, 232, 0.5)
      .look("#aab3b4", 0.9)
      .slab(rounded(58.3, BOARD + 0.1, 4.2, 5, 1.9, 8), 231.4, 232.2, 0.2);
    put("chip", chip, { ...more, pin: [46, 110, 226] });
    const top = BOARD + 4.56;
    say("POWERCOM", flat(48, top, 226, 17, 2.8), { ...more, ink: 0.8, weight: 700 });
    say("UPS CPU", flat(51.8, top, 226, 11, 2.1), { ...more, ink: 0.6 });
    say("16.000", flat(60.4, BOARD + 4.85, 226.8, 6, 1.6), { ...more, ink: 0.8, dye: ["#23292b"] });
    // What thinks is this small. The rest is only to hold it: a frame that goes from each leg to its side, and wires of
    // gold for the last bit.
    const die = new Solid()
      .look("#b98d4a", 0.86)
      .box(45.9, BOARD + 2.05, 221.8, 7.2, 0.35, 9.6, 0.1)
      .look("#2c4877", 0.97)
      .box(47.2, BOARD + 2.4, 223.6, 4.6, 0.5, 6, 0.06);
    // Its neighbourhoods: memory, what does the sums, and what measures.
    for (const [color, x, z, w, d] of [
      ["#6d94cf", 47.6, 224, 1.7, 2.3],
      ["#4f77b4", 49.5, 224, 1.9, 1.4],
      ["#8f78c2", 49.5, 225.6, 0.9, 3.5],
      ["#5fa39a", 50.6, 225.6, 0.8, 3.5],
      ["#7e9fd4", 47.6, 226.5, 1.7, 1.1],
      ["#46699f", 47.6, 227.8, 1.7, 1.3],
    ])
      die.look(color, 0.95).box(x, BOARD + 2.88, z, w, 0.06, d, 0);
    for (const [k, z] of LEGS.entries())
      for (const way of [-1, 1]) {
        const y = BOARD + 2.3,
          near = 226.6 + (k - 4.5) * 0.98,
          far = 49.5 + way * 5.6,
          tip = 49.5 + way * (4.1 + Math.abs(k - 4.5) * 0.06),
          bend = 49.5 + way * 5;
        die.look("#c3cac9", 0.9);
        const strip = (x1, z1, w1, x2, z2, w2) =>
          die.quad([x1, y, z1 - w1], [x2, y, z2 - w2], [x2, y, z2 + w2], [x1, y, z1 + w1], [0, 1, 0]);
        strip(far + way * 0.6, z, 0.7, bend, z, 0.55);
        strip(bend, z, 0.55, tip, near, 0.34);
        die.boxes.push([
          Math.min(tip, far),
          y - 0.1,
          Math.min(near, z) - 0.4,
          Math.max(tip, far),
          y,
          Math.max(near, z) + 0.4,
        ]);
        const pad = [49.5 + way * 2, BOARD + 2.94, 223.9 + k * 0.6];
        die
          .look("#e8c65a", 0.95)
          .round([pad[0], BOARD + 2.88, pad[2]], 1, 0.17, 0.1, 0, 12)
          .hose(
            [
              [
                pad,
                [pad[0] + way * 0.5, BOARD + 4.1, pad[2]],
                [tip - way * 0.6, BOARD + 3.9, near],
                [tip + way * 0.4, y + 0.05, near],
              ],
            ],
            0.07,
            8,
            14,
          );
      }
    put(null, die, { inside, rides: "chip", within: "chip" });
  }

  /** A disc that bends with each pulse and pushes the air. */
  function buzzerOf(put, say) {
    const more = { inside, rides: "buzzer" },
      at = (up) => [24, BOARD + up, 260];
    const can = new Solid().look("#141819", 0.45).turned(
      at(0),
      1,
      [
        [5.4, 0.2],
        [5.8, 0.6],
        [5.8, 8.2],
        [5.6, 8.8],
        [5.1, 9.2],
        [4.3, 9.2],
        [4.15, 9],
        [4, 9.2],
        [1.75, 9.2],
        [1.5, 9],
        [1.4, 6.4],
        [0, 6.4],
      ],
      72,
    );
    can.look(TIN, 0.9);
    for (const x of [-3, 3]) can.round([24 + x, BOARD - 2.4, 260], 1, 0.35, 2.8, 0, 14);
    put("buzzer", can, { ...more, cover: true, tinted: true, pin: [20, 113, 262] });
    say("+", flat(21.2, BOARD + 9.24, 260, 1.8, 1.8), { ...more, cover: true, ink: 0.8, weight: 700 });
    const base = new Solid()
      .look("#1d2224", 0.4)
      .round(at(0.6), 1, 5.5, 0.9)
      .round(at(1.5), 1, 5.5, 2.7, 4.7)
      .look(TIN, 0.9);
    for (const x of [-3, 3]) base.round([24 + x, BOARD - 2.4, 260], 1, 0.35, 4.6, 0, 14);
    base
      .look("#b3271f", 0.4)
      .hose(
        [
          [
            [24, BOARD + 5.2, 260.6],
            [22.6, BOARD + 7.4, 260.4],
            [20.4, BOARD + 5.6, 260],
            [21, BOARD + 2, 260],
          ],
        ],
        0.22,
        10,
        18,
      )
      .look("#23282b", 0.4)
      .hose(
        [
          [
            [28.5, BOARD + 4.6, 260.4],
            [29.2, BOARD + 3.6, 260.2],
            [28, BOARD + 3, 260],
            [27, BOARD + 2, 260],
          ],
        ],
        0.22,
        10,
        18,
      );
    put(null, base, { ...more, within: "buzzer" });
    const disc = new Solid()
      .look("#c39a3f", 0.9)
      .round(at(4.3), 1, 5.1, 0.3, 0, 72)
      .look("#e9e4d3", 0.4)
      .round(at(4.6), 1, 3.7, 0.3, 0, 72)
      .look("#cfd5d5", 0.88)
      .round(at(4.9), 1, 3.2, 0.06, 0, 72)
      .look("#d9dedd", 0.9)
      .turned([24, BOARD + 4.95, 260.6], 1, [
        [0.6, 0],
        [0.45, 0.25],
        [0, 0.36],
      ]);
    put(null, disc, { ...more, within: "buzzer", slides: { disc: [0, 0.55, 0] } });
  }

  /* ---------- behind its front and behind its outlets ---------- */
  function behindOf(put, say, { D, OUTLETS }) {
    // The little board of the button and the light.
    const panel = new Solid().look("#0d3f2d", 0.5).box(12, 108, 10, 46, 30, 1.6, 0.3);
    panel.look("#1a1e20", 0.4).box(17, 119, 5.4, 12, 12, 4.8, 0.6);
    panel.look("#d5ead9", 0.5).round([47, 126, 6], 2, 2.4, 4);
    panel.look(NYLON, 0.35).box(26, 109.4, 11.6, 14, 5, 5, 0.5);
    times(3, (i) => panel.look("#20262a", 0.35).box(33 + i * 4, 121, 9.4, 2.4, 1.4, 0.6, 0.1));
    put(null, panel, { inside, rides: "panel" });

    // The one of Powercom, which talks to the PC.
    const z = D - 22,
      face = z + 1.6,
      bridge = new Solid().look("#0f3566", 0.5).box(16, 107, z, 28, 26, 1.6, 0.3);
    bridge.look("#1d5494", 0.5);
    for (const k of times(6, (i) => i)) {
      const y = 109.95 + k * 1.35;
      bridge.box(23, y, face - 0.05, 4 + k * 0.7, 0.35, 0.12, 0);
      if (k < 3) bridge.box(24 + k, 126 + k * 1.6, face - 0.05, 12 - k * 2, 0.35, 0.12, 0);
    }
    // The mouth where the plug goes: a sheet of metal folded around its tongue.
    bridge
      .look(TIN, 0.9)
      .slab(
        angular([
          [24, 113.6],
          [36, 113.6],
          [36, 122.6],
          [33.6, 125],
          [26.4, 125],
          [24, 122.6],
        ]),
        face,
        face + 15,
        0.4,
      )
      .look("#1b2123", 0.3)
      .box(27.4, 125, face + 3, 5.2, 0.12, 2.2, 0)
      .box(27.4, 125, face + 8, 5.2, 0.12, 2.2, 0)
      .look("#07090a", 0.2)
      .slab(rounded(25, 114.6, 10, 9.2, 0.6), face + 12, face + 15.06, 0.05)
      .look(NYLON, 0.4)
      .slab(rounded(27.4, 116.8, 5.2, 4.6, 0.3), face + 12, face + 15.5, 0.2)
      .look(BRASS, 0.9);
    for (const x of [28.2, 30.9])
      for (const y of [116.6, 121.3]) bridge.box(x, y, face + 12.4, 1, 0.3, 2.9, 0);
    bridge.look(TIN, 0.9).box(22.6, 114.6, face, 1.5, 2.4, 6, 0.2).box(35.9, 114.6, face, 1.5, 2.4, 6, 0.2);
    // Its chip, the one that keeps its time and the little ones.
    bridge.look("#111516", 0.48).box(17.8, 109, face, 4.6, 9.4, 1.5, 0.3);
    bridge.look("#2c3436", 0.3).round([18.8, 117.4, face + 1.48], 2, 0.4, 0.06);
    for (const k of times(6, (i) => i))
      for (const x of [16.9, 22.2])
        bridge.look(TIN, 0.88).box(x, 109.7 + k * 1.42, face, 1.1, 0.6, 0.55, 0.08);
    bridge
      .look("#c3cac9", 0.92)
      .slab(rounded(37.6, 109.4, 5, 3, 1.4, 8), face, face + 2.4, 0.4)
      .look("#111516", 0.48)
      .box(37.8, 115.6, face, 4.6, 5.4, 1.2, 0.25);
    for (const k of times(3, (i) => i))
      bridge.look(TIN, 0.88).box(42.2, 116.2 + k * 1.7, face, 1, 0.7, 0.5, 0.08);
    for (const [x, y, color] of [
      [18, 121, "#20262a"],
      [18, 124, "#20262a"],
      [18, 127, "#a5834e"],
      [22, 121, "#a5834e"],
      [38, 124, "#20262a"],
      [38, 127, "#a5834e"],
    ])
      bridge
        .look(TIN, 0.75)
        .box(x - 0.6, y, face, 0.8, 1.5, 0.7, 0.08)
        .box(x + 2, y, face, 0.8, 1.5, 0.7, 0.08)
        .look(color, 0.35)
        .box(x, y, face, 2.2, 1.5, 0.75, 0.06);
    bridge.look("#4fbf7a", 0.6).box(33.6, 129, face, 2.2, 1.3, 0.7, 0.1);
    for (const x of [18, 42.2])
      bridge.look(BRASS, 0.88).round([x, 130.8, face - 0.05], 2, 1.5, 0.14, 0.8, 32);
    // Behind, the plug of the wires that go to the main board.
    bridge.look(NYLON, 0.35).box(24, 108, z - 5, 12, 5, 5, 0.5);
    put("bridge", bridge, { inside, rides: "bridge", pin: [18, 118, z + 3] });
    const front = (x, y, wide, tall) => [
      [x, y, face + 0.06],
      [x + wide, y, face + 0.06],
      [x + wide, y + tall, face + 0.06],
      [x, y + tall, face + 0.06],
    ];
    say("USB", front(27, 109.6, 6, 2.4), { inside, rides: "bridge", ink: 0.85, weight: 700 });

    // The back of each outlet, the fuse and where the cable comes in: they stay with the back.
    const back = new Solid();
    OUTLETS.forEach(([x, y], i) => {
      back.look(i ? "#1a1e20" : "#c3c6c1", 0.4).box(x - 14, y - 13, D - 18, 28, 26, 16, 1.4);
      back.look(BRASS, 0.9);
      for (const [a, b] of [
        [-7, 0],
        [5, 6],
        [5, -6],
      ])
        back.box(x + a - 2.4, y + b - 0.4, D - 25, 4.8, 0.9, 8, 0.2);
    });
    back
      .look("#15181a", 0.45)
      .round([73, 17, D - 22], 2, 6.4, 20)
      .look(BRASS, 0.9)
      .box(70, 16.6, D - 28, 6, 0.9, 7, 0.2)
      .look("#101213", 0.45)
      .round([50, 17, D - 10], 2, 8, 8);
    put(null, back, { inside });
  }

  /** Puts everything in its place. `sizes`: the ones of the case. */
  function fill(put, say, sizes) {
    const { W, D } = sizes;
    put(null, new Solid().look("#15191b", 0.3).box(6, 1.5, 14, W - 12, 2.5, D - 20, 0.6), { inside });
    batteryOf(put, say);
    transformerOf(put, say);
    boardOf(put, say);
    behindOf(put, say, sizes);
  }

  return { fill, batteryOf, AROUND };
})();
