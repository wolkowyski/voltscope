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
   * Each thing has a `key`, and what it does with its light. `names`: what is plugged into each outlet.
   * `linked`: its USB cable is in its place.
   */
  function model(names, linked = true) {
    const pieces = [],
      put = (key, solid, more = {}) => pieces.push({ key, solid, ...more });
    const say = (text, corners, more = {}) => {
      const { shell, inside, ...label } = more;
      put(null, null, { shell, inside, label: { text, corners, weight: 600, ink: 0.62, ...label } });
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
    };
  }

  /** What is around it, which can be seen through. */
  function caseOf(put, say) {
    const heights = [
      ...times(18, (i) => i * 2),
      ...[44, 64, 80, 86, 87.4, 88, 88.6, 89.4, 90, 90.6, 92, 98, 104],
      ...times(18, (i) => 106 + i * 2),
    ];
    const shell = new Solid().look(BLACK, 0.45),
      from = 15,
      long = 140,
      zs = times(long, (i) => from + (i * (D - from)) / (long - 1));
    const side = (way, y, z) => [W / 2 + way * (halfAt(y) - cutAt(z, y)), y, z];
    const deep = (i, j) => Math.min(cutAt(zs[i], heights[j]) / 5.5, 0.85);
    for (const way of [1, -1])
      shell.skin(long, heights.length, (i, j) => side(way, heights[j], zs[i]), -way, deep);
    for (const y of [0, H]) shell.skin(long, 2, (i, j) => side(j ? 1 : -1, y, zs[i]), y ? -1 : 1);
    // Its front is a cap with the edges cut.
    const nose = (y) => (2.4 * Math.abs(y - SEAM)) / SEAM,
      rows = [0, 1, 3, 40, 80, 88, SEAM, 90, 100, 120, 137, 139, H],
      groove = (y) => (y === SEAM ? 1 : 0);
    const rim = [...[14, 6, 4.5].map((z) => [z, 0]), ...bend(3.6)];
    const cap = (way, y, [z, inset]) => [
      W / 2 + way * (halfAt(y) - inset - groove(y)),
      y,
      z + nose(y) * (1 - z / 14),
    ];
    for (const way of [1, -1]) shell.skin(rim.length, rows.length, (i, j) => cap(way, rows[j], rim[i]), way);
    shell.skin(2, rows.length, (i, j) => cap(i ? 1 : -1, rows[j], rim.at(-1)), 1);
    for (const y of [0, H]) shell.skin(2, rim.length, (i, j) => cap(i ? 1 : -1, y, rim[j]), y ? -1 : 1);
    shell.boxes.push([0, 0, 0, W, H, D]);
    put(null, shell, { shell: true });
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
    put(null, new Solid().look("#050606", 0.3).bar(11, 113, 0.5, 17, 0.5, -0.72, -1), { shell: true });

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
    put("button", button, { shell: true, pin: [bx, by, -1] });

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
    put("led", led, { shell: true, pin: [...LED] });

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

    const battery = new Solid()
      .look("#2b3134", 0.42)
      .box(17.5, 6, 22, 65, 86, 151, 2.5)
      .look("#23282b", 0.42)
      .box(16.8, 91, 21.3, 66.4, 7, 152.4, 2)
      .look("#1c2123", 0.4);
    for (const k of times(6, (i) => i)) battery.box(24, 97.6, 34 + k * 17, 52, 1.2, 9, 0.5); // the caps of its six cells
    for (const [x, color] of [
      [24, "#c23b32"],
      [66, "#15181a"],
    ]) {
      battery.look("#c9cece", 0.95).box(x + 2.6, 98, 158, 4.8, 7.5, 0.9, 0.2);
      battery.look(color, 0.45).box(x, 100, 155.6, 10, 8.5, 6, 1.6);
    }
    battery.look("#d9dcd7", 0.25).box(17.1, 28, 42, 0.5, 46, 112, 0.2).box(82.4, 28, 42, 0.5, 46, 112, 0.2);
    battery.look("#b01637", 0.3).box(17, 66, 42, 0.5, 8, 112, 0.2).box(82.5, 66, 42, 0.5, 8, 112, 0.2);
    put("battery", battery, { inside, tinted: true, pin: [17.5, 84, 62] });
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
      say("12 V  7 Ah", side(39, 62), { inside, ink: 0.92, weight: 700, dye: ["#23292b"] });
      say("PLOMO-ÁCIDO SELLADA  RECICLAR", side(31, 36), { inside, ink: 0.8, dye: ["#23292b"] });
      say("BATERÍA", side(67, 73), { inside, ink: 0.95, weight: 700 });
    }

    // Thin plates of steel, the wire around them and the strap that holds everything.
    const coil = new Solid().look("#6a7274", 0.72);
    for (const k of times(21, (i) => i)) coil.box(18, 9, 193 + k * 2, 64, 54, 1.7, 0.2);
    for (const [from, to] of [
      [194, 180],
      [234, 249],
    ]) {
      const way = Math.sign(to - from);
      coil.look("#b26a34", 0.8);
      for (const k of times(6, (i) => i))
        coil.slab(
          rounded(32 - (k % 2) * 0.7, 15 - (k % 2) * 0.7, 36 + (k % 2) * 1.4, 42 + (k % 2) * 1.4, 9),
          from + way * k * 2.1,
          from + way * (k * 2.1 + 2),
          0.8,
          2,
        );
      coil.look("#d8b84e", 0.35).slab(rounded(31, 27, 38, 18, 5), from, to - way * 1.4, 1.2);
    }
    coil
      .look("#aab1b2", 0.9)
      .box(16.4, 6, 206, 2, 59, 16, 0.4)
      .box(81.6, 6, 206, 2, 59, 16, 0.4)
      .box(16.4, 63, 206, 67.2, 2, 16, 0.4);
    coil.box(8, 4.5, 206, 10, 1.8, 16, 0.4).box(82, 4.5, 206, 10, 1.8, 16, 0.4);
    put("transformer", coil, { inside, tinted: true, pin: [18, 40, 214] });

    const board = new Solid().look("#17573f", 0.45).box(12, 104, 176, 76, 1.8, 92, 0.3);
    // Its lines of solder, seen from the side of the parts.
    board.look("#2f7f5d", 0.6);
    for (const [x, z, w, d] of [
      [16, 236, 60, 1],
      [40, 180, 1, 54],
      [78, 180, 1, 80],
      [16, 262, 40, 1],
      [58, 212, 1, 48],
    ])
      board.box(x, 105.7, z, w, 0.25, d, 0);
    // What gets hot leans on a piece of aluminium with fins.
    board.look("#9aa2a4", 0.85).box(15, 105.8, 184, 3, 25, 48, 0.4);
    for (const k of times(9, (i) => i)) board.box(18, 107, 185.5 + k * 5.4, 9, 23, 1.4, 0.2);
    for (const k of times(4, (i) => i))
      board
        .look("#131617", 0.45)
        .box(12.2, 112, 188 + k * 11, 2.6, 9, 8, 0.4)
        .look("#c9cece", 0.9)
        .box(13, 121, 188 + k * 11, 1, 6, 8, 0.2);
    // The relays that choose the step of the transformer.
    board.look("#2467b4", 0.5);
    for (const x of [44, 61]) board.box(x, 105.8, 186, 14, 15, 19, 0.8);
    board.box(61, 105.8, 208, 14, 15, 19, 0.8);
    board
      .look("#d8b84e", 0.4)
      .box(42, 105.8, 246, 17, 13, 14, 1.5)
      .look("#3b4245", 0.5)
      .box(40.6, 108, 249, 19.8, 8, 8, 0.6);
    const can = (x, z, r, tall, color) =>
      board
        .look(color, 0.5)
        .turned([x, 105.8, z], 1, [
          [r, 0],
          [r, tall - 0.8],
          [r - 0.6, tall],
          [r - 1.2, tall],
        ])
        .look("#c9cece", 0.85)
        .turned([x, 105.8, z], 1, [
          [r - 1, tall - 0.4],
          [0, tall - 0.4],
        ]);
    can(33, 246, 6.4, 22, "#232b52");
    can(20, 246, 6.4, 22, "#232b52");
    can(68, 236, 4, 13, "#1d2223");
    can(76, 240, 3, 10, "#1d2223");
    board.look("#101314", 0.45).box(44, 105.8, 214, 11, 3, 26, 0.4);
    board.look("#c9cece", 0.85);
    for (const k of times(9, (i) => i))
      for (const x of [42.6, 55]) board.box(x, 105.8, 215.4 + k * 2.7, 1.4, 1.6, 1, 0.1);
    for (const [x, z, color] of [
      [64, 254, "#2f6fbd"],
      [72, 254, "#c79a3a"],
    ])
      board.look(color, 0.4).round([x, 113, z], 2, 5, 2.4, 0, 20);
    board.look("#e4e6e1", 0.35).box(76, 105.8, 184, 8, 8, 16, 0.6).box(76, 105.8, 206, 8, 8, 12, 0.6);
    put("board", board, { inside, pin: [30, 128, 206] });
    for (const [x, z] of [
      [44, 186],
      [61, 186],
      [61, 208],
    ])
      say(
        "RELÉ 12 V",
        [
          [x + 2, 120.9, z + 14],
          [x + 12, 120.9, z + 14],
          [x + 12, 120.9, z + 10],
          [x + 2, 120.9, z + 10],
        ],
        { inside, ink: 0.8 },
      );

    // Red and black from the battery, and the colours of the mains: brown, light blue, and green for the earth.
    const wires = new Solid(),
      wire = (color, r, ...curve) => wires.look(color, 0.4).hose([curve], r, 10, 22);
    wire("#b7352d", 2.1, [29, 107, 158], [29, 130, 162], [34, 124, 176], [36, 107, 190]);
    wire("#15181a", 2.1, [71, 107, 158], [71, 132, 162], [64, 124, 174], [58, 107, 184]);
    wire("#8a5a34", 1.4, [40, 62, 240], [40, 84, 262], [66, 100, 262], [80, 112, 212]);
    wire("#e4e6e1", 1.4, [46, 62, 240], [46, 80, 268], [72, 96, 268], [80, 112, 208]);
    wire("#b7352d", 1.4, [54, 62, 240], [54, 76, 272], [76, 92, 272], [81, 112, 196]);
    wire("#8a5a34", 1.6, [50, 20, 272], [56, 46, 262], [88, 74, 262], [80, 112, 192]);
    wire("#4c95d6", 1.6, [54, 18, 272], [62, 44, 266], [92, 70, 266], [80, 112, 188]);
    wire("#7aa63a", 1.6, [46, 16, 272], [34, 40, 268], [26, 70, 268], [29, 84, 275]);
    put(null, wires, { inside });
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
  /** A place along a stretch, from 0 to 1. */
  const along = (path, t) => {
    const curves = PATHS[path],
      at = Math.min(t * curves.length, curves.length - 1e-6);
    return bezier(curves[Math.floor(at)], at % 1);
  };

  return { model, along, LED, OUTLETS };
})();
