/* ---------- the ground ---------- */
// The map behind everything, always on the move. A line every 2 V: when the voltage goes up, the land
// goes up, and the more it changes the faster it flows. In an outage it goes flat. Without WebGL, or if
// the processor had to draw it, there is none and nothing else changes.
const RELIEF = `#version 300 es
precision highp float;
uniform vec2 size; uniform float unit, time, rise0, amount, alive; uniform vec3 tones[3]; out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), u.x), u.y); }
float layers(vec2 p, int fine) { float v = 0., a = .5; for (int i = 0; i < fine; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / unit, q = p * .0021 + vec2(7.3, 1.9);
  vec2 w = vec2(layers(q + vec2(0, time * .035), 2), layers(q + vec2(5.2, -time * .03), 2)) + .09; // what the finer layers would add on average
  float land = layers(q + 1.8 * w, 4);
  // Every fifth line is thicker, as on a map: 10 V.
  float height = land * mix(2., 19., alive) + rise0 - time * .03, slope = fwidth(height), level = floor(height + .5), main = step(abs(mod(level + .5, 5.) - .5), .5);
  float line = 1. - smoothstep(slope * (.4 + .5 * main), slope * (1.3 + .8 * main), abs(height - level));
  line *= mix(.5, 1., main) * (1. - smoothstep(.3, .7, slope)); // where they would touch, they fade
  // Each step of the land a little fuller than the one below, and the crosses of the survey.
  vec2 c = abs(fract(p / 192. + .5) - .5) * 192.;
  float step5 = mod(floor(height), 5.) / 5. * .2, cross = step(min(c.x, c.y), .6) * step(max(c.x, c.y), 5.) * .8, a = (max(line, cross) + step5) * amount;
  color = vec4(mix(mix(tones[0], tones[1], smoothstep(.3, .7, w.x)), tones[2], smoothstep(.35, .75, w.y)) * a, a);
}`;
/** Pictures per second that each one chose. */
let flowRate = Number(kept("flow", innerWidth < 700 ? 10 : 30));
const motionOn = () => flowRate > 0 && !reducedMotion.matches;
const looking = () => !document.hidden && document.hasFocus();
/** What runs without end in the styles stops too: they read it as `--runs`. */
const tellLooking = () => document.documentElement.toggleAttribute("data-idle", !looking());
for (const [target, name] of [
  [window, "focus"],
  [window, "blur"],
  [document, "visibilitychange"],
])
  target.addEventListener(name, tellLooking);
tellLooking();
/** Calls back so many times per second. A plain requestAnimationFrame would wake the page up on every one of the 240 of some monitors. */
const paced = (rate, run) => setTimeout(() => requestAnimationFrame(run), 1000 / rate - 1000 / 120);
const ground = (() => {
  const canvas = $("ground"),
    at = {};
  let gl,
    time = 40,
    rise = null,
    alive = 1,
    speed = 1,
    coarse = 1,
    late = 0,
    flowing = false,
    paintedAt = 0;
  function start() {
    gl = canvas.getContext("webgl2", {
      antialias: false,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0, 1); }"],
      [gl.FRAGMENT_SHADER, RELIEF],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl = null;
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const name of ["size", "unit", "time", "rise0", "amount", "alive", "tones"])
      at[name] = gl.getUniformLocation(program, name);
  }
  start();
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); // the driver restarted
    gl = null;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    start();
    paint(0);
  });
  /** How much the voltage moved in the last minutes, which is how fast the land flows. */
  function restless() {
    const from = Date.now() - 12e4,
      last = S.recent.slice(-90).filter(([t, v]) => t > from && v >= 50),
      spread = Math.max(...last.map((p) => p[1])) - Math.min(...last.map((p) => p[1]));
    return last.length > 1 ? Math.min(spread / 10, 1.6) : 0;
  }
  function paint(seconds) {
    const strength = Number(kept("relief", 1)),
      { clientWidth: w, clientHeight: h } = canvas;
    canvas.style.visibility = strength ? "" : "hidden";
    if (!gl || !w || !strength) return;
    const r = S.now?.reading,
      up = (r?.input || NOMINAL) / 2,
      flat = isOpen("outage") ? 0 : 1,
      go = (from, to, k) => (seconds ? from + (to - from) * Math.min(seconds * k, 1) : to);
    rise = go(rise ?? up, up, 1.2);
    alive = go(alive, flat, 1.5);
    speed = go(speed, 0.8 + restless(), 0.5);
    time += seconds * speed;
    const scale = Math.min(devicePixelRatio, 1) * coarse,
      W = Math.round(w * scale),
      H = Math.round(h * scale);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.uniform2f(at.size, W, H);
    gl.uniform1f(at.unit, scale * rem());
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.rise0, rise);
    gl.uniform1f(at.alive, alive);
    const page = document.body.dataset.page;
    gl.uniform1f(
      at.amount,
      Math.min((document.documentElement.dataset.theme === "dark" ? 0.22 : 0.19) * strength, 1) *
        (page === "bienvenida" || page === "ahora" ? 1.25 : 0.9),
    );
    // Water, land and rock, but leaning towards what the voltage is now.
    const names = {
      low: ["low", "low", "normal"],
      high: ["normal", "high", "high"],
      normal: ["low", "normal", "high"],
      battery: ["battery", "battery", "high"],
      outage: ["outage", "quiet", "outage"],
      off: ["outage", "quiet", "outage"],
    }[document.body.dataset.tone] ?? ["quiet", "quiet", "quiet"];
    gl.uniform3fv(
      at.tones,
      names.flatMap((name) => [1, 3, 5].map((i) => parseInt(colourOf(name).slice(i, i + 2), 16) / 255)),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Goes on while somebody is looking at the page: what watches the electricity should not waste it. */
  function flow(now = performance.now()) {
    flowing = motionOn() && Number(kept("relief", 1)) > 0 && looking();
    if (!flowing) return;
    const passed = now - paintedAt;
    paintedAt = now;
    // A video card that cannot keep up gets fewer dots to work out, and then fewer pictures.
    late = Math.max(late + (passed > 2500 / flowRate && passed < 1000 ? 1 : -0.1), 0);
    if (late > 15) {
      late = 0;
      if (coarse > 0.5) coarse -= 0.25;
      else flowRate = Math.min(flowRate, 10);
    }
    paint(Math.min(passed, 400) / 1000);
    paced(flowRate, flow);
  }
  function wake() {
    if (flowing) return;
    paintedAt = performance.now();
    flow();
  }
  for (const [target, name] of [
    [window, "focus"],
    [document, "visibilitychange"],
  ])
    target.addEventListener(name, wake);
  new ResizeObserver(() => paint(0)).observe(canvas);
  return { paint, wake };
})();
