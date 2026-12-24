/**
 * Draws a model with WebGL 2, with its light, its shadows and the electricity that runs along it.
 *
 * What gives the corners their shade is the model as cells, which are only worked out when it changes: a
 * picture just looks up how full they are.
 */
const Engine = (() => {
  const { add, sub, dot, cross, unit, mul, times, Solid } = Solids;
  const STILL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    IN_PLACE = [0, 0, 0];
  const VERTEX = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in float e;
uniform mat4 view, sun; uniform vec4 sprite; uniform vec3 across, upwards, moved, tail; uniform float scale; uniform bool tied; out vec3 at, home, normal; out vec4 tone, shade; out float led;
uniform float lift; invariant gl_Position; /* the same in every pass: what fades is drawn twice */
/* What is taken apart moves, and a wire stretches: one end follows a part and the other one another. */
void main() { vec3 q = p + (tied ? mix(moved, tail, smoothstep(0., 1., e)) : moved), w = sprite.w > 0. ? sprite.xyz + (across * p.x + upwards * p.y) * sprite.w : q; at = w; home = p; normal = n; tone = c; led = tied ? 0. : e; shade = sun * vec4(w + n * 1.6 * scale, 1); /* a little out of the surface, so that it does not shade itself */ gl_Position = view * vec4(w, 1); if (sprite.w > 0.) { vec4 near = view * vec4(w + cross(across, upwards) * lift, 1); gl_Position.z = near.z / near.w * gl_Position.w; } }`;
  // As in a photo studio in the dark: its lamps are what the plastic and the metal reflect.
  const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow; precision highp sampler3D;
in vec3 at, home, normal; in vec4 tone, shade; in float led; out vec4 color;
const int GHOST = 1, LABEL = 2, FLOOR = 3, GLOW = 4; const vec3 SUN = vec3(-.3188, .7743, .5466);
uniform vec3 eye, dye, low, span; uniform float alpha, bright, gone, fine; uniform int mode, lampCount; uniform vec4 pick, tint; uniform sampler2DShadow map; uniform sampler2D text; uniform sampler3D cells; uniform vec2 ground;
/* Where what is seen stands, from its middle to its edges, and its size next to the whole UPS: a screw gets the same light. */
uniform vec3 stage; uniform vec2 edges; uniform float scale, cell;
uniform vec4 lamps[8]; uniform vec3 dyes[8];
float grain(vec3 p) { p = fract(floor(p * fine) * .3183 + .1); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float shadow(vec3 n) { vec3 s = shade.xyz / shade.w * .5 + .5; if (max(abs(s.x - .5), abs(s.y - .5)) > .49) return 1.; s.z -= .0012 + .004 * (1. - max(dot(n, SUN), 0.)); float v = 0.; for (int i = 0; i < 16; i++) v += texture(map, s + vec3((vec2(i % 4, i / 4) - 1.5) / 1300., 0)); return v / 16.; }
vec3 lampAt(int i, vec3 n, float soft) { vec3 d = (lamps[i].xyz - at) / scale; float q = dot(d, d); return dyes[i] * lamps[i].w * (max(dot(n, normalize(d)), 0.) * .8 + .2) * 420. / (q + soft); }
float full(vec3 p, float far) { vec3 q = (p - low) / span, e = abs(q - .5); return textureLod(cells, q, far).r * smoothstep(.5, .46, max(e.x, max(e.y, e.z))); }
/* How much of the room is seen from here that way, looking up what is in between. */
float open(vec3 way) { return exp(-1.2 * (full(at + way * cell * 1.6, 0.) * .45 + full(at + way * cell * 3.8, 1.) * .6 + full(at + way * cell * 8.4, 2.) * .7 + full(at + way * cell * 17., 3.) * .5)); }
float panel(vec2 p, vec2 size, float soft) { vec2 q = smoothstep(size + soft, size - soft, abs(p)); return q.x * q.y; }
/* A pale wall, a big soft light over it, a tall one at each side, a dim one behind and a card beside the camera. The rougher the surface, the more they blur. */
vec3 studio(vec3 d, float rough) {
  vec3 p = (at - stage) / scale; float soft = mix(14., 620., rough * rough);
  vec3 c = mix(vec3(.018, .021, .024), vec3(.085, .095, .105), d.y * .5 + .5) + vec3(.4, .42, .44) * smoothstep(-.6, .5, d.y);
  if (d.y > .01) c += vec3(3., 2.95, 2.8) * panel(p.xz + d.xz * (820. - p.y) / d.y - vec2(-70., 120.), vec2(330., 150.), soft);
  if (abs(d.x) > .01) { float side = sign(d.x); c += (side > 0. ? vec3(1.05, 1.15, 1.25) : vec3(1.0, .95, .88)) * panel(p.zy + d.zy * (side * 860. - p.x) / d.x - vec2(160., 260.), vec2(80., 340.), soft); }
  if (abs(d.z) > .01) c += vec3(.36, .38, .4) * panel(p.xy + d.xy * (sign(d.z) * 1250. - p.z) / d.z - vec2(-260., 420.), vec2(560., 260.), soft + 80.);
  c += vec3(.62, .64, .66) * pow(max(dot(d, normalize(eye - at)), 0.), mix(5., 1.6, rough));
  return c;
}
/* How much of a light a surface throws towards the eye. */
vec3 shine(vec3 n, vec3 v, vec3 l, float rough, vec3 f0) {
  vec3 h = normalize(l + v); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.), lh = max(dot(l, h), 0.), d = nh * nh * (a2 - 1.) + 1.;
  return f0 * a2 / (4. * d * d * max(lh * lh, .1) * (rough + .5));
}
/* How a camera turns light into a picture: what is very bright loses its colour little by little. */
vec3 develop(vec3 x) { x *= .9; return pow(clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
void main() {
  float keep = 1. - gone;
  if (mode == LABEL) { color = texture(text, tone.xy) * alpha * keep; return; }
  if (mode == GLOW) { float r = length(tone.xy), g = exp(-r * r * 26.) + .34 * exp(-r * r * 5.); g *= smoothstep(1., .5, r) * alpha; color = bright > 1. ? vec4(pow(dye, vec3(1. / 2.2)) * min(g * 1.4, 1.), min(g * 1.4, 1.)) : vec4(dye * g, 0); return; }
  if (mode == FLOOR) {
    vec3 spill = vec3(0); for (int i = 0; i < lampCount; i++) spill += lampAt(i, vec3(0, 1, 0), 900.);
    float r = length(at.xz - stage.xz) / (330. * scale), fade = smoothstep(1., .3, r);
    // It stands on the map: the contour lines go around it.
    vec2 q = max(abs(at.xz - stage.xz) - edges, 0.); float far = length(q) / (17. * scale), w = fwidth(far), line = smoothstep(w * 1.5, w * .4, abs(fract(far + .5) - .5)) * step(.5, far) * smoothstep(9., 1., far);
    float dark = 1. - open(vec3(0, 1, 0)) * mix(.5, 1., shadow(vec3(0, 1, 0)));
    color = vec4((1. - exp(-spill * .5)) * fade * bright, max(dark * .62, 0.) * fade) + vec4(tint.rgb, bright > 1. ? 1. : 0.) * line * .16 * fade; color *= keep; return;
  }
  vec3 v = normalize(eye - at), n = normalize(normal); if (dot(n, v) < 0.) n = -n;
  if (mode == GHOST) { vec3 r = reflect(-v, n); float rim = pow(1. - max(dot(n, v), 0.), 3.5), a = alpha * (.045 + rim * .5); color = vec4(vec3(.6, .7, .7) * a + studio(r, .2) * alpha * .035, a) * keep; return; }
  vec3 base = tone.rgb / (1. + tone.rgb * 1.6); base = mix(base, tint.rgb * (.3 + .7 * dot(base, vec3(2.))), tint.a); float gloss = tone.a;
  if (gloss < .6) n = normalize(n + (vec3(grain(home), grain(home + 7.), grain(home + 13.)) - .5) * .07); // plastic is never quite smooth
  float facing = max(dot(n, v), .001), graze = pow(1. - facing, 5.), metal = smoothstep(.6, .9, gloss), rough = mix(.8, .2, gloss);
  vec3 r = reflect(-v, n), body = base * (1. - metal), f0 = mix(vec3(.045) * min(gloss * 2.4, 1.), min(base * 1.5 + .06, 1.), metal); // what is deep and rough hardly shines
  float free = open(n);
  vec3 sun = vec3(2.1, 2.02, 1.9) * shadow(n) * max(dot(n, SUN), 0.);
  vec3 c = body * (sun + (mix(vec3(.16, .17, .18), vec3(.72, .75, .78), n.y * .5 + .5) + vec3(1.7, 1.78, 1.85) * max(dot(n, normalize(v + vec3(-.25, .35, 0))), 0.)) * free * bright);
  c += shine(n, v, SUN, max(rough, .3), f0) * sun;
  c += (f0 + (max(vec3(1. - rough), f0) - f0) * graze) * studio(r, rough) * open(r);
  for (int i = 0; i < lampCount; i++) c += lampAt(i, n, 260.) * (base + .03);
  if (led > .5) c = mix(base * .3, dye * 2.6 + dot(dye, vec3(.16)), alpha);
  c += pick.rgb * (pow(1. - facing, 2.8) * .6 + .03) * pick.a;
  // The cables go away little by little.
  color = vec4(develop(c), 1) * smoothstep(255., 165., length(home.xz - ground)) * keep;
}`;
  const FLAT = "#version 300 es\nprecision highp float; void main() {}";
  const SHADOW = 3072,
    FOCUS = 3.6,
    NEAR = 100,
    FAR = 4000;

  const CELLS = 72,
    RIM = 4; // how many cells there are from end to end, and how many are left empty around
  const WHOLE = 200, // how far the whole UPS reaches from its middle, in millimetres
    REACH = 300; // and how far its shadows are drawn, with its cables
  /**
   * Where a piece is when the model is taken apart by `k`, from 0 to 1: how much each of its ends moved. What `slides` also
   * goes as far as `scene.acts` says now.
   */
  function movedBy(scene, piece, k) {
    const ends = [piece.rides].flat(),
      moved = [ends[0], ends.at(-1)].map((name) => (name && k ? scene.apart(name, k) : IN_PLACE));
    for (const [name, by] of Object.entries(piece.slides ?? {}))
      if (scene.acts[name]) moved[0] = moved[1] = add(moved[0], by, scene.acts[name]);
    return moved;
  }
  /** From where to where the pieces that are there go, taken apart by `k`, without the cables that leave. */
  function roomOf(scene, isThere, k) {
    const all = scene.pieces
      .filter((p) => p.extent && isThere(p))
      .map((p) => p.extent.map((v, i) => v + movedBy(scene, p, k)[0][i % 3]));
    const from = [-100, -6, -50].map((v, i) => Math.max(v, Math.min(...all.map((e) => e[i])))),
      to = [126, 236, 336].map((v, i) => Math.min(v, Math.max(...all.map((e) => e[i + 3]))));
    return { from, to, middle: from.map((v, i) => (v + to[i]) / 2), reach: Math.hypot(...sub(to, from)) / 2 };
  }
  /** How full each cell is with the pieces that are there, taken apart by `k`: the smaller they are, the finer. */
  function cellsOf(scene, isThere, k) {
    const { pieces } = scene,
      { from, to } = roomOf(scene, isThere, k),
      CELL = Math.max(...sub(to, from)) / CELLS,
      low = from.map((v) => v - RIM * CELL),
      size = to.map((v, k) => Math.ceil((v - low[k]) / CELL) + RIM),
      [w, h] = size,
      full = new Float32Array(size[0] * size[1] * size[2]);
    const places = (b, k) => {
      const p = (b[k] - low[k]) / CELL,
        q = (b[k + 3] - low[k]) / CELL,
        all = [];
      // A thin plate also stops the light: it counts four times what it takes up.
      for (let i = Math.max(Math.floor(p), 0); i < Math.min(q, size[k]); i++)
        all.push([i, Math.min((Math.min(q, i + 1) - Math.max(p, i)) * 4, 1)]);
      return all;
    };
    for (const p of pieces) {
      if (!isThere(p)) continue;
      const [move, tail] = movedBy(scene, p, k);
      if (tail.some((v, i) => v !== move[i])) continue; // a wire that is stretched hardly gives any shade
      for (const box of p.solid.boxes) {
        const b = box.map((v, i) => (i < 6 ? v + move[i % 3] : v)),
          [xs, ys, zs] = [0, 1, 2].map((axis) => places(b, axis));
        for (const [z, c] of zs)
          for (const [y, d] of ys)
            for (const [x, e] of xs) full[x + w * (y + h * z)] += c * d * e * (b[6] ?? 1);
      }
    }
    return { low, size, cell: CELL, bytes: Uint8Array.from(full, (v) => Math.min(v, 1) * 255) };
  }

  const FINEST = 2,
    SLOW = 7; // how many pixels are drawn for each one of the screen, and the milliseconds from which they are fewer
  const SHADES = 6; // how many are remembered: the UPS whole, open, and the last ones that were seen

  /** Null if this browser cannot do it, or would do it with the processor. */
  function start(canvas) {
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return null;
    let main,
      flat,
      shadows,
      dot3,
      floor,
      live = [],
      scene = null,
      stale = true,
      view = STILL,
      eye = [0, 0, 0],
      aim = eye,
      taken = 0, // how far apart it was drawn
      shades = new Map(), // the cells that were worked out already, by the pieces that were there
      timer,
      timing = null, // the picture that the video card is being timed with
      fine = FINEST,
      left = () => 0; // how much of each piece went away

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "WebGL");
      const known = new Map(),
        at = (name) => {
          if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
          return known.get(name);
        };
      return { use: () => gl.useProgram(p), at };
    }
    function upload(values) {
      const vao = gl.createVertexArray(),
        buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      [
        [3, 0],
        [3, 12],
        [4, 24],
        [1, 40],
      ].forEach(([n, from], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, from);
      });
      return { vao, buffer, count: values.length / 11 };
    }
    /** A flat square whose colour carries its own coordinates. */
    function sheet(corners, uv) {
      const s = new Solid();
      for (const i of [0, 1, 2, 0, 2, 3]) {
        s.c = [...uv[i], 0];
        s.p(corners[i], [0, 1, 0]);
      }
      return upload(s.v);
    }
    function prepare() {
      timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      timing = null;
      if (!timer) fine = Math.min(fine, 1.5); // nobody can say whether it is too much
      main = program(VERTEX, FRAGMENT);
      flat = program(VERTEX, FLAT);
      dot3 = sheet(
        [
          [-1, -1, 0],
          [1, -1, 0],
          [1, 1, 0],
          [-1, 1, 0],
        ],
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ],
      );
      floor = sheet(
        [
          [-400, 0, -300],
          [500, 0, -300],
          [500, 0, 600],
          [-400, 0, 600],
        ],
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
      );
      const map = gl.createTexture(),
        target = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      shadows = { map, target, cells: gl.createTexture() };
      live = [];
    }
    try {
      prepare();
    } catch (error) {
      console.error(error);
      return null;
    }

    /** The cells of the pieces that are there. Working them out takes a while: the last ones are kept. */
    function shadeOf(isThere, there, k) {
      const name = `${there} ${k}`,
        cells = shades.get(name) ?? cellsOf(scene, isThere, k);
      shades.delete(name);
      shades.set(name, cells);
      if (shades.size > SHADES) shades.delete(shades.keys().next().value);
      return cells;
    }
    /** What can be seen when the case is closed, or through it. */
    const isShown = (p, open) => p.solid && !(open ? p.shell : p.inside);
    const namesOf = (isThere) => scene.pieces.map((p) => (isThere(p) ? 1 : 0)).join("");
    /** Works out beforehand what opening it needs, so that it does not stop while it opens. */
    function warm() {
      if (!scene) return;
      const isThere = (p) => isShown(p, true) && !p.within;
      shadeOf(isThere, namesOf(isThere), 0);
    }
    /** Puts the cells where the shader looks them up. */
    function shade(isThere, there, k) {
      const { low, size, cell, bytes } = shadeOf(isThere, there, k);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_3D, shadows.cells);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, ...size, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.generateMipmap(gl.TEXTURE_3D);
      for (const name of ["WRAP_S", "WRAP_T", "WRAP_R"])
        gl.texParameteri(gl.TEXTURE_3D, gl[`TEXTURE_${name}`], gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      Object.assign(shadows, { low, cell, span: size.map((v) => v * cell) });
    }

    /** A text as a texture, with the shape of its place. `dye`: its colours from the top down. */
    function written({ text, corners, weight, dye = ["#dcdfdd"] }) {
      const paper = document.createElement("canvas"),
        pen = paper.getContext("2d"),
        size = (a, b) => Math.hypot(...sub(corners[a], corners[b]));
      [paper.width, paper.height] = [Math.round(size(0, 1) * 10), Math.round(size(0, 3) * 10)];
      const font = (px) => {
        pen.font = `${weight} ${px}px Bahnschrift, "DIN Alternate", system-ui, sans-serif`;
      };
      font(paper.height);
      font(Math.min(paper.height, (paper.height * 0.98 * paper.width) / pen.measureText(text).width));
      pen.textBaseline = "middle";
      pen.textAlign = "center";
      const ink = pen.createLinearGradient(0, paper.height * 0.12, 0, paper.height * 0.88);
      dye.forEach((color, i) => ink.addColorStop(i / Math.max(dye.length - 1, 1), color));
      pen.fillStyle = ink;
      pen.fillText(text, paper.width / 2, paper.height * 0.54);
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return texture;
    }
    function build(next) {
      for (const m of live.splice(0)) {
        gl.deleteVertexArray(m.vao);
        gl.deleteBuffer(m.buffer);
        if (m.texture) gl.deleteTexture(m.texture);
      }
      scene = Object.assign(next, { acts: {} });
      shades.clear();
      for (const p of scene.pieces) {
        p.drawn = p.label
          ? sheet(p.label.corners, [
              [0, 1],
              [1, 1],
              [1, 0],
              [0, 0],
            ])
          : upload(p.solid.v);
        if (p.label) p.drawn.texture = written(p.label);
        else {
          const b = p.solid.boxes;
          p.solid.v = null;
          p.extent = [0, 1, 2, 3, 4, 5].map((i) => Math[i < 3 ? "min" : "max"](...b.map((q) => q[i])));
        }
        live.push(p.drawn);
      }
      stale = true;
    }
    const seenFrom = (yaw, pitch) => {
      const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      return { right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], out: [sy * cp, sp, cy * cp] };
    };
    /** The nearest the camera can be, from any side, with the UPS inside its part of the window. */
    function distance(wide, high, [a, b], middle) {
      const corners = times(8, (i) =>
        sub([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]], middle),
      );
      const reach = Math.max(...corners.map((c) => Math.hypot(c[0], c[2]))) * 0.92,
        tall = Math.max(...corners.map((c) => Math.abs(c[1]))) + reach * 0.42;
      return Math.max((reach * FOCUS) / wide, (tall * FOCUS) / high) * 0.8 + reach * 0.4;
    }

    /** Draws, and with the time that the video card took decides how fine the next ones are. */
    function timed(paint) {
      if (timing && gl.getQueryParameter(timing, gl.QUERY_RESULT_AVAILABLE)) {
        const took = gl.getQueryParameter(timing, gl.QUERY_RESULT) / 1e6;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && took > SLOW) fine = Math.max(fine * 0.75, 1);
        gl.deleteQuery(timing);
        timing = null;
      }
      if (!timer || timing || fine === 1) {
        paint();
        return;
      }
      timing = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, timing);
      paint();
      gl.endQuery(timer.TIME_ELAPSED_EXT);
    }

    /**
     * `look`: `{ yaw, pitch, area: [left, top, right, bottom], focus, ghost, apart, hot, tint, light, dyes, tints, sparks }`.
     * The area is in fractions of the canvas. `focus`: `{ at, near }`, a place and how close to it, 0 to 1. `ghost`: how
     * much its case lets see, 0 to 1. `apart`: how far its parts are from their place, 0 to 1. `hot`: the key of the part that is chosen. `light`: the page is as light as paper.
     * `dyes(piece)`: `[colour, how much]` of what shines. `tints`: the same for the parts that are painted, by their key.
     * `sparks`: `[place, colour, size, how much, lift]` of each bit of electricity. `lift`: how far towards the camera it goes,
     * for the ones that lie on a surface, which would cut them in half.
     * `zoom`: `{ at, half, far, k }`, a place, how far what is there reaches from it to each side, how far from it the camera
     * goes, in millimetres, and how much of the way there it is.
     * `acts`: how much of its way each thing that moves went, by its name.
     * `gone(piece)`: how much of it went away, 0 to 1. `opened`: `{ key, k }`, the part whose cover lets see what is within.
     */
    function draw(look) {
      if (scene && !gl.isContextLost()) timed(() => paint(look));
    }
    function paint(look) {
      const dpr = Math.min(Math.max(devicePixelRatio, 0.5) * fine, 2),
        W = Math.round(canvas.clientWidth * dpr),
        H = Math.round(canvas.clientHeight * dpr);
      if (!W || !H) return;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const [l, t, r, b] = look.area,
        aspect = W / H,
        { right, up, out } = seenFrom(look.yaw, look.pitch);
      taken = look.apart ?? 0;
      scene.acts = look.acts ?? {};
      const between = (one, other) => one.map((v, i) => v + (other[i] - v) * taken),
        middle = between(scene.middle, scene.wide.middle),
        box = scene.box.map((corner, i) => between(corner, scene.wide.box[i]));
      const { at: place = middle, near = 0 } = look.focus ?? {};
      const zoom = look.zoom ?? { at: middle, half: IN_PLACE, far: 1, k: 0 },
        whole = distance(aspect * (r - l), b - t, box, middle) * (1 - near * 0.52),
        far = whole ** (1 - zoom.k) * zoom.far ** zoom.k, // each instant it comes closer by the same part of what is left
        close = Math.min(NEAR, far * 0.2);
      aim = middle.map((v, i) => v + (place[i] - v) * near).map((v, i) => v + (zoom.at[i] - v) * zoom.k);
      eye = add(aim, out, far);
      const lens = new Float32Array([
        FOCUS / aspect,
        0,
        0,
        0,
        0,
        FOCUS,
        0,
        0,
        1 - l - r,
        t + b - 1,
        (FAR + close) / (close - FAR),
        -1,
        0,
        0,
        (2 * FAR * close) / (close - FAR),
        0,
      ]);
      const towards = (x, y, z, from) =>
        new Float32Array([
          x[0],
          y[0],
          z[0],
          0,
          x[1],
          y[1],
          z[1],
          0,
          x[2],
          y[2],
          z[2],
          0,
          -dot(x, from),
          -dot(y, from),
          -dot(z, from),
          1,
        ]);
      view = mul(lens, towards(right, up, out, eye));
      const ghost = look.ghost,
        hidden = (p) => ghost > 0.02 && p.shell,
        opened = look.opened?.k ?? 0,
        isCover = (p) => p.cover && opened > 0 && p.rides === look.opened.key,
        away = look.gone ?? (() => 0);
      const gone = (p) => {
          if (p.within && !(opened > 0.02 && p.within === look.opened.key)) return 1;
          return isCover(p) ? Math.max(away(p), opened) : away(p);
        },
        solid = (p) => p.solid && !hidden(p) && !(p.inside && ghost <= 0.02) && gone(p) < 1;
      left = gone; // for what is touched later

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadows.map);
      const send = (mesh) => {
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      };
      /** A piece where it is now. Without one, whatever comes next is in its place. */
      const sendPiece = ({ at }, piece = {}) => {
        const [move, tail] = movedBy(scene, piece, taken);
        gl.uniform3fv(at("moved"), move);
        gl.uniform3fv(at("tail"), tail);
        gl.uniform1i(at("tied"), Array.isArray(piece.rides) ? 1 : 0);
        if (piece.drawn) send(piece.drawn);
      };
      const see = ghost > 0.5,
        isThere = (p) => isShown(p, see) && gone(p) < 0.5,
        there = namesOf(isThere),
        acts = Object.values(scene.acts).join();
      // The sun looks only at what is there: the shadows of something small are as fine as the ones of the whole UPS.
      const room = roomOf(scene, isThere, taken),
        S = Math.min(room.reach * 1.5, REACH),
        deep = S * 4.7,
        sz = unit([-0.35, 0.85, 0.6]),
        sx = unit(cross([0, 1, 0], sz)),
        sy = cross(sz, sx);
      const sun = mul(
        new Float32Array([1 / S, 0, 0, 0, 0, 1 / S, 0, 0, 0, 0, -2 / deep, 0, 0, 0, -1, 1]),
        towards(sx, sy, sz, add(room.middle, sz, deep / 2)),
      );
      const changed = stale || shadows.there !== there;
      if (changed || shadows.apart !== taken || shadows.acts !== acts) {
        // the shadows only change when it opens, or when something goes away
        [stale, shadows.there, shadows.apart, shadows.acts] = [false, there, taken, acts];
        flat.use();
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadows.target);
        gl.viewport(0, 0, SHADOW, SHADOW);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(flat.at("view"), false, sun);
        gl.uniform4f(flat.at("sprite"), 0, 0, 0, 0);
        for (const p of scene.pieces) if (isThere(p)) sendPiece(flat, p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // The shade of the corners takes longer to work out: while it moves, only now and then.
        if (
          changed ||
          Math.abs(shadows.shaded - taken) > 0.25 ||
          (taken % 1 === 0 && shadows.shaded !== taken)
        ) {
          shadows.shaded = taken;
          shade(isThere, there, taken);
        }
      }
      main.use();
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const u = main.at,
        mode = (n, alpha = 1) => {
          gl.uniform1i(u("mode"), n);
          gl.uniform1f(u("alpha"), alpha);
        };
      gl.uniformMatrix4fv(u("view"), false, view);
      gl.uniformMatrix4fv(u("sun"), false, sun);
      gl.uniform3fv(u("eye"), eye);
      gl.uniform3fv(u("across"), right);
      gl.uniform3fv(u("upwards"), up);
      gl.uniform4f(u("sprite"), 0, 0, 0, 0);
      gl.uniform1i(u("map"), 0);
      gl.uniform1i(u("text"), 1);
      gl.uniform1i(u("cells"), 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_3D, shadows.cells);
      gl.uniform3fv(u("low"), shadows.low);
      gl.uniform3fv(u("span"), shadows.span);
      gl.uniform2f(u("ground"), scene.middle[0], scene.middle[2]);
      gl.uniform1f(u("cell"), shadows.cell);
      // The light of the studio goes with the camera, from the whole UPS to a part of it.
      const entire = { stage: [50, 0, 139], edges: [50, 139], scale: 1 },
        partly = {
          stage: [zoom.at[0], zoom.at[1] - zoom.half[1], zoom.at[2]],
          edges: [zoom.half[0], zoom.half[2]],
          scale: Math.hypot(...zoom.half) / WHOLE,
        };
      const standOn = ({ stage, edges, scale }) => {
        gl.uniform3fv(u("stage"), stage);
        gl.uniform2fv(u("edges"), edges);
        gl.uniform1f(u("scale"), scale);
      };
      const lit = {
        stage: entire.stage.map((v, i) => v + (partly.stage[i] - v) * zoom.k),
        edges: entire.edges,
        scale: 1 + (partly.scale - 1) * zoom.k,
      };
      standOn(lit);
      gl.uniform1f(u("bright"), look.light ? 1.25 : 0.8);
      gl.uniform1f(u("fine"), Math.min(Math.max(1500 / far, 2.4), 24)); // the grain of the plastic, however close it is
      gl.uniform4f(u("tint"), 0, 0, 0, 0);
      const seen = look.sparks.filter((s) => s[3] > 0.02),
        lamps = seen.filter((_, i) => i % Math.ceil(seen.length / 8 || 1) === 0).slice(0, 8);
      gl.uniform1i(u("lampCount"), lamps.length);
      if (lamps.length) {
        gl.uniform4fv(
          u("lamps[0]"),
          lamps.flatMap(([at, , , k]) => [...at, k]),
        );
        gl.uniform3fv(
          u("dyes[0]"),
          lamps.flatMap(([, colour]) => colour),
        );
      }
      const hot = (p) => gl.uniform4f(u("pick"), ...look.tint, p.key && p.key === look.hot ? 1 : 0);
      const sendSolid = (p) => {
        hot(p);
        const [colour, on] = look.dyes(p);
        gl.uniform3fv(u("dye"), colour);
        const [paint, much] = (p.tinted && look.tints[p.key]) || [[0, 0, 0], 0];
        gl.uniform4f(u("tint"), ...paint, much);
        gl.uniform1f(u("gone"), gone(p));
        mode(0, on);
        sendPiece(main, p);
      };
      const shown = scene.pieces.filter(solid),
        fading = shown.filter((p) => gone(p) > 0);
      for (const p of shown) if (!gone(p)) sendSolid(p);
      // What comes or goes does it as one picture: first how near each thing is, and then only what is in front.
      if (fading.length) {
        flat.use();
        gl.colorMask(false, false, false, false);
        gl.uniformMatrix4fv(flat.at("view"), false, view);
        for (const p of fading) sendPiece(flat, p);
        gl.colorMask(true, true, true, true);
        main.use();
        gl.depthFunc(gl.LEQUAL);
        for (const p of fading) sendSolid(p);
        gl.depthFunc(gl.LESS);
      }
      gl.uniform4f(u("pick"), 0, 0, 0, 0);
      gl.depthMask(false);
      sendPiece(main);
      // The floor of the whole UPS goes away, and then the one of the part comes.
      const stand = zoom.k < 0.5 ? entire : partly;
      if (eye[1] > stand.stage[1]) {
        standOn(stand);
        mode(3);
        gl.uniform1f(u("gone"), 1 - Math.abs(1 - 2 * zoom.k));
        gl.uniform4f(u("tint"), ...look.tint, 0);
        gl.uniform3f(u("moved"), 0, stand.stage[1], 0);
        send(floor);
        gl.uniform3fv(u("moved"), IN_PLACE);
        standOn(lit);
      }
      gl.activeTexture(gl.TEXTURE1);
      for (const p of scene.pieces)
        if (p.label && !(p.inside && ghost <= 0.02) && gone(p) < 1) {
          gl.uniform1f(u("gone"), gone(p));
          mode(2, p.label.ink * (p.inside ? ghost : p.shell ? 1 - ghost : 1));
          gl.bindTexture(gl.TEXTURE_2D, p.drawn.texture);
          sendPiece(main, p);
        }
      if (ghost > 0.02) {
        // The case goes away as the rest is taken apart.
        mode(1, (0.35 + 0.65 * (1 - ghost) ** 2 * 4) * (1 - taken * 0.8));
        for (const p of scene.pieces)
          if (p.shell && p.solid && !p.core && gone(p) < 1) {
            gl.uniform1f(u("gone"), gone(p));
            hot(p);
            sendPiece(main, p);
          }
      }
      gl.uniform1f(u("gone"), 0);
      if (opened > 0) {
        for (const p of scene.pieces)
          if (isCover(p) && p.solid) {
            mode(1, opened * 0.55 * (p.veil ?? 1));
            hot(p);
            sendPiece(main, p);
          }
      }
      sendPiece(main);
      for (const [at, colour, size, k, lift = 0] of seen) {
        mode(4, k);
        gl.uniform1f(u("lift"), lift);
        gl.uniform3fv(u("dye"), colour);
        gl.uniform4f(u("sprite"), ...at, size);
        send(dot3);
      }
      gl.uniform4f(u("sprite"), 0, 0, 0, 0);
      gl.depthMask(true);
    }
    /** Where a point shows, in fractions of the canvas. */
    function project(p) {
      const [x, y, w] = [0, 1, 3].map(
        (i) => view[i] * p[0] + view[4 + i] * p[1] + view[8 + i] * p[2] + view[12 + i],
      );
      return [(x / w) * 0.5 + 0.5, 0.5 - (y / w) * 0.5];
    }
    /** The way from the camera to a spot of the canvas, also in fractions. */
    function ray(x, y) {
      const [nx, ny] = [x * 2 - 1, 1 - y * 2],
        rows = [0, 1].map((i) => [0, 1, 2, 3].map((k) => view[k * 4 + i] - [nx, ny][i] * view[k * 4 + 3]));
      const way = unit(cross(rows[0].slice(0, 3), rows[1].slice(0, 3)));
      return dot(way, sub(aim, eye)) < 0 ? way.map((v) => -v) : way;
    }
    /** The first piece on the way from the camera, or null. `open`: through its case. */
    function hit(way, open) {
      let best = null,
        near = Infinity;
      for (const p of scene.pieces) {
        if (!p.solid || (open ? p.shell : p.inside) || (taken && Array.isArray(p.rides)) || left(p) > 0.5)
          continue;
        const from = sub(eye, movedBy(scene, p, taken)[0]);
        if (cut(p.extent, from, way) == null) continue;
        for (const b of p.solid.boxes) {
          const d = cut(b, from, way);
          if (d != null && d < near) [best, near] = [p, d];
        }
      }
      return best && { piece: best, distance: near };
    }
    /** From where to where the parts of some names go, in their place: its middle, and how far it reaches to each side. */
    function bounds(names) {
      const all = scene.pieces.filter((p) => p.solid && !p.within && !p.aside && names.includes(p.rides)),
        ends = [0, 1, 2].map((i) => [
          Math.min(...all.map((p) => p.extent[i])),
          Math.max(...all.map((p) => p.extent[i + 3])),
        ]);
      return { at: ends.map(([a, b]) => (a + b) / 2), half: ends.map(([a, b]) => (b - a) / 2) };
    }
    /** How far the camera has to be for something that reaches that much to fill its part of the window, however it is turned. */
    function farFrom([x, y, z], [l, t, r, b]) {
      const around = Math.hypot(x, z),
        tall = y + around * 0.42,
        aspect = canvas.clientWidth / canvas.clientHeight;
      return FOCUS * Math.max(around / (0.84 * (r - l) * aspect), tall / (0.84 * (b - t))) + around * 0.6;
    }
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); // the driver restarted
    canvas.addEventListener("webglcontextrestored", () => {
      prepare();
      api.onback?.();
    });
    const api = { build, draw, warm, project, ray, hit, bounds, farFrom, eye: () => eye, onback: null };
    return api;
  }
  /** How far along the way a box begins, or null if it is not there. */
  function cut(b, from, way) {
    let near = 0.5,
      far = Infinity;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(way[k]) < 1e-6) {
        if (from[k] <= b[k] || from[k] >= b[k + 3]) return null;
        continue;
      }
      const [p, q] = [(b[k] - from[k]) / way[k], (b[k + 3] - from[k]) / way[k]];
      near = Math.max(near, Math.min(p, q));
      far = Math.min(far, Math.max(p, q));
    }
    return near < far ? near : null;
  }

  return { start };
})();
