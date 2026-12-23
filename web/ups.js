/**
 * The UPS in three dimensions: where each thing goes, in millimetres and taken from the photos and the
 * measures of the maker.
 *
 * x: from left to right for whoever looks at its outlets. y: up. z: from its front to its outlets.
 */
const Ups = (() => {
  const { times, smooth, bezier, Solid } = Solids;
  const W = 100,
    H = 140,
    D = 278,
    SEAM = 89; // the measures of the manual, and where its two halves meet
  const BLACK = "#1a1d1f",
    DEEP = "#131617",
    WHITE = "#e4e5e2";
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

  /** Each thing has a `key`, and what it does with its light. `names`: what is plugged into each outlet. */
  function model(names) {
    const pieces = [],
      put = (key, solid, more = {}) => pieces.push({ key, solid, ...more });
    const heights = [
      ...times(18, (i) => i * 2),
      44,
      64,
      80,
      86,
      87.4,
      88,
      88.6,
      89.4,
      90,
      90.6,
      92,
      98,
      104,
      ...times(18, (i) => 106 + i * 2),
    ];
    const shell = new Solid().look(BLACK, 0.42),
      from = 15,
      long = 124;
    const zs = times(long, (i) => from + (i * (D - from)) / (long - 1));
    for (const side of [1, -1])
      shell.skin(
        long,
        heights.length,
        (i, j) => [W / 2 + side * (halfAt(heights[j]) - cutAt(zs[i], heights[j])), heights[j], zs[i]],
        -side,
      );
    for (const y of [0, H])
      shell.skin(
        long,
        2,
        (i, j) => [W / 2 + (j ? 1 : -1) * (halfAt(y) - cutAt(zs[i], y)), y, zs[i]],
        y ? -1 : 1,
      );
    // Its front is a cap with the edges cut.
    const nose = (y) => (2.4 * Math.abs(y - SEAM)) / SEAM,
      rows = [0, 3, 40, 80, 88, SEAM, 90, 100, 120, 137, H],
      groove = (y) => (y === SEAM ? 1 : 0);
    const rim = [
      [14, 0],
      [4.5, 0],
      [1.4, 1.2],
      [0, 3.6],
    ];
    for (const side of [1, -1])
      shell.skin(
        rim.length,
        rows.length,
        (i, j) => [
          W / 2 + side * (halfAt(rows[j]) - rim[i][1] - groove(rows[j])),
          rows[j],
          rim[i][0] + nose(rows[j]) * (1 - rim[i][0] / 14),
        ],
        side,
      );
    shell.skin(
      2,
      rows.length,
      (i, j) => [W / 2 + (i ? 1 : -1) * (halfAt(rows[j]) - 3.6), rows[j], nose(rows[j]) + groove(rows[j])],
      1,
    );
    for (const y of [0, H])
      shell.skin(
        2,
        rim.length,
        (i, j) => [
          W / 2 + (i ? 1 : -1) * (halfAt(y) - rim[j][1]),
          y,
          rim[j][0] + nose(y) * (1 - rim[j][0] / 14),
        ],
        y ? -1 : 1,
      );
    shell.boxes.push([0, 0, 0, W, H, D]);
    put(null, shell, { shell: true });
    // So that nothing shows through its joints.
    put(null, new Solid().look("#0a0c0d", 0.1).box(8, 3, 6, W - 16, H - 6, D - 10, 0), {
      shell: true,
      core: true,
    });

    const front = new Solid().look(DEEP, 0.55);
    front.look("#1b1f21", 0.5).box(18, 5, -0.2, 64, 15, 3, 1.4); // the step under the badge
    put(null, front, { shell: true });
    const button = new Solid().look("#1a1d1f", 0.55),
      [bx, by] = [22, 126],
      lean = -3.8;
    for (const [grow, z, color, gloss] of [
      [1.1, 0.35, "#0b0d0e", 0.3],
      [0, -0.35, "#2a2f31", 0.6],
    ])
      button
        .look(color, gloss)
        .quad(
          [bx - 5.4 - grow, by - 5.6 - lean - grow, z],
          [bx + 5.4 + grow, by - 5.6 + lean - grow, z],
          [bx + 5.4 + grow, by + 5.6 + lean + grow, z],
          [bx - 5.4 - grow, by + 5.6 - lean + grow, z],
          [0, 0, -1],
        );
    button
      .look("#8d9698", 0.4)
      .round([bx, by, -0.7], 2, 2.5, 0.3, 1.9)
      .boxes.push([bx - 6, by - 10, -1, bx + 6, by + 10, 2]);
    put("button", button, { shell: true, pin: [bx, by, -1] });
    put(
      "led",
      new Solid()
        .look("#0b0d0e", 0.6)
        .round([47, 126, -0.4], 2, 3.6, 1.6, 2.7)
        .look("#cfe8d6", 0.4, 1)
        .round([47, 126, -1.1], 2, 2.7, 1.6),
      { shell: true, pin: [47, 126, -1.4] },
    );
    put(null, new Solid().look("#07090a", 0.9).box(30, 24, -0.9, 35, 14, 2, 1), { shell: true });
    put(null, null, {
      shell: true,
      label: {
        text: "TRV",
        corners: [
          [62.5, 26, -1.1],
          [32.5, 26, -1.1],
          [32.5, 36, -1.1],
          [62.5, 36, -1.1],
        ],
        weight: 800,
        ink: 0.92,
      },
    });

    /* What is behind it, which stays when the rest lets see through. */
    const back = new Solid().look(BLACK, 0.4);
    back.skin(2, rows.length, (i, j) => [W / 2 + (i ? 1 : -1) * halfAt(rows[j]), rows[j], D], -1);
    back
      .look("#1c2022", 0.35)
      .box(7, 5, D - 3, 86, 130, 3.2, 0.6)
      .look(BLACK, 0.45)
      .box(10, 109, D, 80, 21, 1.1, 0.8)
      .box(10, 7, D, 80, 21, 1.1, 0.8);
    back
      .look("#aab0b1", 0.95)
      .round([44, 120, BACK], 2, 2.7, 1.8)
      .look("#3a4042", 0.5)
      .bar(44, 120, BACK + 1.9, 3.6, 0.7, 0.5);
    // The line around the outlets that have the battery behind them.
    back.look("#b9c0c0", 0.2);
    const outline = [
      [53, 107],
      [93, 107],
      [93, 31],
      [8, 31],
      [8, 70],
      [53, 70],
      [53, 107],
    ];
    outline.slice(1).forEach(([x, y], i) => {
      const [X, Y] = outline[i];
      back.bar(
        (x + X) / 2,
        (y + Y) / 2,
        BACK + 0.15,
        Math.hypot(x - X, y - Y) + 0.5,
        0.5,
        x === X ? Math.PI / 2 : 0,
      );
    });
    back.boxes.push([0, 0, D - 3, W, H, D]);
    put(null, back);
    const say = (text, corners, more) =>
        put(null, null, { label: { text, corners, weight: 600, ink: 0.62, ...more } }),
      z = BACK + 0.2;
    say("SOLO SOBRETENSIÓN", [
      [50.4, 74, z],
      [50.4, 106, z],
      [47, 106, z],
      [47, 74, z],
    ]);
    say("UPS", [
      [57.4, 85, z],
      [57.4, 95, z],
      [54, 95, z],
      [54, 85, z],
    ]);
    say("VER CARGA MÁXIMA EN ETIQUETA INFERIOR", [
      [14, 66.2, z],
      [88, 66.2, z],
      [88, 69, z],
      [14, 69, z],
    ]);

    put(
      "usb",
      new Solid()
        .look("#c3c8c8", 0.95)
        .box(24, 114.5, BACK + 0.8, 12, 11, 2, 0.5)
        .look("#0c0e0f", 0.3)
        .box(25.2, 115.7, BACK + 2.1, 9.6, 8.6, 0.8, 0.2)
        .look("#d9dcda", 0.4)
        .box(27.4, 117.6, BACK + 2.4, 5.2, 4.4, 0.8, 0.2)
        .look("#1a1d1f", 0.4)
        .box(24.6, 115.1, BACK + 2.8, 10.8, 9.8, 15, 1.4)
        .hose(
          [
            [
              [30, 120, 294],
              [30, 121, 310],
              [4, 136, 312],
              [-10, 108, 296],
            ],
            [
              [-10, 108, 296],
              [-20, 84, 284],
              [-18, 8, 276],
              [-44, 2, 262],
            ],
            [
              [-44, 2, 262],
              [-80, 2, 243],
              [-150, 2, 214],
              [-250, 2, 196],
            ],
          ],
          1.9,
        ),
      { pin: [30, 120, BACK + 10] },
    );

    OUTLETS.forEach(([x, y, way], i) => {
      const key = i ? "outlets" : "surge",
        plate = new Solid()
          .look(i ? "#17191a" : WHITE, i ? 0.35 : 0.5)
          .box(x - 16.5, y - 15.5, BACK, 33, 31, 3.2, 2.6);
      plate.look(i ? "#0c0e0f" : "#c9cbc7", 0.3).box(x - 14.5, y - 13.5, BACK + 2.4, 29, 27, 0.9, 1.4);
      put(key, plate, { outlet: i, pin: [x, y, FACE] });
      const slots = new Solid().look("#050606", 0.1, 1);
      slots
        .bar(x - way * 8.5, y, FACE, 9, 2.4, 0)
        .bar(x + way * 5.5, y + 6.6, FACE, 9, 2.4, -way * 0.52)
        .bar(x + way * 5.5, y - 6.6, FACE, 9, 2.4, way * 0.52);
      put(key, slots, { outlet: i, live: true });
      if (!names[i]) return;
      const plug = new Solid()
        .look(i ? "#2c3133" : "#b9bcb8", 0.45)
        .box(x - 13, y - 12, FACE + 0.1, 26, 24, 5, 3)
        .box(x - 9, y - 8, FACE + 4, 18, 16, 15, 4);
      plug.look(i ? "#2c3133" : "#8b908e", 0.4).hose(cableOf(i), 2.7);
      put(key, plug, { outlet: i });
    });

    const gland = new Solid()
      .look("#101213", 0.4)
      .round([50, 17, BACK], 2, 7.2, 7)
      .look("#1b1f20", 0.4)
      .round([50, 17, BACK + 7], 2, 5.2, 6);
    put("wall", gland.hose(MAINS, 3.7, 12), { pin: bezier(MAINS[1], 0.35) });
    const fuse = new Solid()
      .look("#0d0f10", 0.5)
      .round([73, 17, BACK], 2, 6.4, 3.4)
      .look("#202426", 0.5)
      .round([73, 17, BACK + 3.4], 2, 4.2, 4.6);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      fuse
        .look("#33393b", 0.4)
        .box(72.4 + Math.cos(a) * 5.4, 16.4 + Math.sin(a) * 5.4, BACK, 1.2, 1.2, 3.8, 0.2);
    }
    put("fuse", fuse, { pin: [73, 17, BACK + 8] });

    /* Inside: only the kind of parts and their size are real, not their exact place. */
    const battery = new Solid()
      .look("#3b4245", 0.35)
      .box(17.5, 6, 22, 65, 88, 151, 2.5)
      .look("#2d3336", 0.35)
      .box(18.5, 94, 23, 63, 6, 149, 2);
    battery
      .look("#c23b32", 0.4)
      .box(24, 100, 152, 8, 6, 12, 1)
      .look("#1a1c1d", 0.4)
      .box(68, 100, 152, 8, 6, 12, 1);
    put("battery", battery, { inside: true, tinted: true, pin: [17.5, 58, 90] });
    for (const [face, x] of [
      ["left", 17.3],
      ["right", 82.7],
    ]) {
      const [a, b] = face === "left" ? [48, 148] : [148, 48];
      put("battery", null, {
        inside: true,
        label: {
          text: "12 V  7 Ah",
          corners: [
            [x, 44, a],
            [x, 44, b],
            [x, 66, b],
            [x, 66, a],
          ],
          weight: 600,
          ink: 0.85,
        },
      });
    }
    const coil = new Solid().look("#4d5355", 0.75);
    for (let k = 0; k < 15; k++) coil.box(20, 8, 186 + k * 3.6, 60, 58, 2.9, 0.4);
    coil
      .look("#a8622f", 0.7)
      .box(32, 14, 180, 36, 46, 66, 7)
      .look("#d0b36a", 0.3)
      .box(31, 24, 179, 38, 26, 68, 7);
    put("transformer", coil, { inside: true, pin: [20, 40, 214] });
    const board = new Solid().look("#1f5a44", 0.35).box(13, 104, 178, 74, 1.8, 88, 0.3);
    for (const [x, zz, w, d, h, color, gloss] of [
      [20, 186, 16, 40, 20, "#6f7678", 0.8],
      [42, 190, 14, 18, 15, "#1d5fa8", 0.4],
      [60, 190, 18, 18, 14, "#1d5fa8", 0.4],
      [42, 216, 10, 10, 5, "#101314", 0.4],
      [60, 218, 22, 8, 4, "#101314", 0.4],
      [44, 240, 30, 12, 9, "#a9a79d", 0.3],
    ])
      board.look(color, gloss).box(x, 105.8, zz, w, h, d, 0.8);
    board.look("#23282a", 0.6);
    for (const x of [22, 34]) board.round([x, 105.8, 246], 1, 5.2, 18);
    put("board", board, { inside: true, pin: [30, 126, 206] });
    const wires = new Solid()
      .look("#b7352d", 0.4)
      .hose(
        [
          [
            [28, 106, 160],
            [28, 126, 162],
            [34, 122, 176],
            [36, 108, 184],
          ],
        ],
        1.9,
        8,
      )
      .look("#16191a", 0.4)
      .hose(
        [
          [
            [72, 106, 160],
            [72, 126, 162],
            [64, 122, 176],
            [62, 108, 184],
          ],
        ],
        1.9,
        8,
      );
    put(null, wires, { inside: true });

    return {
      pieces,
      box: [
        [-6, 0, 0],
        [W + 14, H, D + 44],
      ],
      middle: [W / 2, H / 2 - 4, D / 2 + 12],
    };
  }
  /** The cable that comes from the wall, seen from the UPS. */
  const MAINS = [
    [
      [50, 17, D + 8],
      [50, 17, D + 46],
      [34, 4, D + 52],
      [6, 3.8, D + 58],
    ],
    [
      [6, 3.8, D + 58],
      [-30, 3.6, D + 66],
      [-90, 3.6, D + 20],
      [-250, 3.6, D - 10],
    ],
  ];
  /** The one of what is plugged into an outlet: it falls to the table and goes away beside the others. */
  const cableOf = (i) => {
    const [x, y] = OUTLETS[i],
      z = D + 22,
      land = [x + 30, 2.8, z + 46 + [22, 0, 34, 12][i]],
      way = [150, 0, 92 + [18, -22, 30, 0][i]];
    return [
      [[x, y, z], [x, y, z + 40], [x + 8, 3, z + 40 + [22, 0, 34, 12][i]], land],
      [
        land,
        land.map((v, k) => v + way[k] * 0.25),
        land.map((v, k) => v + way[k] * 0.7),
        land.map((v, k) => v + way[k] * 1.25),
      ],
    ];
  };
  /** Where the electricity goes, by the name of each stretch. */
  const reversed = (curves) => curves.map((c) => [...c].reverse()).reverse();
  const PATHS = {
    wall: reversed(MAINS),
    inlet: [
      [
        [50, 17, D + 8],
        [50, 22, D - 20],
        [50, 60, D - 20],
        [50, 106, D - 34],
      ],
    ],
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
        [36, 108, 184],
        [34, 122, 176],
        [28, 126, 162],
        [28, 106, 160],
      ],
    ],
    drain: [
      [
        [28, 106, 160],
        [28, 126, 162],
        [34, 122, 176],
        [36, 108, 184],
      ],
    ],
    ...Object.fromEntries(
      [1, 2, 3].map((i) => [
        `feed${i}`,
        [
          [
            [50, 106, D - 34],
            [50, 100, D - 16],
            [OUTLETS[i][0], OUTLETS[i][1] + 14, D - 14],
            [OUTLETS[i][0], OUTLETS[i][1], D],
          ],
        ],
      ]),
    ),
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`out${i}`, cableOf(i)])),
  };
  /** A place along a stretch, from 0 to 1. */
  const along = (path, t) => {
    const curves = PATHS[path],
      at = Math.min(t * curves.length, curves.length - 1e-6);
    return bezier(curves[Math.floor(at)], at % 1);
  };

  return { model, along };
})();
