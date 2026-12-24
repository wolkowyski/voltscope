/**
 * The UPS in three dimensions: where each thing goes, in millimetres and taken from the photos and the
 * measures of the maker.
 *
 * x: from left to right for whoever looks at its outlets. y: up. z: from its front to its outlets.
 */
const Ups = (() => {
  const { times, smooth, bezier, rounded, angular, Solid } = Solids;
  const W = 100,
    H = 140,
    D = 278,
    SEAM = 89; // the measures of the manual, and where its two halves meet
  const BLACK = "#1a1d1f",
    DEEP = "#131617",
    WHITE = "#cfd1cd";
  /** Half of its width at a height: widest where the halves meet, with its edges rounded. */
  const halfAt = (y) => {
    const lean = y > SEAM ? (2 * (y - SEAM)) / (H - SEAM) : (3.4 * (SEAM - y)) / SEAM,
      edge = Math.max(y - (H - 3), 3 - y, 0) / 3;
    return W / 2 - lean - 1.6 * edge * edge;
  };
  /** How deep its side is cut there: eight slots from the top, eight from the bottom, and the line between the halves. */
  const cutAt = (z, y) => {
    const near = 34 + Math.round(Math.min(Math.max((z - 34) / 30.5, 0), 7)) * 30.5,
      tip = y > H / 2 ? H - 17 : 17;
    const past = y > H / 2 ? Math.max(tip - y, 0) : Math.max(y - tip, 0),
      far = Math.hypot(z - near, past) - 6.5;
    return 5.5 * smooth(0.9, -2.4, far) + 1.1 * smooth(1.3, 0.3, Math.abs(y - SEAM));
  };
  const OUTLETS = [
    [29, 90, 1],
    [71, 90, -1],
    [29, 48, 1],
    [71, 48, -1],
  ]; // its middle, and towards where its two live slots are
  const BACK = D + 0.2,
    FACE = BACK + 3.4;

  /**
   * How far each part goes from its place when it is taken apart, and from when to when it moves, from 0 to 1: first the
   * lid, then what is under it.
   */
  const APART = {
    still: { by: [0, 0, 0], turn: [0, 1] },
    lid: { by: [0, 105, 0], turn: [0, 0.6] },
    battery: { by: [-16, 0, -56], turn: [0.05, 0.75] },
    transformer: { by: [-64, 0, 12], turn: [0.1, 0.8] },
    board: { by: [0, 34, 0], turn: [0.1, 0.75] },
    panel: { by: [0, 34, -44], turn: [0.1, 0.8] },
    bridge: { by: [-62, -16, 12], turn: [0.15, 0.85] },
    mosfets: { by: [-30, 60, -22], turn: [0.25, 0.92] },
    chip: { by: [30, 64, 28], turn: [0.3, 0.95] },
    caps: { by: [-34, 54, -4], turn: [0.32, 0.97] },
    buzzer: { by: [-52, 50, 34], turn: [0.34, 1] },
    coil: { by: [16, 84, 44], turn: [0.34, 1] },
    relays: { by: [8, 84, -10], turn: [0.36, 1] },
  };
  const apart = (name, k) => {
    const {
      by,
      turn: [from, to],
    } = APART[name];
    return by.map((v) => v * smooth(from, to, k));
  };

  /**
   * Each thing has a `key`, and what it does with its light. `names`: what is plugged into each outlet.
   * `linked`: its USB cable is in its place. `rides`: what it goes with when it is taken apart, or the two parts that it
   * ties. `aside`: it is not what has to be seen of that part. `cover`: it hides what a part has within, which has the name of that part in `within`.
   */
  function model(names, linked = true) {
    const pieces = [],
      put = (key, solid, more = {}) => pieces.push({ key, solid, ...more });
    const say = (text, corners, more = {}) => {
      const { shell, inside, rides, cover, ...label } = more;
      put(null, null, {
        shell,
        inside,
        rides,
        cover,
        label: { text, corners, weight: 600, ink: 0.62, ...label },
      });
    };
    caseOf(put, say);
    backOf(put, say, names);
    if (linked) put("usb", usbPlug(), { pin: [30, 120, BACK + 12] });
    insideOf(put, say);
    return {
      pieces,
      box: [
        [-6, 0, 0],
        [W + 14, H, D + 50],
      ],
      middle: [W / 2, H / 2 - 4, D / 2 + 14],
      apart,
      wide: {
        box: [
          [-34, 0, -34],
          [W + 4, 206, D + 14],
        ],
        middle: [W / 2 - 12, 98, D / 2 + 4],
      },
    };
  }

  /** What is around it, which can be seen through. */
  function caseOf(put, say) {
    const heights = [
      ...times(18, (i) => i * 2),
      ...[44, 64, 80, 86, 87.4, 88, 88.6, SEAM, 89.4, 90, 90.6, 92, 98, 104],
      ...times(18, (i) => 106 + i * 2),
    ];
    const from = 15,
      long = 140,
      zs = times(long, (i) => from + (i * (D - from)) / (long - 1));
    const side = (way, y, z) => [W / 2 + way * (halfAt(y) - cutAt(z, y)), y, z];
    // Its front is a cap with the edges cut.
    const nose = (y) => (2.4 * Math.abs(y - SEAM)) / SEAM,
      groove = (y) => (y === SEAM ? 1 : 0),
      rim = [...[14, 6, 4.5].map((z) => [z, 0]), ...bend(3.6)];
    const cap = (way, y, [z, inset]) => [
      W / 2 + way * (halfAt(y) - inset - groove(y)),
      y,
      z + nose(y) * (1 - z / 14),
    ];
    /** Its two halves meet at the seam, and the one of the top comes off. */
    const half = (heights, rows, edge, more) => {
      const shell = new Solid().look(BLACK, 0.45),
        deep = (i, j) => Math.min(cutAt(zs[i], heights[j]) / 5.5, 0.85);
      for (const way of [1, -1]) {
        shell.skin(long, heights.length, (i, j) => side(way, heights[j], zs[i]), -way, deep);
        shell.skin(rim.length, rows.length, (i, j) => cap(way, rows[j], rim[i]), way);
      }
      shell.skin(2, rows.length, (i, j) => cap(i ? 1 : -1, rows[j], rim.at(-1)), 1);
      shell.skin(long, 2, (i, j) => side(j ? 1 : -1, edge, zs[i]), edge ? -1 : 1);
      shell.skin(2, rim.length, (i, j) => cap(i ? 1 : -1, edge, rim[j]), edge ? -1 : 1);
      shell.boxes.push([0, Math.min(edge, SEAM), 0, W, Math.max(edge, SEAM), D]);
      put(null, shell, { shell: true, ...more });
    };
    half(
      heights.filter((y) => y <= SEAM),
      [0, 1, 3, 40, 80, 88, SEAM],
      0,
      {},
    );
    half(
      heights.filter((y) => y >= SEAM),
      [SEAM, 90, 100, 120, 137, 139, H],
      H,
      { rides: "lid" },
    );
    // So that nothing shows through its joints.
    put(null, new Solid().look("#0a0c0d", 0.1).box(8, 3, 6, W - 16, H - 6, D - 10, 0), {
      shell: true,
      core: true,
    });

    // The step under the badge, with its slanted end, and the crease beside the button.
    const step = [
      [13, 4],
      [84, 4],
      [84, 19],
      [22, 19],
    ];
    put(null, new Solid().look("#1c2022", 0.5).slab(angular(step), 2.6, 0.2, 0.9), { shell: true });
    put(null, new Solid().look("#050606", 0.3).bar(11, 113, 0.5, 17, 0.5, -0.72, -1), {
      shell: true,
      rides: "lid",
    });

    const [bx, by] = [23, 125],
      key = (grow) =>
        angular([
          [bx - 6 - grow, by - 9 - grow],
          [bx + 6 + grow, by - 3 - grow],
          [bx + 6 + grow, by + 9 + grow],
          [bx - 6 - grow, by + 3 + grow],
        ]);
    const button = new Solid()
      .look("#060708", 0.3)
      .slab(key(1), 3, 0.7, 0.2)
      .look("#23282a", 0.55)
      .slab(key(0), 3, -0.6, 0.9)
      .look("#9aa4a6", 0.4);
    // The sign of power: a ring with a gap, and a line in it.
    const arc = times(15, (i) => 0.55 + (i / 14) * (2 * Math.PI - 1.1) + Math.PI / 2);
    for (const a of arc)
      button.bar(bx + Math.cos(a) * 2.5, by + Math.sin(a) * 2.5, -0.68, 1.1, 0.5, a + Math.PI / 2, -1);
    button.bar(bx, by + 2, -0.68, 2.6, 0.5, Math.PI / 2, -1);
    put("button", button, { shell: true, rides: "lid", pin: [bx, by, -1] });

    const led = new Solid()
      .look("#0b0d0e", 0.6)
      .turned([47, 126, 0], 2, [
        [4, 1.4],
        [4, -0.3],
        [3.7, -0.7],
        [2.8, -0.7],
        [2.6, 0],
      ])
      .look("#d5ead9", 0.5, 1)
      .turned(
        [47, 126, 0],
        2,
        times(7, (i) => [2.7 * Math.cos((i / 6) * 1.57), -0.2 - 2.1 * Math.sin((i / 6) * 1.57)]),
      );
    put("led", led, { shell: true, rides: "lid", pin: [...LED] });

    put(null, new Solid().look("#08090a", 0.85).slab(rounded(29, 24, 37, 15, 1.6), 2, -1.1, 0.7), {
      shell: true,
    });
    const badge = (a, b, c, d) => [
      [c, a, -1.18],
      [d, a, -1.18],
      [d, b, -1.18],
      [c, b, -1.18],
    ];
    say("TRV", badge(26, 37, 63, 32), {
      shell: true,
      weight: 800,
      ink: 0.96,
      dye: ["#f4f6f5", "#8f979a", "#e8ebea", "#b06a34", "#a5adaf"],
    });
  }

  /** What is behind it, which stays when the rest lets see through. */
  function backOf(put, say, names) {
    const rows = [0, 40, SEAM, 120, H],
      back = new Solid().look(BLACK, 0.4),
      z = BACK + 0.2;
    back.skin(2, rows.length, (i, j) => [W / 2 + (i ? 1 : -1) * halfAt(rows[j]), rows[j], D], -1);
    back
      .look("#0b0d0e", 0.3)
      .slab(rounded(5.5, 3.5, 89, 133, 1.5), D - 2, D + 0.05, 0.1)
      .look("#1b1f21", 0.42)
      .slab(rounded(6.6, 4.6, 86.8, 130.8, 1.4), D - 2, BACK, 0.5)
      .look("#202527", 0.45)
      .slab(rounded(9.5, 109.5, 81, 22, 1.5), D - 1, BACK + 1, 0.5)
      .slab(rounded(9.5, 7, 81, 21, 1.5), D - 1, BACK + 1, 0.5);
    // The screw that holds its two halves.
    const screw = (x, y, at) => {
      back.look("#c3c8c8", 0.95).turned([x, y, at], 2, [
        [2.9, 0],
        [2.9, 0.5],
        [2.5, 1.2],
        [1.5, 1.7],
        [0, 1.8],
      ]);
      back
        .look("#15191a", 0.4)
        .bar(x, y, at + 1.86, 3.2, 0.7, 0.5)
        .bar(x, y, at + 1.86, 3.2, 0.7, 0.5 + Math.PI / 2);
    };
    screw(44, 120, BACK + 1);
    // The line around the outlets that have the battery behind them.
    back.look("#c4caca", 0.2);
    const outline = [
      [53, 107],
      [93, 107],
      [93, 30],
      [8, 30],
      [8, 70],
      [53, 70],
      [53, 107],
    ];
    outline.slice(1).forEach(([x, y], i) => {
      const [X, Y] = outline[i];
      back.bar((x + X) / 2, (y + Y) / 2, z, Math.hypot(x - X, y - Y) + 0.6, 0.6, x === X ? Math.PI / 2 : 0);
    });
    back.boxes.push([0, 0, D - 3, W, H, D]);
    put(null, back);
    const across = (a, b, c, d, at = z) => [
      [a, c, at],
      [b, c, at],
      [b, d, at],
      [a, d, at],
    ];
    const upwards = (a, b, c, d) => [
      [a, c, z],
      [a, d, z],
      [b, d, z],
      [b, c, z],
    ];
    say("SOLO SOBRETENSION", upwards(50.6, 47.2, 74, 106));
    say("UPS", upwards(57.6, 54.2, 85, 95));
    say("VER CARGA MAXIMA SIMULTANEA", across(20, 82, 66.9, 69.3));
    say("EN ETIQUETA INFERIOR", across(30, 72, 64, 66.2));
    say("USB", across(26, 34, 127.4, 129.8, z + 1));

    // The socket of the USB: a metal frame, the hole and its tongue.
    const usb = new Solid()
      .look("#c9cece", 0.95)
      .slab(
        angular([
          [24, 114.4],
          [36, 114.4],
          [36, 123.4],
          [33.6, 125.4],
          [26.4, 125.4],
          [24, 123.4],
        ]),
        BACK,
        BACK + 2,
        0.4,
      )
      .look("#070809", 0.2)
      .slab(rounded(25, 115.4, 10, 8.8, 0.8), BACK + 1, BACK + 2.06, 0.05)
      .look("#dfe2e0", 0.4)
      .slab(rounded(27.4, 117.4, 5.2, 4.6, 0.4), BACK + 1, BACK + 2.4, 0.3);
    put("usb", usb, { pin: [30, 120, BACK + 3] });

    OUTLETS.forEach(([x, y, way], i) => {
      const key = i ? "outlets" : "surge",
        plate = new Solid()
          .look(i ? "#15181a" : WHITE, i ? 0.42 : 0.5)
          .slab(rounded(x - 16.5, y - 15.5, 33, 31, 3), BACK - 1, FACE, 1.3)
          .look(i ? "#0d0f10" : "#d3d5d1", 0.35)
          .slab(rounded(x - 13.6, y - 12.6, 27.2, 25.2, 2.4), FACE - 1, FACE + 0.35, 0.3);
      put(key, plate, { outlet: i, pin: [x, y, FACE] });
      // Its three slots, which shine while there is power behind them.
      const slots = new Solid(),
        at = FACE + 0.4,
        each = (grow, depth) =>
          slots
            .bar(x - way * 8.5, y, at + depth, 9 + grow, 2.4 + grow, 0)
            .bar(x + way * 5.5, y + 6.6, at + depth, 9 + grow, 2.4 + grow, -way * 0.52)
            .bar(x + way * 5.5, y - 6.6, at + depth, 9 + grow, 2.4 + grow, way * 0.52);
      slots.look(i ? "#2a3032" : "#a9aca7", 0.5);
      each(1, 0);
      slots.look("#050606", 0.1, 1);
      each(0, 0.05);
      put(key, slots, { outlet: i, live: true });
      if (names[i]) put(key, plugOf(i), { outlet: i });
    });

    const strain = [6, 7.4, 5.6, 7, 5.3, 6.5, 5, 6, 4.6].map((r, i) => [r, 5 + i * 1.7]);
    const gland = new Solid()
      .look("#101213", 0.45)
      .turned([50, 17, BACK], 2, [
        [9.4, 0],
        [9.4, 3.4],
        [8.4, 4.4],
        [6, 4.8],
      ])
      .look("#17191b", 0.35)
      .turned([50, 17, BACK], 2, strain);
    put("wall", gland.look("#141718", 0.35).hose(MAINS, 3.8, 16, 26), { pin: bezier(MAINS[0], 0.8) });
    const fuse = new Solid()
      .look("#0d0f10", 0.5)
      .turned([73, 17, BACK], 2, [
        [7.4, 0],
        [7.4, 2.6],
        [6.6, 3.4],
        [4.6, 3.4],
      ])
      .look("#23292b", 0.55)
      .turned([73, 17, BACK], 2, [
        [4.4, 3],
        [4.4, 7.4],
        [3.8, 8.2],
        [0, 8.4],
      ]);
    for (const a of times(18, (k) => (k * Math.PI) / 9))
      fuse.look("#2c3335", 0.4).box(72.5 + Math.cos(a) * 7.3, 16.5 + Math.sin(a) * 7.3, BACK, 1, 1, 2.6, 0.2);
    put("fuse", fuse, { pin: [73, 17, BACK + 8] });
  }

  /** The plug of what is in an outlet, with where to hold it and the rings that let its cable bend. */
  function plugOf(i) {
    const [x, y] = OUTLETS[i],
      [color, dark] = i ? ["#24292b", "#1b1f21"] : ["#b3b6b2", "#9a9e9a"],
      plug = new Solid().look(color, 0.45);
    plug.slab(rounded(x - 13, y - 12.5, 26, 25, 7), FACE + 0.5, FACE + 7, 1.6, 4);
    plug.slab(rounded(x - 9.5, y - 9, 19, 18, 6), FACE + 6, FACE + 21, 3.4, 4);
    plug.look(dark, 0.35);
    for (const way of [1, -1])
      for (const k of [0, 1, 2]) plug.box(x + way * 9.3 - 0.6, y - 5, FACE + 9 + k * 3, 1.2, 10, 1.4, 0.5);
    plug.turned(
      [x, y, FACE + 20],
      2,
      [6, 5.8, 4.4, 5.3, 4, 4.8, 3.7, 4.3, 3.2].map((r, k) => [r, k * 1.6]),
    );
    return plug.look(color, 0.4).hose(cableOf(i), 2.7, 14, 26);
  }
  function usbPlug() {
    return new Solid()
      .look("#c9cece", 0.95)
      .box(25.6, 115.9, BACK + 1.6, 8.8, 7.8, 5, 0.4)
      .look("#191d1f", 0.45)
      .slab(rounded(23.6, 114, 12.8, 11.6, 2.4), BACK + 5, BACK + 22, 2, 4)
      .look("#2b3133", 0.4)
      .slab(rounded(26.4, 116.8, 7.2, 6, 1.4), BACK + 20, BACK + 22.4, 0.3)
      .turned(
        [30, 120, BACK + 21],
        2,
        [4, 3.8, 2.8, 3.4, 2.5, 3, 2.1].map((r, k) => [r, k * 1.5]),
      )
      .look("#1a1e20", 0.35)
      .hose(USB, 1.9, 12, 26);
  }

  /** Only the kind of parts and their size are real, not their exact place. */
  function insideOf(put, say) {
    const inside = true;
    put(null, new Solid().look("#15191b", 0.3).box(6, 1.5, 14, W - 12, 2.5, D - 20, 0.6), { inside });
    batteryOf(put, say);
    transformerOf(put, say);
    boardOf(put, say);
    behindOf(put);
    wiresOf(put);
  }
  function batteryOf(put, say) {
    const more = { inside: true, rides: "battery", cover: true },
      battery = new Solid()
        .look("#2b3134", 0.42)
        .box(17.5, 6, 22, 65, 86, 151, 2.5)
        .look("#23282b", 0.42)
        .box(16.8, 91, 21.3, 66.4, 7, 152.4, 2)
        .look("#101415", 0.3)
        .box(17, 90.2, 21.7, 66, 0.9, 151.6, 0.1) // where the lid is glued
        .look("#1c2123", 0.4)
        .box(33, 97.6, 30, 34, 0.7, 114, 0.3);
    // The valve of each cell, which lets out the gas if the charger goes too far.
    for (const k of times(6, (i) => i)) {
      const z = 40 + k * 18.8;
      battery.look("#2f363a", 0.5).turned([50, 98.2, z], 1, [
        [6.4, 0],
        [6.4, 0.7],
        [5.8, 1.2],
        [4.4, 1.2],
        [4.1, 0.7],
        [0, 0.7],
      ]);
      battery
        .look("#101415", 0.3)
        .box(46.8, 98.85, z - 0.5, 6.4, 0.3, 1, 0)
        .box(49.5, 98.85, z - 3.2, 1, 0.3, 6.4, 0);
    }
    // The notches to take it out with two fingers.
    battery.look("#121617", 0.3);
    for (const x of [16.75, 82.95]) battery.box(x, 83, 78, 0.3, 5, 34, 0.1);
    // The ribs that keep its sides stiff.
    battery.look("#262c2f", 0.42);
    for (const x of [17, 81.8])
      for (const z of [27, 33, 156, 162, 168]) battery.box(x, 10, z, 1.2, 78, 2.2, 0.4);
    for (const x of times(5, (i) => 26 + i * 11)) battery.box(x, 10, 21.4, 3, 78, 1.2, 0.4);
    for (const [x, color] of [
      [24, "#c23b32"],
      [66, "#15181a"],
    ]) {
      // Its blade, the clip that holds on to it and the sleeve of the wire.
      battery.look("#14181a", 0.4).box(x - 1.4, 97.9, 152.6, 12.8, 0.9, 11.6, 0.4);
      battery
        .look("#c9cece", 0.95)
        .box(x + 2, 98, 158.3, 6, 7, 0.8, 0.2)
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
    put("battery", battery, { ...more, tinted: true, pin: [17.5, 84, 62] });
    for (const [x, a, b] of [
      [16.9, 48, 148],
      [83.1, 148, 48],
    ]) {
      const side = (low, high) => [
        [x, low, a],
        [x, low, b],
        [x, high, b],
        [x, high, a],
      ];
      say("12 V  7 Ah", side(39, 62), { ...more, ink: 0.92, weight: 700, dye: ["#23292b"] });
      say(L("PLOMO-ÁCIDO SELLADA  RECICLAR", "SEALED LEAD-ACID  RECYCLE"), side(31, 36), {
        ...more,
        ink: 0.8,
        dye: ["#23292b"],
      });
      say(L("BATERÍA", "BATTERY"), side(67, 73), { ...more, ink: 0.95, weight: 700 });
    }
    for (const [text, x] of [
      ["+", 29],
      ["−", 71],
    ])
      say(text, flat(x, 98.3, 147, 9, 9), { ...more, ink: 0.85, weight: 700 });
    // Six cells in a row, each one with its plates of lead one beside the other and what keeps them from touching.
    const cells = new Solid();
    for (const k of times(6, (i) => i)) {
      const from = 25.4 + k * 24.8;
      for (const i of times(9, (n) => n))
        cells
          .look(i % 2 ? "#8d9799" : "#6d3d2b", i % 2 ? 0.75 : 0.25)
          .box(21, 11, from + i * 2.5, 58, 68, 1.3, 0.2)
          .look("#e8ebe6", 0.2)
          .box(20.4, 10, from + 1.6 + i * 2.5, 59.2, 70, 0.5, 0);
      cells.look("#a9b1b2", 0.8);
      cells.box(24, 80, from, 9, 5, 21.4, 0.8).box(67, 80, from, 9, 5, 21.4, 0.8);
      if (k < 5) cells.box(k % 2 ? 24 : 67, 82, from + 18, 9, 5, 12, 0.8); // from the end of a cell to the beginning of the next
    }
    put(null, cells, { inside: true, rides: "battery", within: "battery" });
  }

  /** Thin plates of steel, the wire around them, the strap that holds everything and where the wires begin. */
  function transformerOf(put, say) {
    const more = { inside: true, rides: "transformer", cover: true },
      coil = new Solid().look("#6a7274", 0.72);
    for (const k of times(21, (i) => i)) coil.box(18, 9, 193 + k * 2, 64, 54, 1.7, 0.2);
    for (const [from, to] of [
      [194, 180],
      [234, 249],
    ]) {
      const way = Math.sign(to - from);
      // Turn over turn, each one resting between the two that are under it.
      for (const k of times(12, (i) => i)) {
        const out = (k % 2) * 0.6;
        coil.look(k % 3 ? "#b86c34" : "#a35c2a", 0.86);
        coil.slab(
          rounded(32 - out, 15 - out, 36 + out * 2, 42 + out * 2, 9),
          from + way * k * 1.08,
          from + way * (k * 1.08 + 1.05),
          0.5,
          2,
        );
      }
      coil.look("#d8b84e", 0.35).slab(rounded(31, 27, 38, 18, 5), from, to - way * 1.4, 1.2);
    }
    coil
      .look("#aab1b2", 0.9)
      .box(16.4, 6, 206, 2, 59, 16, 0.4)
      .box(81.6, 6, 206, 2, 59, 16, 0.4)
      .box(16.4, 63, 206, 67.2, 2, 16, 0.4);
    // Its feet, with a screw in each one, and the four bolts that keep the plates together.
    coil.box(6, 4.5, 206, 12, 1.8, 16, 0.4).box(82, 4.5, 206, 12, 1.8, 16, 0.4);
    coil.look("#d3d7d6", 0.95);
    for (const x of [10.5, 89.5]) coil.round([x, 6.2, 214], 1, 2.6, 1.6, 0, 6);
    for (const x of [22.5, 77.5])
      for (const y of [13, 58.5])
        coil
          .round([x, y, 234.6], 2, 3.4, 0.5, 0, 20)
          .round([x, y, 235.1], 2, 2.4, 1.6, 0, 6)
          .round([x, y, 236.7], 2, 1.1, 0.9, 0, 12);
    // Where each plate, in the shape of an E, meets the one that closes it.
    coil.look("#2c3335", 0.4).box(18, 52.4, 234.65, 13, 0.35, 0.1, 0).box(69, 52.4, 234.65, 13, 0.35, 0.1, 0);
    // The ends of its wires, each one in its sleeve, up to the pins.
    for (const [k, color] of [
      [0, "#8a5a34"],
      [1, "#e4e6e1"],
      [2, "#b7352d"],
      [3, "#15181a"],
    ]) {
      const x = 41.6 + k * 5.6;
      coil.look(color, 0.4).hose(
        [
          [
            [x, 46, 249.4],
            [x, 53, 251],
            [x, 57, 243],
            [x, 60.5, 237],
          ],
        ],
        0.9,
        8,
        12,
      );
    }
    coil.look("#6b4a2c", 0.3).box(38, 57.5, 235, 24, 9, 1.6, 0.3);
    coil.look("#c9cece", 0.95);
    for (const k of times(4, (i) => i)) coil.box(40.4 + k * 5.6, 60, 236.4, 2.4, 9, 0.8, 0.2);
    put("transformer", coil, { ...more, tinted: true, pin: [18, 40, 214] });
    const plate = [
      [16.2, 24, 207],
      [16.2, 24, 221],
      [16.2, 30, 221],
      [16.2, 30, 207],
    ];
    say("12 / 220 V", plate, { ...more, ink: 0.85, weight: 700, dye: ["#1d2325"] });
    // Two wires around the same iron: few turns of a thick one, and many of a thin one.
    const wound = new Solid().look("#7d8587", 0.8).box(41, 11, 194, 18, 50, 40, 0.6),
      turn = (y, x, z, r, color, sides) => {
        const at = [
            [50 + x, 214],
            [50, 214 + z],
            [50 - x, 214],
            [50, 214 - z],
          ],
          corner = [
            [50 + x, 214 + z],
            [50 - x, 214 + z],
            [50 - x, 214 - z],
            [50 + x, 214 - z],
          ];
        const loop = at.map((from, i) => {
          const to = at[(i + 1) % 4],
            near = (p) => p.map((v, k) => v + (corner[i][k] - v) * 0.86);
          return [from, near(from), near(to), to].map(([a, b]) => [a, y, b]);
        });
        wound.look(color, 0.85).hose(loop, r, sides, 8);
      };
    for (const k of times(7, (i) => i)) turn(17 + k * 6.2, 13.5, 25, 2.1, "#c77a3f", 10);
    // The thin one is cut halfway, to see what is under it.
    for (const k of times(11, (i) => i)) turn(14.5 + k * 1.75, 18, 30, 0.75, "#e0a24a", 6);
    put(null, wound, { inside: true, rides: "transformer", within: "transformer" });
  }

  /** A text that lies on something, read from its side: `x` and `z` are its middle. */
  const flat = (x, y, z, wide, tall) => [
    [x - tall / 2, y, z - wide / 2],
    [x - tall / 2, y, z + wide / 2],
    [x + tall / 2, y, z + wide / 2],
    [x + tall / 2, y, z - wide / 2],
  ];
  const BOARD = 105.8; // its top
  function boardOf(put, say) {
    const inside = true,
      onBoard = { inside, rides: "board" };
    const board = new Solid().look("#17573f", 0.45).box(12, 104, 176, 76, 1.8, 92, 0.3);
    // Its lines of copper, and a drop of solder where each thing goes in.
    board.look("#2f7f5d", 0.6);
    for (const [x, z, w, d] of [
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
      [44, 206.4, 34, 1.4],
    ])
      board.box(x, BOARD - 0.1, z, w, 0.25, d, 0);
    board.look("#cfd4d2", 0.9);
    for (const [x, z] of times(26, (i) => [16 + ((i * 29) % 70), 180 + ((i * 47) % 84)]))
      board.round([x, BOARD - 0.05, z], 1, 0.9, 0.35, 0, 8);
    // Where it is screwed on.
    for (const x of [15.5, 84.5])
      for (const z of [179.5, 264.5])
        board
          .look("#c9a24a", 0.9)
          .round([x, BOARD - 0.05, z], 1, 3, 0.2, 0, 18)
          .look("#d3d7d6", 0.95)
          .round([x, BOARD, z], 1, 2.1, 1.3, 0, 6);
    // Resistors with their rings, and two diodes.
    const across = (x, z, color, rings, radius = 1.3) => {
      board.look("#c9cece", 0.9).round([x - 6.4, BOARD + radius, z], 0, 0.35, 12.8, 0, 8);
      board.look(color, 0.4).round([x - 3.6, BOARD + radius, z], 0, radius, 7.2, 0, 14);
      rings.forEach((ring, i) =>
        board.look(ring, 0.4).round([x - 2.7 + i * 1.7, BOARD + radius, z], 0, radius + 0.08, 0.8, 0, 14),
      );
    };
    for (const [z, rings] of [
      [215, ["#7a4a20", "#111111", "#c23b32", "#c79a3a"]],
      [220, ["#c23b32", "#c23b32", "#7a4a20", "#c79a3a"]],
      [225, ["#d8b84e", "#7a3f8f", "#c23b32", "#c79a3a"]],
      [230, ["#7a4a20", "#1f7a4d", "#d8792f", "#c79a3a"]],
    ])
      across(34, z, "#cdb58a", rings);
    across(70, 234, "#17191b", ["#17191b", "#17191b", "#17191b", "#d9dcd7"], 1.9);
    across(70, 240, "#17191b", ["#17191b", "#17191b", "#17191b", "#d9dcd7"], 1.9);
    // The discs that eat the spikes, and the connectors of the wires.
    for (const [x, z, color] of [
      [58, 252, "#2f6fbd"],
      [67, 252, "#2f6fbd"],
      [76, 252, "#c79a3a"],
    ])
      board.look(color, 0.4).round([x, 113, z], 2, 5, 2.4, 0, 20);
    board.look("#e4e6e1", 0.35).box(76, BOARD, 184, 8, 8, 16, 0.6).box(76, BOARD, 206, 8, 8, 12, 0.6);
    board.look("#c9cece", 0.9);
    for (const z of [187, 191, 195, 209, 213]) board.box(78.6, BOARD + 7.6, z, 2.4, 1.2, 1.4, 0.1);
    put("board", board, { ...onBoard, pin: [14, 105, 250] });
    for (const [text, x, z, wide] of [
      ["K1", 41, 195, 6],
      ["K2", 41, 210, 6],
      ["U1", 56.8, 240, 6],
      ["C1", 25, 236.5, 6],
      ["BT+", 32, 180.5, 8],
      ["BT−", 57, 180.5, 8],
      ["L", 73, 190, 3],
      ["N", 73, 212, 3],
    ])
      say(text, flat(x, BOARD + 0.35, z, wide, 3.6), { ...onBoard, ink: 0.75 });

    /** A line from the board to what goes on it, which is only seen when they are apart. */
    const drop = (name, x, z) =>
      put(
        null,
        new Solid()
          .look("#8fa3a5", 0.2)
          .hose([[0, 0.2, 0.4, 0.6].map((up) => [x, BOARD + up, z])], 0.32, 6, 14, true),
        { inside, rides: ["board", name] },
      );

    // What gets hot leans on a piece of aluminium with fins.
    const sink = new Solid().look("#9aa2a4", 0.85).box(15, BOARD, 184, 3, 25, 48, 0.4);
    for (const k of times(11, (i) => i)) sink.box(18, 107, 185 + k * 4.4, 9, 23, 1.2, 0.2);
    for (const k of times(4, (i) => i)) {
      const z = 188 + k * 11;
      sink
        .look("#131617", 0.45)
        .box(12.2, 112, z, 2.6, 9, 8, 0.4)
        .look("#c9cece", 0.9)
        .box(13, 121, z, 1, 6, 8, 0.2)
        .round([12.7, 124, z + 4], 0, 1.5, 0.5, 0, 14);
      for (const leg of [1.2, 4, 6.8]) sink.box(13.2, BOARD - 1.4, z + leg - 0.5, 0.7, 7.8, 0.9, 0.1);
    }
    put("mosfets", sink, { inside, rides: "mosfets", cover: true, tinted: true, pin: [14, 124, 208] });
    // The piece of silicon that does everything, on its copper, and its three wires.
    const silicon = new Solid();
    for (const k of times(4, (i) => i)) {
      const z = 188 + k * 11;
      silicon.look("#c77a3f", 0.85).box(14.2, 112.6, z + 0.6, 0.5, 13, 6.8, 0.1);
      silicon.look("#4a5f86", 0.95).box(13.6, 115, z + 2, 0.6, 4, 4, 0.1);
      silicon.look("#c9cece", 0.9);
      for (const leg of [1.2, 4, 6.8]) {
        silicon.box(13.2, BOARD - 1.4, z + leg - 0.5, 0.7, 9.4, 0.9, 0.1);
        const from = [13.5, 113.8, z + leg],
          to = [13.4, 116.4, z + 3 + leg * 0.25];
        silicon.hose([[from, [12.6, 114.6, z + leg], [12.4, 116.6, to[2]], to]], 0.2, 5, 6);
      }
    }
    put(null, silicon, { inside, rides: "mosfets", within: "mosfets" });
    drop("mosfets", 16.5, 186);
    drop("mosfets", 16.5, 230);

    // The relays that choose the step of the transformer.
    const relays = new Solid().look("#2467b4", 0.5),
      each = [
        [44, 186],
        [61, 186],
        [61, 208],
      ];
    for (const [x, z] of each) {
      relays.look("#2467b4", 0.5).box(x, BOARD + 0.6, z, 14, 14.4, 19, 0.8);
      relays.look("#1b4f8c", 0.5).box(x + 11.4, BOARD + 14.6, z + 1.4, 1.4, 0.6, 1.4, 0.2);
      relays.look("#c9cece", 0.9);
      for (const [a, b] of [
        [2, 3],
        [12, 3],
        [2, 16],
        [12, 16],
        [7, 16],
      ])
        relays.box(x + a - 0.4, BOARD - 2, z + b - 0.4, 0.8, 3, 0.8, 0.1);
    }
    put("relays", relays, { inside, rides: "relays", cover: true, tinted: true, pin: [52, 121, 190] });
    const works = new Solid();
    for (const [x, z] of each) {
      const y = BOARD + 1.6;
      // The wire that makes it a magnet, and the iron that it pulls down, with the contact at its other end.
      works.look("#c77a3f", 0.8).round([x + 7, y + 1, z + 6.4], 1, 4.3, 7.4, 1.8, 30);
      works
        .look("#e4e6e1", 0.35)
        .round([x + 7, y, z + 6.4], 1, 5, 1, 1.8, 30)
        .round([x + 7, y + 8.4, z + 6.4], 1, 5, 0.8, 1.8, 30);
      works.look("#aab1b2", 0.55).round([x + 7, y, z + 6.4], 1, 1.7, 9.8, 0, 20);
      works.box(x + 3, y, z + 0.9, 8, 10.6, 0.9, 0.1).box(x + 3, y + 10.4, z + 0.9, 8, 0.8, 11.6, 0.1);
      works.look("#d8b84e", 0.5);
      works.box(x + 5.6, y + 9.4, z + 12, 2.8, 0.35, 5, 0).box(x + 5.6, y + 6.4, z + 13.6, 2.8, 0.35, 4, 0);
      works.box(x + 6.4, y - 2, z + 17, 1.2, 8.6, 0.5, 0);
      works.look("#eef1f0", 0.5);
      works
        .round([x + 7, y + 8.7, z + 15.4], 1, 0.9, 0.7, 0, 14)
        .round([x + 7, y + 6.75, z + 15.4], 1, 0.9, 0.7, 0, 14);
    }
    put(null, works, { inside, rides: "relays", within: "relays" });
    for (const [x, z] of each) {
      const more = { inside, rides: "relays", cover: true };
      say(L("RELÉ 12 V", "RELAY 12 V"), flat(x + 5.4, 121, z + 9.5, 14, 3.6), { ...more, ink: 0.85 });
      say("10 A 250 V~", flat(x + 9.6, 121, z + 9.5, 12, 2.6), { ...more, ink: 0.6 });
      drop("relays", x + 7, z + 9.5);
    }

    // The small transformer that feeds the board.
    const small = new Solid().look("#3b4245", 0.6);
    for (const k of times(7, (i) => i)) small.box(40.6 + k * 0.05, 108, 247.4 + k * 1.5, 14, 11, 1.3, 0.2);
    small.look("#d8b84e", 0.4).box(43.4, BOARD, 243.6, 8.4, 14, 17.4, 1.2);
    small.look("#b26a34", 0.8).box(44.4, 108.4, 243, 6.4, 9, 18.6, 1.2);
    put(null, small, { inside, rides: "coil" });
    drop("coil", 47.6, 252);

    const caps = new Solid(),
      little = new Solid(),
      can = (into, x, z, radius, tall, color) => {
        into
          .look(color, 0.5)
          .turned([x, BOARD, z], 1, [
            [radius, 0],
            [radius, 1.6],
            [radius - 0.4, 2.2],
            [radius, 2.8],
            [radius, tall - 0.8],
            [radius - 0.6, tall],
            [radius - 1.2, tall],
          ])
          .look("#c9cece", 0.85)
          .turned([x, BOARD, z], 1, [
            [radius - 1, tall - 0.4],
            [0, tall - 0.4],
          ]);
        // The cross where it would open, and the band of its negative side.
        into.look("#7f8687", 0.7);
        const wide = radius * 1.1;
        into.box(x - wide / 2, BOARD + tall - 0.42, z - 0.2, wide, 0.12, 0.4, 0);
        into.box(x - 0.2, BOARD + tall - 0.42, z - wide / 2, 0.4, 0.12, wide, 0);
        into.look("#aeb7c9", 0.4).box(x - radius - 0.06, BOARD + 4, z - 0.9, 0.5, tall - 6, 1.8, 0);
      };
    can(caps, 33, 246, 6.4, 22, "#232b52");
    can(caps, 19.5, 246, 6.4, 22, "#232b52");
    can(little, 80, 238, 3.4, 12, "#1d2223");
    can(little, 80, 246, 3, 10, "#1d2223");
    put("caps", caps, { inside, rides: "caps", cover: true, pin: [19.5, 122, 246] });
    put(null, little, { inside, rides: "caps", cover: true, aside: true });
    // Two sheets of aluminium rolled up with paper in between.
    const rolls = new Solid();
    for (const x of [33, 19.5]) {
      for (const i of times(10, (n) => n))
        rolls
          .look(["#c9cece", "#c79f55", "#9aa5a8", "#c79f55"][i % 4], i % 2 ? 0.2 : 0.5)
          .round([x, BOARD + 3 + (i % 2) * 0.5, 246], 1, 5.6 - i * 0.5, 15.5 - (i % 2), 5.2 - i * 0.5, 30);
      rolls.look("#d3d7d6", 0.95);
      for (const side of [-1.6, 1.6]) rolls.round([x + side, BOARD - 2, 246], 1, 0.4, 8, 0, 8);
    }
    put(null, rolls, { inside, rides: "caps", within: "caps" });
    drop("caps", 33, 246);
    drop("caps", 19.5, 246);
    drop("caps", 80, 238);

    // The one that thinks, with its legs, and the crystal that keeps its time.
    const chip = new Solid().look("#101314", 0.5).box(44, BOARD + 1, 214, 11, 3.4, 26, 0.4);
    chip.look("#2a3032", 0.3).round([46.4, BOARD + 4.35, 237.4], 1, 0.9, 0.12, 0, 14);
    chip.look("#c9cece", 0.85);
    for (const k of times(10, (i) => i))
      for (const x of [42.6, 55]) {
        chip.box(x, BOARD + 1.6, 215 + k * 2.6, 1.4, 0.6, 0.9, 0.1);
        chip.box(x + (x < 50 ? 0 : 0.9), BOARD - 1.4, 215 + k * 2.6, 0.5, 3.4, 0.9, 0.1);
      }
    chip.look("#d6dbda", 0.95).slab(rounded(58.6, BOARD + 0.4, 3.6, 4.6, 1.6), 222, 232, 0.6);
    put("chip", chip, { inside, rides: "chip", cover: true, pin: [46, 110, 226] });
    say("POWERCOM", flat(48.2, BOARD + 4.5, 226, 17, 3), { inside, rides: "chip", cover: true, ink: 0.75 });
    say("UPS CPU", flat(52, BOARD + 4.5, 226, 11, 2.2), { inside, rides: "chip", cover: true, ink: 0.55 });
    // What thinks is this small: the rest is only to hold it, and its wires of gold go to each leg.
    const die = new Solid()
      .look("#b9a15c", 0.8)
      .box(46.4, BOARD + 2.1, 222.4, 6.2, 0.4, 8.4, 0.1)
      .look("#3d5a86", 0.98)
      .box(47.5, BOARD + 2.5, 224, 4, 0.5, 5.2, 0.05)
      .look("#7fa0cf", 0.98)
      .box(47.8, BOARD + 3, 224.3, 1.6, 0.06, 2, 0)
      .box(49.8, BOARD + 3, 224.3, 1.4, 0.06, 4.6, 0)
      .box(47.8, BOARD + 3, 226.8, 1.6, 0.06, 2.1, 0)
      .look("#e8c65a", 0.98);
    for (const k of times(10, (i) => i))
      for (const side of [-1, 1]) {
        const from = [49.5 + side * 1.8, BOARD + 3, 224.4 + k * 0.48],
          to = [49.5 + side * 5, BOARD + 2.4, 215.5 + k * 2.6];
        die.hose(
          [[from, [from[0] + side * 0.6, BOARD + 4.3, from[2]], [to[0] - side, BOARD + 4, to[2]], to]],
          0.1,
          5,
          8,
        );
      }
    put(null, die, { inside, rides: "chip", within: "chip" });
    drop("chip", 49, 216);
    drop("chip", 49, 238);

    const buzzer = new Solid()
      .look("#141718", 0.45)
      .turned([24, BOARD, 260], 1, [
        [5.8, 0],
        [5.8, 8.4],
        [5.2, 9.2],
        [1.5, 9.2],
        [1.3, 7],
        [0, 7],
      ])
      .look("#d9dcd7", 0.3)
      .round([24, BOARD + 9.15, 260], 1, 4.6, 0.1, 3.4, 26);
    put("buzzer", buzzer, { inside, rides: "buzzer", cover: true, tinted: true, pin: [20, 113, 262] });
    // A disc that bends with each pulse and pushes the air.
    put(
      null,
      new Solid()
        .look("#d8b84e", 0.95)
        .round([24, BOARD + 4.4, 260], 1, 5.1, 0.35, 0, 40)
        .look("#eceee9", 0.5)
        .round([24, BOARD + 4.75, 260], 1, 3.5, 0.3, 0, 36)
        .look("#c9cece", 0.95)
        .round([24, BOARD + 5.05, 260], 1, 3, 0.05, 0, 36)
        .look("#c23b32", 0.4)
        .hose(
          [
            [
              [24, BOARD + 5.1, 260],
              [22, BOARD + 7, 259],
              [20, BOARD + 5, 258],
              [20, BOARD, 257.6],
            ],
          ],
          0.25,
          6,
          10,
        )
        .look("#23282b", 0.4)
        .hose(
          [
            [
              [28.6, BOARD + 4.5, 260],
              [29, BOARD + 3, 261],
              [28.4, BOARD + 1, 262],
              [28, BOARD, 262],
            ],
          ],
          0.25,
          6,
          10,
        ),
      { inside, rides: "buzzer", within: "buzzer" },
    );
    drop("buzzer", 24, 260);
  }

  /** What is right behind its front and behind its outlets. */
  function behindOf(put) {
    const inside = true;
    // The little board of the button and the light.
    const panel = new Solid().look("#17573f", 0.45).box(12, 108, 10, 46, 30, 1.6, 0.3);
    panel.look("#1a1e20", 0.4).box(17, 119, 5.4, 12, 12, 4.8, 0.6);
    panel.look("#d5ead9", 0.5).round([47, 126, 6], 2, 2.4, 4, 0, 16);
    panel.look("#e4e6e1", 0.35).box(26, 109.4, 11.6, 14, 5, 5, 0.5);
    put(null, panel, { inside, rides: "panel" });
    // The one of Powercom, which talks to the PC.
    const z = D - 22,
      bridge = new Solid()
        .look("#1b4f8c", 0.45)
        .box(16, 107, z, 28, 26, 1.6, 0.3)
        .look("#c9cece", 0.95)
        .box(24.4, 114.6, z + 1.6, 11.2, 10.4, 15, 0.5)
        .look("#101314", 0.5)
        .box(17.6, 109, z + 1.6, 5, 9, 1.6, 0.3)
        .box(37.4, 116, z + 1.6, 5, 6, 1.4, 0.3)
        .look("#e4e6e1", 0.35)
        .box(24, 108, z - 5, 12, 5, 5, 0.5);
    bridge.look("#d6dbda", 0.95).slab(rounded(37.4, 109, 5, 3, 1.4), z + 1.6, z + 4.4, 0.4);
    // The mouth where the plug goes, its tongue, and what the board has around.
    bridge
      .look("#0b0e0f", 0.2)
      .box(25.4, 115.6, z + 16.2, 9.2, 8.4, 0.5, 0)
      .look("#e4e6e1", 0.4)
      .box(27.2, 118.2, z + 14, 5.6, 3.2, 2.9, 0.3)
      .look("#d8b84e", 0.5);
    for (const x of [28, 31]) for (const y of [118, 121.3]) bridge.box(x, y, z + 14.4, 1, 0.25, 2.4, 0);
    for (const k of times(6, (i) => i)) {
      const y = 109.8 + k * 1.35;
      bridge
        .look("#c9cece", 0.6)
        .box(16.7, y, z + 1.6, 0.9, 0.5, 0.7, 0)
        .box(22.6, y, z + 1.6, 0.9, 0.5, 0.7, 0);
      bridge.look("#5d92d0", 0.4).box(22.6 + (k % 2) * 0.4, y, z + 1.55, 5 + k * 0.6, 0.35, 0.15, 0);
    }
    for (const [x, y, color] of [
      [18, 121, "#23282b"],
      [18, 124, "#23282b"],
      [18, 127, "#a98a5a"],
      [38, 125, "#23282b"],
      [41, 125, "#a98a5a"],
      [38, 128.4, "#23282b"],
    ])
      bridge
        .look("#c9cece", 0.6)
        .box(x - 0.6, y, z + 1.6, 3.4, 1.5, 0.7, 0.1)
        .look(color, 0.35)
        .box(x, y, z + 1.6, 2.2, 1.5, 0.9, 0.1);
    for (const x of [17.6, 42.4])
      bridge.look("#c9a24a", 0.6).round([x, 131.4, z + 1.55], 2, 1.4, 0.2, 0.7, 18);
    put("bridge", bridge, { inside, rides: "bridge", pin: [18, 118, z + 3] });
    // The back of each outlet, the fuse and where the cable comes in: they stay with the back.
    const back = new Solid();
    OUTLETS.forEach(([x, y], i) => {
      back.look(i ? "#1a1e20" : "#c3c6c1", 0.4).box(x - 14, y - 13, D - 18, 28, 26, 16, 1.4);
      back.look("#c9a24a", 0.9);
      for (const [a, b] of [
        [-7, 0],
        [5, 6],
        [5, -6],
      ])
        back.box(x + a - 2.4, y + b - 0.4, D - 25, 4.8, 0.9, 8, 0.2);
    });
    back
      .look("#15181a", 0.45)
      .round([73, 17, D - 22], 2, 6.4, 20, 0, 24)
      .look("#c9a24a", 0.9)
      .box(70, 16.6, D - 28, 6, 0.9, 7, 0.2)
      .look("#101213", 0.45)
      .round([50, 17, D - 10], 2, 8, 8, 0, 24);
    put(null, back, { inside });
  }

  // Red and black from the battery, and the colours of the mains: brown, light blue, and green for the earth.
  function wiresOf(put) {
    const wire = (rides, color, r, ...curve) =>
      put(null, new Solid().look(color, 0.4).hose([curve], r, 10, 22, true), { inside: true, rides });
    const [bat, coil, main, still] = ["battery", "transformer", "board", "still"];
    wire([bat, main], "#b7352d", 2.1, [29, 107, 158], [29, 130, 162], [34, 124, 176], [36, 106, 186]);
    wire([bat, main], "#15181a", 2.1, [71, 107, 158], [71, 132, 162], [64, 124, 174], [58, 106, 183]);
    wire([coil, main], "#8a5a34", 1.4, [42, 68, 237], [40, 86, 262], [66, 100, 262], [80, 112, 212]);
    wire([coil, main], "#e4e6e1", 1.4, [47, 68, 237], [46, 82, 268], [72, 96, 268], [80, 112, 208]);
    wire([coil, main], "#b7352d", 1.4, [53, 68, 237], [54, 78, 272], [76, 92, 272], [81, 112, 196]);
    wire([still, main], "#8a5a34", 1.6, [50, 20, 268], [56, 46, 254], [90, 74, 254], [80, 112, 192]);
    wire([still, main], "#4c95d6", 1.6, [54, 18, 268], [62, 44, 256], [94, 70, 256], [80, 112, 188]);
    wire([still, still], "#7aa63a", 1.6, [46, 16, 268], [30, 34, 254], [22, 62, 254], [24, 84, 256]);
    wire(["panel", main], "#9aa2a4", 1.5, [33, 112, 17], [33, 109, 60], [33, 112, 130], [36, 107, 182]);
    wire(["bridge", main], "#9aa2a4", 1.3, [30, 110, 251], [30, 116, 240], [38, 122, 240], [40, 107, 240]);
  }

  const LED = [47, 126, -2.6];
  /** The cut of an edge, from its side to its front. */
  const bend = (r) =>
    times(5, (i) => [r - r * Math.sin((i / 4) * 1.5708), r - r * Math.cos((i / 4) * 1.5708)]);
  /** The cable that comes from the wall, seen from the UPS. */
  const MAINS = [
    [
      [50, 17, D + 8],
      [50, 17, D + 46],
      [34, 4, D + 52],
      [6, 3.9, D + 58],
    ],
    [
      [6, 3.9, D + 58],
      [-30, 3.8, D + 66],
      [-90, 3.8, D + 20],
      [-250, 3.8, D - 10],
    ],
  ];
  const USB = [
    [
      [30, 120, D + 28],
      [30, 121, D + 44],
      [4, 138, D + 42],
      [-10, 108, D + 22],
    ],
    [
      [-10, 108, D + 22],
      [-20, 84, D + 8],
      [-18, 8, D - 2],
      [-44, 2, D - 16],
    ],
    [
      [-44, 2, D - 16],
      [-80, 2, D - 35],
      [-150, 2, D - 64],
      [-250, 2, D - 82],
    ],
  ];
  /** The one of what is plugged into an outlet: it falls to the table and goes away beside the others. */
  const cableOf = (i) => {
    const [x, y] = OUTLETS[i],
      z = D + 34,
      out = [22, 0, 34, 12][i],
      land = [x + 30, 2.8, z + 42 + out],
      way = [150, 0, 92 + [18, -22, 30, 0][i]];
    return [
      [[x, y, z], [x, y, z + 34], [x + 8, 3, z + 36 + out], land],
      [land, ...[0.25, 0.7, 1.25].map((far) => land.map((v, k) => v + way[k] * far))],
    ];
  };
  /** Where the electricity goes, by the name of each stretch. */
  const reversed = (curves) => curves.map((c) => [...c].reverse()).reverse();
  const HUB = [50, 106, D - 34];
  const PATHS = {
    wall: reversed(MAINS),
    inlet: [[[50, 17, D + 8], [50, 22, D - 20], [50, 60, D - 20], HUB]],
    // Through the transformer, when it corrects.
    core: [
      [
        [50, 17, D + 8],
        [50, 18, D - 8],
        [50, 30, D - 20],
        [50, 34, D - 32],
      ],
    ],
    lift: [[[50, 34, D - 32], [50, 38, D - 100], [50, 96, D - 96], HUB]],
    surge: [
      [
        [50, 17, D - 6],
        [40, 30, D - 16],
        [29, 60, D - 16],
        [29, 90, D],
      ],
    ],
    charge: [
      [
        [36, 107, 190],
        [34, 124, 176],
        [29, 130, 162],
        [29, 107, 158],
      ],
    ],
    drain: [
      [
        [29, 107, 158],
        [29, 130, 162],
        [34, 124, 176],
        [36, 107, 190],
      ],
    ],
    ...Object.fromEntries(
      [1, 2, 3].map((i) => {
        const [x, y] = OUTLETS[i];
        return [`feed${i}`, [[HUB, [50, 100, D - 16], [x, y + 14, D - 14], [x, y, D]]]];
      }),
    ),
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`out${i}`, cableOf(i)])),
  };
  /** The parts where each stretch begins and ends, for when they are apart. The rest does not move. */
  const TIES = {
    inlet: ["still", "board"],
    core: ["still", "transformer"],
    lift: ["transformer", "board"],
    charge: ["board", "battery"],
    drain: ["battery", "board"],
    ...Object.fromEntries([1, 2, 3].map((i) => [`feed${i}`, ["board", "still"]])),
  };
  /** A place along a stretch, from 0 to 1, with the parts taken apart by `k`. */
  const along = (path, t, k = 0) => {
    const curves = PATHS[path],
      at = Math.min(t * curves.length, curves.length - 1e-6),
      place = bezier(curves[Math.floor(at)], at % 1);
    if (!k || !TIES[path]) return place;
    const [from, to] = TIES[path].map((name) => apart(name, k));
    return place.map((v, i) => v + from[i] + (to[i] - from[i]) * smooth(0, 1, t));
  };

  return { model, along, apart, LED, OUTLETS };
})();
