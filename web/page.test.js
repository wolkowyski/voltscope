// Runs the scripts of the page as they travel, all as one, over a page where nothing happens.
// Run it with `node --test web/page.test.js`: it needs nothing installed.
const { test } = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

const read = (name) => readFileSync(join(__dirname, name), "utf8");
const scripts = [...read("../src/http.rs").matchAll(/^ {4}include_str!\("..\/web\/(\w+\/\w+\.js)"\)/gm)].map(
  ([, name]) => name,
);

/** Whatever is asked of it, it gives itself: it takes the place of the browser. */
const anything = new Proxy(function () {}, {
  get(_, name) {
    if (name === Symbol.toPrimitive) return () => "";
    if (name === Symbol.iterator) return function* () {};
    return anything;
  },
  set: () => true,
  apply: () => anything,
  construct: () => anything,
});
/** Enough of an element to know what was written on it. */
const node = (tag) => ({
  tag,
  dataset: {},
  children: [],
  style: { setProperty() {} },
  setAttribute() {},
  addEventListener: () => {},
  append(...all) {
    this.children.push(...all);
  },
  get text() {
    return this.children.map((one) => one?.text ?? String(one)).join(" ");
  },
});
/** The page with a reading and what is going on, as the collector would tell them. */
function page({
  input = 220,
  output = 220,
  load = 22,
  open = [],
  alive = true,
  lang = "es",
  power = "850,510",
  config,
} = {}) {
  const context = createContext({
    remote: false,
    document: new Proxy(
      {},
      {
        get: (_, name) =>
          ({ createElement: node, documentElement: { dataset: { power }, toggleAttribute() {} } })[name] ??
          anything,
      },
    ),
    lang,
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1600,
    structuredClone,
    applyLooks() {},
    location: { hash: "" },
    ...Object.fromEntries(
      [
        "window",
        "addEventListener",
        "fetch",
        "setInterval",
        "IntersectionObserver",
        "ResizeObserver",
        "MutationObserver",
        "getComputedStyle",
        "performance",
        "requestAnimationFrame",
        "setTimeout",
      ].map((name) => [name, anything]),
    ),
  });
  const names =
    "S, adopt, hear, status, fresh, tellEvent, sumUp, sheetOf, wattsOf, shareOf, eventItem, charted, changesOf, storyOf, PARTS, TRIALS, seenWith, offsetOf, isKept, stepsOf, curveSaid, METERS, Ups, VIEWS, LOOK_AT, factOf, FACTS, TOLD, TRUST, GROUPS, SIGNALS, PLATE, TITLES, ZONES, PANES, DEVICES, NEVER_THERE, SAMPLES, scenesOf, replayed, replay, minutesOf, planSaid, halfHours, hoursAt, hoursOf, batteryNow, AIMS, MODEL, lab, labNow, labSaid, stepLab, changeLab, lastsOf, stepAt, loadOf, LAB_TRIES, labParts, copySaid, loadTone, signalsNow, figuresOf, termsOf, monthsLater, comparedRows, changeSaid, rowOf, alarmSaid, isQuiet, periodName, when";
  const app = runInContext(`${scripts.map(read).join("")};({ ${names} })`, context);
  const reading = { input, fault: input, output, load, hertz: 49.7, bits: 8 };
  app.adopt({
    config: { low: "202", high: "238", outlets: "|PC||", tariff: "", gauge: "", batteries: "", ...config },
    at: Date.now(),
    reading,
    open,
    ranges: Array(5).fill([1, 2]),
    connected: true,
  });
  app.S.alive = alive;
  return app;
}
const going = (kind, more) => ({ kind, start: Date.now() - 5000, end: null, held: null, ...more });

test("no two scripts give the same name to different things", () => {
  assert.ok(scripts.length > 10);
  const names = scripts.flatMap((name) =>
    [...read(name).matchAll(/^(?:async )?(?:function|const|let|class) (\w+)/gm)].map(([, given]) => given),
  );
  assert.deepEqual(
    names.filter((name, i) => names.indexOf(name) !== i),
    [],
  );
});

test("nothing of the styles goes on moving when nobody is looking", () => {
  const styles = [...read("../src/http.rs").matchAll(/"..\/web\/(style\/\w+\.css)"/g)].map(([, name]) =>
      read(name),
    ),
    endless = styles.join("").match(/animation[^;{]*infinite[^;]*;/g);
  assert.ok(endless.length > 0);
  for (const one of endless) assert.match(one, /var\(--runs\)/, one);
});

test("everything that the scripts look for is on the page", () => {
  const html = read("index.html") + scripts.map(read).join("");
  const asked = scripts.flatMap((name) => [...read(name).matchAll(/\$\("([\w-]+)"\)/g)].map(([, id]) => id));
  assert.ok(asked.length > 50);
  for (const id of asked) assert.match(html, new RegExp(`id(="|: ")${id}"`), id);
});

test("it says what is going on", () => {
  const tone = (what) => page(what).status().tone;
  assert.equal(tone(), "normal");
  assert.equal(tone({ input: 200 }), "low");
  assert.equal(tone({ input: 240 }), "high");
  assert.equal(tone({ output: 0 }), "off");
  assert.equal(tone({ input: 0, open: [going("outage")] }), "battery");
  assert.equal(tone({ input: 0, output: 0, open: [going("outage")] }), "outage");
});

test("it says how the alarm is at each hour, and what the hours of silence will do", () => {
  const { alarmSaid, isQuiet } = page();
  const night = { quiet: "on", quiet_from: "23:00", quiet_to: "07:00", hushed: "off" };
  const at = ["22:59", "23:00", "00:00", "06:59", "07:00"].map((now) => isQuiet(night, now));
  assert.deepEqual(at, [false, true, true, true, false]);
  assert.ok(!isQuiet({ ...night, quiet: "off" }, "00:00"));
  assert.ok(!isQuiet({ ...night, quiet_to: "23:00" }, "23:00"));
  assert.match(alarmSaid(2, night, "12:00"), /Se silencia a las 23:00/);
  assert.match(alarmSaid(3, { ...night, hushed: "on" }, "00:00"), /Se activa a las 07:00/);
  assert.match(alarmSaid(3, night, "00:00"), /de forma permanente/); // it was the user, and the hours respect it
  assert.match(alarmSaid(1, night, "00:00"), /todavía no informó/); // garbled
});

test("what does not change between two times is told so, even if it is tiny", () => {
  const { comparedRows, changeSaid, sumUp } = page(),
    sum = (normal) => ({ ...sumUp([[0, 1e6, 216, 220, 224]], [], 0, 1e12), normal, corrected: 400e3 });
  const [normal, , , , , , corrected] = comparedRows(sum(1e6), { ...sum(0.95e6), corrected: 0 });
  assert.equal(changeSaid(normal)[0], "+5,0 puntos");
  assert.equal(changeSaid(corrected)[0], "Igual"); // 0.04 %
});

test("a date says its year if it is not this one", () => {
  const { when, periodName } = page(),
    year = new Date().getFullYear(),
    [now, before] = [year, year - 1].map((y) => new Date(y, 5, 10, 12).getTime());
  assert.ok(!when(now).includes(String(year)));
  assert.ok(when(before).includes(String(year - 1)));
  assert.ok(periodName([before, before + 864e5]).includes(String(year - 1)));
});

test("it says what the UPS does about it, and how much", () => {
  const raised = page({ input: 194, output: 222, open: [going("low"), going("boost")] });
  assert.equal(raised.status().title, "Tensión baja: el UPS la eleva");
  assert.match(raised.status().more, /Suma 28 V, un 14 %/);
  assert.equal(raised.FACTS.correction.value(), "+28 V");
  const lowered = page({ input: 248, output: 216, open: [going("high"), going("trim")] });
  assert.equal(lowered.status().title, "Tensión alta: el UPS la reduce");
  assert.equal(lowered.FACTS.correction.value(), "−32 V");
  assert.equal(page().FACTS.correction.value(), "Ninguna");
});

test("what is not there is not written: a row without detail says nothing more than its date", () => {
  const { S, eventItem } = page(),
    event = { kind: "low", start: Date.now() - 9e5, end: Date.now() - 8e5, worst: 190, held: null };
  assert.doesNotMatch(eventItem(event).text, /false|undefined|null/);
  S.detail = Date.now() - 864e5;
  assert.match(eventItem(event).text, /Ver detalle$/);
});

test("a voltage that the UPS is still raising is never told as a normal one", () => {
  const app = page({ input: 204, output: 232, open: [going("boost")] }),
    { tone, title, more } = app.status();
  assert.deepEqual([tone, title], ["low", "Tensión en el límite: el UPS la eleva"]);
  assert.match(more, /Suma 28 V.*200 V.*208 V/);
  const high = page({ input: 236, output: 206, open: [going("trim")] }).status();
  assert.deepEqual([high.tone, high.title], ["high", "Tensión en el límite: el UPS la reduce"]);
});

test("a stretch of time adds up only what is inside of it", () => {
  const { sumUp, sheetOf } = page(),
    volts = [
      [0, 300, 216, 220, 224],
      [300, 100, 190, 196, 204, 218, 224, 232],
      [600, 300, 218, 222, 226, 218, 222, 226],
    ],
    cut = { kind: "outage", start: 500_000, end: 700_000, worst: null };
  const all = sumUp(volts, [cut], 0, 600_000);
  assert.deepEqual({ ...all.low }, { v: 190, at: 300_000 });
  assert.deepEqual([all.high.v, all.average, all.seconds, all.normal], [224, 214, 400, 300]);
  assert.deepEqual([...all.out], [218, 232]);
  assert.deepEqual({ ...all.of.outage }, { n: 1, ms: 100_000, most: 0 });
  assert.equal(sumUp([], [], 0, 1).average, null);
  // For the Excel of Argentina: semicolons, and commas in the decimals.
  const sheet = (...one) => {
    const [head, row] = sheetOf({ from: 0, to: 1e6, volts: [one] })
      .split("\r\n")
      .map((line) => line.split(";"));
    assert.equal(row.length, head.length);
    return (name) => row[head.findIndex((title) => title.includes(name))];
  };
  assert.equal(sheet(0, 300, 216, 220.5, 224)("Entrada promedio"), "220,5");
  // Each figure is under its name, also where the ones before are not known.
  const whole = sheet(0, 300, 216, 220, 224, 216, 220, 224, 10, 22, 30, 49.7, 49.9, 50, 13.7, 13.75, 13.8);
  assert.ok(Number(whole("Consumo promedio")) > 200);
  assert.deepEqual([whole("Frecuencia promedio"), whole("Batería promedio")], ["49,9", "13,75"]);
  const partly = sheet(0, 300, 216, 220, 224, null, null, null, null, null, null, 49.7, 49.9, 50);
  assert.deepEqual([partly("Consumo promedio"), partly("Frecuencia promedio")], ["", "49,9"]);
});

test("the five minutes that are going on add up as in the collector", () => {
  const { S, hear } = page(),
    start = Math.floor(Date.now() / 3e5) * 3e5;
  const say = (ms, input, output, load) =>
    hear({
      ...S.now,
      config: S.now.config,
      at: start + ms,
      reading: { ...S.now.reading, input, output, load },
      volts: 13.7,
    });
  S.volts = [];
  say(0, 220, 220, 20);
  say(2000, 216, 246, 30);
  say(4000, 224, 220, 20);
  say(60_000, 200, 228, 41); // after a gap, it counts for nothing in the average
  assert.deepEqual(
    [...S.volts[0]],
    [start / 1000, 4, 200, 220, 224, 220, 233, 246, 20, 25, 41, 49.7, 49.7, 49.7, 13.7, 13.7, 13.7],
  );
});

test("an old reading is not shown as the one of now", () => {
  for (const what of [{ open: [going("silent")] }, { alive: false }]) {
    const { status, fresh, FACTS } = page(what);
    assert.equal(status().tone, "silent");
    assert.equal(fresh(), null);
    for (const name of ["input", "output", "load", "hertz", "volts", "charge", "fault"]) {
      assert.equal(FACTS[name].value(), "—", name);
    }
  }
});

test("an outage without an end is one that turned the PC off, unless it is the one of now", () => {
  const now = going("outage"),
    { tellEvent, sumUp } = page({ input: 0, open: [now] });
  assert.match(tellEvent(now), /desde hace 5 s\.$/);
  assert.match(tellEvent({ ...now, start: 1000, held: 7000 }), /se apagó durante.*resistió 7 s/);
  // What was seen of it until then is what is known.
  const died = {
    ...now,
    start: 1000,
    curve: [
      [0, 13.6],
      [4000, 10.9],
    ],
  };
  assert.match(tellEvent(died), /^La PC se apagó a los 4 s del corte\.$/);
  assert.equal(sumUp([], [died], 0, 60_000).of.outage.ms, 4000);
  assert.match(tellEvent({ ...now, start: 1000, end: 126_000 }), /^Duró 2 min 5 s/);
});

/** What a moment had, reading by reading: the seconds, what came in, what went out and the load. */
const readings = (...all) =>
  all.map(([s, input, output, load = 20]) => [1e6 + s * 1000, input, output, load, null]);
test("a moment is told by what changed from a reading to the next one", () => {
  const { changesOf, storyOf } = page();
  const told = changesOf(
    readings(
      [0, 204, 204],
      [2, 190, 204], // the output has not caught up yet
      [4, 190, 218],
      [6, 192, 220],
      [8, 194, 194],
      [10, 194, 194, 60],
      [12, 0, 220, 60],
      [14, 0, 0, 0],
      [40, 212, 212, 60],
    ),
  );
  assert.deepEqual(
    told.map(([t, text]) => [(t - 1e6) / 1000, text]),
    [
      [2, "La entrada cae de 204 a 190 V"],
      [2, "El UPS empieza a elevarla: suma 28 V"],
      [8, "El UPS la deja pasar sin cambios"],
      [10, "El consumo sube de 230 W a 400 W"],
      [12, "Se corta la energía"],
      [14, "Las tomas quedan sin tensión"],
      [14, "El UPS no responde durante 26 s"],
      [40, "Vuelve la energía, con 212 V"],
      [40, "Las tomas vuelven a tener tensión"],
    ],
  );
  const { S } = page();
  assert.equal(S.detail, null);
  const app = page();
  app.S.events = [{ kind: "died", start: 1e6 + 5000, end: 1e6 + 5000, worst: 204, held: null, curve: [] }];
  assert.deepEqual([...app.storyOf([], 1e6, 2e6)[0]], [1e6 + 5000, "La PC se apagó de forma repentina"]);
  assert.equal(storyOf([], 1e6, 2e6).length, 0);
  // The low voltage ended because the power went out, and the outage took the PC with it.
  const cut = 1e6 + 6000,
    event = (kind, start, end) => ({ kind, start, end, worst: 190, held: null, curve: [] });
  app.S.events = [event("low", 1e6, cut), event("outage", cut, null)];
  assert.deepEqual(
    app.storyOf(readings([0, 196, 196], [6, 0, 220], [8, 0, 218]), 1e6, 2e6).map(([, text]) => text),
    ["Queda por debajo de lo normal", "Se corta la energía", "La PC se apaga"],
  );
});

test("only what the black box keeps can be seen close up", () => {
  const { S, isKept, offsetOf } = page(),
    ago = (days) => Date.now() - days * 864e5;
  assert.equal(isKept(ago(0)), false); // nothing was kept yet
  S.detail = ago(30);
  assert.deepEqual(
    [isKept(ago(1)), isKept(ago(20)), isKept(ago(20), "outage"), isKept(ago(40), "outage")],
    [true, false, true, false],
  );
  assert.deepEqual([-75_000, 0, 4000, 3_725_000].map(offsetOf), ["−1:15", "0:00", "+0:04", "+1:02:05"]);
});

test("each part of the drawing that has a name is there and can be explained", () => {
  const { Ups, VIEWS, LOOK_AT, factOf, FACTS, TOLD } = page();
  const { pieces } = Ups.model(["Alargue", "PC", "", ""]);
  const drawn = new Set(pieces.filter((p) => p.pin).map((p) => p.key));
  for (const { left, right } of Object.values(VIEWS)) {
    for (const key of [...left, ...right]) {
      assert.ok(drawn.has(key), `${key} is drawn`);
      assert.ok(TOLD[key]().every(Boolean), `${key} says something`);
      assert.ok(FACTS[factOf(key)].what, `${key} is explained`);
    }
  }
  for (const { hot } of Object.values(LOOK_AT)) assert.ok(!hot || drawn.has(hot), `${hot} can be looked at`);
  assert.ok(pieces.every((p) => p.label || p.solid.v.every(Number.isFinite)));
});

test("each part that is seen on its own is in the drawing, with what it has within", () => {
  const { Ups, VIEWS, PARTS, TRIALS, seenWith } = page(),
    { pieces } = Ups.model(["Alargue", "PC", "", ""]);
  for (const [key, part] of Object.entries(PARTS)) {
    const own = pieces.filter((p) => seenWith(key).includes(p.rides));
    assert.ok(
      own.some((p) => p.key === key && p.solid),
      `${key} is drawn`,
    );
    assert.equal(
      !part.solid,
      own.some((p) => p.within === key && p.solid),
      `${key} opens only if it has something`,
    );
    assert.equal(
      !part.solid,
      own.some((p) => p.key === key && p.cover),
      `${key} has a cover to take away`,
    );
    assert.equal(typeof TRIALS[key], "function", `${key} has something to try`);
    assert.ok(part.stats().length > 1 && part.now().every(Boolean), `${key} says what it does`);
    assert.ok([part.symbol, ...part.fails].flat().every(Boolean) && part.fails.length > 1, `${key} can fail`);
    for (const [name, place] of part.tags)
      assert.ok(name && place.length === 3 && place.every(Number.isFinite));
  }
  // All that can be touched with the UPS taken apart.
  const { left, right } = VIEWS.apart;
  assert.deepEqual([...left, ...right].sort(), Object.keys(PARTS).sort());
});

test("the watts follow the load, the voltage and what a meter said", () => {
  const { wattsOf, FACTS } = page({ output: 204 }),
    near = (watts, wanted) =>
      assert.ok(Math.abs(watts - wanted) < wanted * 0.12, `${watts} W, not ${wanted}`);
  // What this UPS said while the PC and its monitors used about that.
  near(wattsOf(22, 204)[1], 245);
  near(wattsOf(41, 204)[1], 324);
  near(wattsOf(15, 233)[1], 245);
  const [low, middle, high] = wattsOf(22, 204);
  assert.ok(low < middle && middle < high);
  assert.equal(wattsOf(0, 220)[0], 0); // a monitor alone is not seen
  assert.equal(wattsOf(null, 220), null);
  assert.equal(wattsOf(22, 0), null);
  assert.match(FACTS.watts.value(), /^≈ \d+0 W$/);
  const gauged = page({ config: { gauge: "1.5" } });
  assert.equal(Math.round(gauged.wattsOf(22, 204)[1]), Math.round(middle * 1.5));
});

test("the percentage that is shown is the one of the watts, not the one of the UPS", () => {
  const { wattsOf, shareOf, FACTS, METERS } = page({ load: 15, output: 233 }),
    [, watts] = wattsOf(15, 233),
    r = { load: 15, output: 233 };
  assert.equal(shareOf(watts).toFixed(1), ((watts / 510) * 100).toFixed(1));
  const [share, inWatts] = METERS.map(({ now, full }) => now(r)[1] / full);
  assert.equal(share.toFixed(6), inWatts.toFixed(6)); // the two bars are as long
  assert.equal(FACTS.used.value(), `≈ ${Math.round(shareOf(watts))} %`);
  assert.equal(FACTS.load.value(), "15 %");
  assert.equal(FACTS.load.trust, "false");
});

test("what is used adds up in watt-hours, and only while it was known", () => {
  const { sumUp, wattsOf } = page(),
    old = [0, 300, 220, 220, 220, 220, 220, 220],
    new_ = [300, 300, 220, 220, 220, 220, 220, 220, 20, 25, 36];
  const { used, usedFor, peak } = sumUp([old, new_], [], 0, 1e6);
  assert.equal(usedFor, 300);
  assert.equal(used[1].toFixed(6), (wattsOf(25, 220)[1] / 12).toFixed(6));
  assert.deepEqual({ ...peak }, { v: wattsOf(36, 220)[1], at: 300_000 });
});

test("the last hour does not lose what was measured before starting again", () => {
  const { S, charted } = page(),
    now = Date.now(),
    five = (ago) => [
      Math.floor((now - ago * 6e4) / 3e5) * 300,
      300,
      190,
      195,
      200,
      220,
      222,
      224,
      10,
      15,
      20,
    ];
  S.volts = [five(90), five(30), five(25), five(-5)]; // the last one overlaps with the readings
  S.recent = [
    [now - 4000, 204, 204, 22],
    [now - 2000, 206, 206, 22],
  ];
  const { runs } = charted();
  assert.deepEqual(
    runs.map((run) => [run.length, run[0][1], run[0][5]]),
    [
      [2, 190, true],
      [2, 204, false],
    ],
  );
});

test("the curve finds where the UPS changes its step", () => {
  const { stepsOf, curveSaid } = page();
  const cells = [
    [190, 218, 40],
    [208, 238, 9],
    [198, 198, 5],
    [212, 212, 80],
    [214, 244, 1], // once: it was changing
  ];
  const steps = stepsOf(cells);
  assert.deepEqual([...steps.both], [198, 208]);
  assert.match(curveSaid(steps), /^Por debajo de 198 V siempre la elevó, y por encima de 208 V/);
  assert.equal(stepsOf([[220, 220, 50]]).both, null);
});

test("the consumption changes its colour at each step of what the UPS can give", () => {
  const { loadTone } = page();
  assert.deepEqual([0.49, 0.5, 0.79, 0.8, 0.89, 0.9, 1.2].map(loadTone), [
    "normal",
    "battery",
    "battery",
    "high",
    "high",
    "outage",
    "outage",
  ]);
});

test("the eight signals tell what is wrong and which way it corrects", () => {
  const raising = page({ input: 194, output: 222, open: [going("boost")] }),
    tones = (app, bits) => app.signalsNow(bits).map(({ tone }) => tone);
  assert.equal(raising.signalsNow(0b00100000)[2].said, "Eleva");
  assert.deepEqual(
    tones(page(), 0b00001001).filter((tone) => tone === "outage"),
    [],
  );
  // No mains, low battery, a failure and its output off.
  assert.equal(tones(page(), 0b11010010).filter((tone) => tone === "outage").length, 4);
});

test("a temperature that never leaves 25 degrees is not one", () => {
  const app = page(),
    { temperature } = app.FACTS;
  app.S.now.ranges[4] = [25, 25];
  assert.equal(temperature.trust, "false");
  app.S.now.ranges[4] = [25, 31];
  assert.equal(temperature.trust, "rough");
});

test("the day of a warranty is the same one some months later, as in src/dates.rs", () => {
  const { monthsLater, termsOf } = page({ config: { batteries: "2020-01-01|2026-12-24 Ritar" } }),
    day = (text) => new Date(`${text}T00:00`).getTime();
  assert.equal(monthsLater(day("2027-01-31"), 1), day("2027-02-28"));
  assert.equal(monthsLater(day("2026-11-15"), 36), day("2029-11-15"));
  const terms = termsOf({ bought: "", warranty: "12", battery_warranty: "6", battery_life: "36" });
  // Nobody said when the UPS was bought, and only the last battery counts.
  assert.deepEqual(
    [...terms].map(({ of, to }) => [of, to]),
    [
      ["battery", day("2027-06-24")],
      ["battery", day("2029-12-24")],
    ],
  );
});

test("two times are compared by what was measured of each one", () => {
  const { comparedRows, changeSaid, sumUp } = page(),
    hour = (at, volts) => Array.from({ length: 12 }, (_, i) => [at + i * 300, 300, volts, volts, volts]),
    own = sumUp(hour(0, 196), [{ kind: "low", start: 0, end: 18e5, worst: 196 }], 0, 36e5),
    before = sumUp([...hour(0, 220), ...hour(3600, 220)], [], 0, 72e5),
    changes = [...comparedRows(own, before)].map((row) => [...changeSaid(row)]);
  assert.deepEqual(changes[0], ["−100 puntos", "high"]);
  assert.deepEqual(changes[1], ["−24 V", "ink"]);
  assert.deepEqual(changes[4], ["Igual", "quiet"]);
  assert.deepEqual(changes[5], ["+50 puntos", "high"]); // half an hour out of the one that was measured
  assert.deepEqual(changes[7], ["—", "quiet"]); // the load was not known
});

test("a row of the table weighs each stretch by how long it was measured", () => {
  const { rowOf } = page(),
    [, least, average, most, out, normal, , battery] = rowOf(
      0,
      [
        [0, 300, 190, 200, 210, 220, 228, 238, 10, 20, 30, 50, 50, 50, 13.7, 13.7, 13.8],
        [300, 100, 216, 220, 224],
      ],
      "",
    ).figures;
  assert.deepEqual([least, average, most], [190, 205, 224]);
  // What one of them did not keep is worked out with the other one.
  assert.deepEqual([out, normal, battery], [228, 25, 13.7]);
});

/** Every text that hangs from something, however deep. What draws something to use (`more`) is not only text. */
function* textsOf(thing) {
  if (typeof thing === "string") yield thing;
  else if (typeof thing === "function") yield* textsOf(thing());
  else if (thing && typeof thing === "object")
    for (const [name, one] of Object.entries(thing)) if (name !== "more") yield* textsOf(one);
}
test("an outage that is played again goes scene by scene, as it was read", () => {
  const { SAMPLES, scenesOf, replay, replayed, status, S, AIMS, VIEWS } = page();
  for (const [id, { points }] of Object.entries(SAMPLES)) {
    const scenes = scenesOf(points);
    assert.ok(scenes.length >= 6, id);
    for (const [i, one] of scenes.entries()) {
      assert.ok(one.to >= one.from && one.lasts > 0, `${id} ${i}`);
      assert.ok(!i || one.from >= scenes[i - 1].from, `${id} ${i} goes on`);
      assert.ok(AIMS[one.hot] && [...VIEWS.pretend.left, ...VIEWS.pretend.right].includes(one.hot), one.hot);
    }
  }
  // With the spent one the outlets are left without voltage, and with the healthy one the power is back.
  assert.equal(scenesOf(SAMPLES.agotada.points).at(-1).from, 7000);
  assert.equal(scenesOf(SAMPLES.sana.points).at(-1).from, 62000);
  // One that turned the PC off has nothing after its last reading.
  const cut = [
    [-1500, 210, 210, 20, 13.7],
    [0, 0, 220, 20, 12.1],
    [1500, 0, 220, 20, 11.2],
  ];
  assert.equal(scenesOf(cut).at(-1).from, 1500);
  assert.deepEqual(scenesOf([[0, 210, 210, 20, 13.7]]), []);
  // While it plays, the page tells that moment, and the one of now is kept.
  Object.assign(replay, { points: SAMPLES.agotada.points, at: 4000, begun: 1 });
  S.now = replayed(S.live);
  assert.deepEqual([status().tone, S.now.volts, S.live.reading.input], ["battery", 10.3, 220]);
});

test("the laboratory does what the UPS would with what is moved", () => {
  const { lab, labNow, labSaid, stepLab, changeLab, lastsOf, minutesOf, stepAt, wattsOf, loadOf, S } = page();
  // The step remembers: with the same volts, it depends on where they come from.
  assert.deepEqual(
    [stepAt(204, 1), stepAt(204, 0), stepAt(208, 1), stepAt(236, -1), stepAt(232, -1)],
    [1, 0, 0, -1, 0],
  );
  const reading = (change) => {
    changeLab(change);
    const { input, output } = labNow(S.live).reading;
    return [input, output];
  };
  assert.deepEqual(reading({ volts: 194 }), [194, 221]);
  assert.deepEqual(reading({ volts: 220 }), [220, 220]);
  assert.deepEqual(reading({ volts: 150 }), [150, 220]); // from its battery
  assert.deepEqual(reading({ volts: 220, cut: true }), [0, 220]);
  assert.ok(Math.abs(wattsOf(loadOf(300, 220), 220)[1] - 300) < 1e-9);
  // A new battery lasts what its table says; an old one less, and less the more it is asked for.
  assert.ok(Math.abs(lastsOf(200, 0) - minutesOf(200)) < 1e-9);
  assert.ok(lastsOf(200, 3) < lastsOf(200, 0) * 0.85 && lastsOf(400, 4) === 0 && lastsOf(60, 4) > 5);
  /** Goes on until it ends, and gives why and after how many seconds. */
  const until = (change) => {
    changeLab({ cut: false, volts: 220 });
    lab.used = 0;
    changeLab({ ...change, cut: true });
    for (let i = 0; i < 5000 && !lab.dead; i++) stepLab(0.02);
    assert.equal(labNow(S.live).reading.output, 0);
    return [lab.dead, lab.spent];
  };
  const [why, seconds] = until({ watts: 200, years: 0 });
  assert.equal(why, "empty");
  assert.ok(Math.abs(seconds / 60 - lastsOf(200, 0)) < 0.5, `${seconds}`);
  assert.equal(until({ watts: 200, years: 6 })[0], "weak");
  const [over, after] = until({ watts: 700, years: 0 });
  assert.deepEqual([over, Math.round(after)], ["over", 3]);
  // The power is back: the outlets too, and the charger does its part.
  changeLab({ cut: false });
  assert.deepEqual([lab.dead, labNow(S.live).reading.output], [null, 220]);
  assert.match(labSaid().title, /Volvió/);
  // What is live is as it was.
  assert.equal(S.live.reading.input, 220);
});

test("a new battery lasts less the more is used, as its table says", () => {
  const { minutesOf, planSaid } = page();
  assert.ok(Math.abs(minutesOf(189 * 0.8) - 10) < 0.01);
  assert.ok(minutesOf(100) > minutesOf(200) && minutesOf(200) > minutesOf(500));
  assert.equal(minutesOf(0), null);
  // What the manual says of the NEO 850: from 9 to 11 minutes with an office PC and its monitor.
  assert.ok(minutesOf(150) > 9 && minutesOf(150) < 11);
  assert.deepEqual(
    [0, 200, 450, 530, 570, 700].map((w) => planSaid(w)[0]),
    ["quiet", "normal", "high", "outage", "outage", "outage"],
  );
});

test("a copy says what it brings before it is taken", () => {
  const { copySaid } = page(),
    at = (day) => new Date(`2026-12-${day}T12:00`).getTime() / 1000,
    copy = [
      "voltscope-copy 1",
      "@ config.txt",
      "low=202",
      "@ history.csv",
      `${at("03")},300,214,225.1,232`,
      `${at("24")},300,214,225.1,232`,
      "@ events.csv",
      `outage,${at("05")}000,,,,`,
      `outage,${at("05")}000,${at("05")}900,,,`, // the same one, once it ended
      `low,${at("06")}000,${at("06")}900,190.0,,`,
      "@ curve.csv",
      "",
    ];
  for (const end of ["\n", "\r\n"])
    assert.match(copySaid(copy.join(end)), /del 3 .+ al 24 .+, con 2 eventos/);
  assert.match(copySaid(copy.slice(0, 3).join("\n")), /solo ajustes/);
  assert.equal(copySaid("low=202\n"), null);
});

test("another UPS changes what it can give, everywhere", () => {
  const { MODEL, FACTS, planSaid, wattsOf } = page({ power: "650,390" });
  assert.equal(MODEL.name, "NEO 650");
  assert.equal(FACTS.power.value(), "390 W");
  assert.equal(planSaid(400)[0], "outage");
  assert.ok(wattsOf(20, 220)[1] < page().wattsOf(20, 220)[1]);
});

test("each half hour and each voltage add up what was measured", () => {
  const { halfHours, hoursAt, hoursOf } = page(),
    start = Math.floor(Date.now() / 36e5) * 3600 - 7200,
    five = (i, volts, load) => [
      start + i * 300,
      300,
      volts - 4,
      volts,
      volts + 4,
      volts,
      volts,
      volts,
      load,
      load,
      load,
    ];
  const volts = [five(0, 220, 10), five(1, 220, 40), five(6, 200, 10)],
    bars = halfHours(volts, 0);
  assert.equal(bars.length, 2);
  assert.deepEqual([bars[0][4], bars[1][4]], [600, 300]);
  assert.ok(bars[0][3] > bars[0][2] && bars[1][2] < bars[0][2]);
  const at = hoursAt(volts),
    seconds = [...at.values()].reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(seconds - 900) < 1e-6);
  assert.ok(at.get(220) > at.get(216));
  const { hours, cuts } = hoursOf(
    volts,
    [going("outage", { start: start * 1000 + 5 })],
    start * 1000,
    start * 1000 + 864e5,
  );
  assert.equal([...hours.values()][0].seconds, 900);
  assert.deepEqual([...cuts.values()], [1]);
});

test("the battery is judged by its own outages, not by the ones of the one before", () => {
  const start = new Date("2026-06-10T12:00").getTime(),
    cut = {
      kind: "outage",
      start,
      end: start + 9e4,
      held: 7000,
      curve: [
        [500, 13.6],
        [3500, 10.3],
      ],
    };
  const stateWith = (batteries) => {
    const { S, batteryNow } = page({ config: { batteries } });
    S.events = [cut];
    return batteryNow().state;
  };
  assert.equal(stateWith(""), "spent");
  assert.equal(stateWith("2024-01-01 Original"), "spent");
  assert.equal(stateWith("2024-01-01 Original|2026-07-01 Nueva"), "unknown");
  // One that turned the PC off at once left no curve, and it tells it all the same.
  Object.assign(cut, { end: null, held: null, curve: [] });
  assert.equal(stateWith(""), "spent");
});

test("in English nothing is left in Spanish", () => {
  const spanish =
    /[áéíóúñ¿¡]|\b(el|la|los|las|de|del|que|con|una|sin|por|suma|saca|sube|baja|alta|hoy|nada|nunca|corte|cortes|veces)\b/i;
  const html = read("index.html");
  // On the page, each text has the other one beside it.
  for (const [tag, text] of html.matchAll(/<[a-z][^>]*>([^<>]*[a-zñáéíóú]{3,}[^<>]*)</g))
    assert.ok(/ data-en="| lang="/.test(tag) || !spanish.test(text), `${tag}`);
  for (const [, english] of html.matchAll(/ data-en(?:-[a-z-]+)?="([^"]*)"/g))
    assert.ok(!spanish.test(english) || english === "Cambiar a español", english);
  for (const what of [{}, { input: 194, output: 222, open: [going("low"), going("boost")] }]) {
    const app = page({ ...what, lang: "en" });
    for (const name of [
      "VIEWS",
      "FACTS",
      "TOLD",
      "TRUST",
      "GROUPS",
      "SIGNALS",
      "PLATE",
      "TITLES",
      "ZONES",
      "DEVICES",
      "NEVER_THERE",
      "SAMPLES",
      "PARTS",
      "METERS",
      "LAB_TRIES",
    ])
      for (const text of textsOf(name === "METERS" ? app.METERS.map((m) => m.name) : app[name]))
        assert.ok(!spanish.test(text), `${name}: ${text}`);
    for (const text of textsOf(app.status())) assert.ok(!spanish.test(text), text);
    for (const { label, note } of Object.values(app.labParts))
      for (const text of [label, note]) assert.ok(!spanish.test(text), text);
    for (const change of [
      { volts: 220 },
      { cut: true },
      { cut: false },
      { volts: 190 },
      { volts: 150 },
      { watts: 700 },
    ]) {
      app.changeLab(change);
      for (const dead of [null, "weak", "empty", "over"])
        for (const text of textsOf((Object.assign(app.lab, { dead }), app.labSaid())))
          assert.ok(!spanish.test(text), text);
    }
    for (const { points } of Object.values(app.SAMPLES))
      for (const { short, title, text } of app.scenesOf(points)) {
        const told = typeof text === "function" ? text({ input: 194, output: 222, volts: 11 }, 9000) : text;
        for (const one of [short, title, told]) assert.ok(!spanish.test(one), one);
      }
    const moment = readings([0, 204, 204], [2, 180, 210], [4, 180, 210, 60], [6, 0, 0], [30, 210, 210]);
    for (const [, text] of app.changesOf(moment)) assert.ok(!spanish.test(text), text);
    for (const kind of Object.keys(app.TITLES))
      assert.ok(!spanish.test(app.tellEvent({ kind, start: 1000, end: 9000, worst: 190, held: 5 })), kind);
  }
});
