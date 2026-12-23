/* ---------- the ground ---------- */
// The map behind everything. A line every 2 V: when the voltage goes up, the land goes up, and the
// lines move as many places as steps it went. In an outage it goes flat. Without WebGL there is none.
const RELIEF = `#version 300 es
precision highp float;
uniform vec2 size; uniform float unit, time, rise0, amount, alive; uniform vec3 tones[3]; out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), u.x), u.y); }
float layers(vec2 p, int fine) { float v = 0., a = .5; for (int i = 0; i < fine; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / unit, q = p * .0017 + vec2(7.3, 1.9);
  vec2 w = vec2(layers(q + vec2(0, time * .02), 2), layers(q + vec2(5.2, -time * .018), 2)) + .09;
  float land = layers(q + 1.6 * w, 4);
  // Every fifth line is thicker, as on a map: 10 V.
  float height = land * mix(1.5, 17., alive) + rise0, slope = fwidth(height), level = floor(height + .5), main = step(abs(mod(level + .5, 5.) - .5), .5);
  float line = 1. - smoothstep(slope * (.4 + .5 * main), slope * (1.3 + .8 * main), abs(height - level));
  line *= mix(.45, 1., main) * (1. - smoothstep(.3, .7, slope));
  float step5 = mod(floor(height), 5.) / 5. * .16, a = (line + step5) * amount;
  color = vec4(mix(mix(tones[0], tones[1], smoothstep(.25, .6, land)), tones[2], smoothstep(.55, .85, land)) * a, a);
}`;
const motionOn = () => localStorage.getItem("voltscope.motion") !== "off" && !reducedMotion.matches;
const ground = (() => {
  const canvas = $("ground"),
    at = {};
  let gl,
    time = 20,
    rise = null,
    alive = 1;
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
    e.preventDefault();
    gl = null;
  }); // the driver restarted
  canvas.addEventListener("webglcontextrestored", () => {
    start();
    paint(0);
  });
  function paint(seconds) {
    const strength = Number(localStorage.getItem("voltscope.relief") ?? 1),
      { clientWidth: w, clientHeight: h } = canvas;
    canvas.style.visibility = strength ? "" : "hidden";
    if (!gl || !w || !strength) return;
    const r = S.now?.reading,
      up = ((r?.input || NOMINAL) / 2) % 1000,
      flat = isOpen("outage") ? 0 : 1,
      k = seconds ? Math.min(seconds * 1.6, 1) : 1;
    rise = rise == null || !seconds ? up : rise + (up - rise) * k;
    alive += (flat - alive) * k;
    time += seconds;
    const scale = Math.min(devicePixelRatio, 1.5),
      W = Math.round(w * scale),
      H = Math.round(h * scale);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.uniform2f(at.size, W, H);
    gl.uniform1f(at.unit, scale);
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.rise0, rise);
    gl.uniform1f(at.alive, alive);
    gl.uniform1f(
      at.amount,
      (document.documentElement.dataset.theme === "dark" ? 0.24 : 0.22) *
        strength *
        ($("ahora").hidden ? 0.5 : 1),
    ); // the other pages are for reading
    // Water, land and rock, but leaning towards what the voltage is now.
    const tone = document.body.dataset.tone,
      names = {
        low: ["low", "low", "normal"],
        high: ["normal", "high", "high"],
        normal: ["low", "normal", "battery"],
        battery: ["battery", "battery", "high"],
        outage: ["outage", "quiet", "outage"],
        off: ["outage", "quiet", "outage"],
      }[tone] ?? ["quiet", "quiet", "quiet"];
    gl.uniform3fv(
      at.tones,
      names.flatMap((name) => [1, 3, 5].map((i) => parseInt(colourOf(name).slice(i, i + 2), 16) / 255)),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  new ResizeObserver(() => paint(0)).observe(canvas);
  return { paint };
})();
