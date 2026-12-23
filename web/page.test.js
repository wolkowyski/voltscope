// Runs the scripts of the page as they travel, all as one, over a page where nothing happens.
// Run it with `node --test web/page.test.js`: it needs nothing installed.
const { test } = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

const read = (name) => readFileSync(join(__dirname, name), "utf8");
const scripts = [...read("../src/http.rs").matchAll(/^ {4}include_str!\("..\/web\/(\w+\.js)"\)/gm)].map(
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
/** The page with a reading and what is going on, as the collector would tell them. */
function page({ input = 220, output = 220, open = [], alive = true } = {}) {
  const context = createContext({
    remote: false,
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
    innerWidth: 1600,
    structuredClone,
    applyLooks() {},
    location: { hash: "" },
    ...Object.fromEntries(
      [
        "window",
        "document",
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
    "S, adopt, hear, status, fresh, tellEvent, sumUp, sheetOf, Ups, VIEWS, LOOK_AT, PART_FACTS, FACTS, TOLD";
  const app = runInContext(`${scripts.map(read).join("")};({ ${names} })`, context);
  const reading = { input, fault: input, output, load: 10, hertz: 49.7, bits: 8 };
  app.adopt({
    config: { low: "202", high: "238", outlets: "|PC||" },
    at: Date.now(),
    reading,
    open,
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

test("it says what the UPS does about it, and how much", () => {
  const raised = page({ input: 194, output: 222, open: [going("low"), going("boost")] });
  assert.equal(raised.status().title, "Tensión baja: el UPS la sube");
  assert.match(raised.status().more, /suma 28 V, un 14 %/);
  assert.equal(raised.FACTS.correction.value(), "+28 V");
  const lowered = page({ input: 248, output: 216, open: [going("high"), going("trim")] });
  assert.equal(lowered.status().title, "Tensión alta: el UPS la baja");
  assert.equal(lowered.FACTS.correction.value(), "−32 V");
  assert.equal(page().FACTS.correction.value(), "Ninguna");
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
  assert.match(sheetOf({ from: 0, to: 1e6, volts: [[0, 300, 216, 220.5, 224]] }), /;300;216;220,5;224\r\n/);
});

test("the five minutes that are going on add up as in the collector", () => {
  const { S, hear } = page(),
    start = Math.floor(Date.now() / 3e5) * 3e5;
  const say = (ms, input, output) =>
    hear({ ...S.now, config: S.now.config, at: start + ms, reading: { ...S.now.reading, input, output } });
  S.volts = [];
  say(0, 220, 220);
  say(2000, 216, 246);
  say(4000, 224, 220);
  say(60_000, 200, 228); // after a gap, it counts for nothing in the average
  assert.deepEqual([...S.volts[0]], [start / 1000, 4, 200, 220, 224, 220, 233, 246]);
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
    { tellEvent } = page({ input: 0, open: [now] });
  assert.match(tellEvent(now), /^Lleva 5 s/);
  assert.match(tellEvent({ ...now, start: 1000, held: 7000 }), /se apagó.*aguantó 7 s/);
  assert.match(tellEvent({ ...now, start: 1000, end: 126_000 }), /^Duró 2 min 5 s/);
});

test("each part of the drawing that has a name is there and can be explained", () => {
  const { Ups, VIEWS, LOOK_AT, PART_FACTS, FACTS, TOLD } = page();
  const { pieces } = Ups.model(["Alargue", "PC", "", ""]);
  const drawn = new Set(pieces.filter((p) => p.pin).map((p) => p.key));
  for (const { left, right } of Object.values(VIEWS)) {
    for (const key of [...left, ...right]) {
      assert.ok(drawn.has(key), `${key} is drawn`);
      assert.ok(TOLD[key]().every(Boolean), `${key} says something`);
      assert.ok(FACTS[PART_FACTS[key]].what, `${key} is explained`);
    }
  }
  for (const { hot } of Object.values(LOOK_AT)) assert.ok(!hot || drawn.has(hot), `${hot} can be looked at`);
  assert.ok(pieces.every((p) => p.label || p.solid.v.every(Number.isFinite)));
});
