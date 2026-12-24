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
  const model = (names, linked = true) =>
    modelOf((put, say) => {
      caseOf(put, say);
      backOf(put, say, names);
      if (linked) put("usb", usbPlug(), { pin: [30, 120, BACK + 12] });
      Inside.fill(put, say, { W, D, OUTLETS });
      wiresOf(put);
    });
  /** The parts that are also drawn alone, without having to make the rest. */
  const alone = { battery: () => modelOf(Inside.batteryOf) };
  function modelOf(fill) {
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
    fill(put, say);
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

  return { model, alone, along, apart, LED, OUTLETS };
})();
