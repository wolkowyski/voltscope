/** Draws a model with WebGL 2, with its light, its shadows and the electricity that runs along it. */
const Engine = (() => {
  const { add, sub, dot, cross, unit, mul, times, Solid } = Solids;
  const STILL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const VERTEX = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in float e;
uniform mat4 view, sun; uniform vec4 sprite; uniform vec3 across, upwards; out vec3 at, normal; out vec4 tone, shade; out float led;
void main() { vec3 w = sprite.w > 0. ? sprite.xyz + (across * p.x + upwards * p.y) * sprite.w : p; at = w; normal = n; tone = c; led = e; shade = sun * vec4(w + n * 1.6, 1); /* a little out of the surface, so that it does not shade itself */ gl_Position = view * vec4(w, 1); }`;
  const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 at, normal; in vec4 tone, shade; in float led; out vec4 color;
const int GHOST = 1, LABEL = 2, FLOOR = 3, GLOW = 4;
uniform vec3 eye, dye; uniform float alpha, dim, bright; uniform int mode, lampCount; uniform vec4 pick, tint; uniform sampler2DShadow map; uniform sampler2D text; uniform vec2 ground;
uniform vec4 lamps[8]; uniform vec3 dyes[8];
float grain(vec3 p) { p = fract(floor(p * 2.2) * .3183 + .1); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float shadow(vec3 n, vec3 l) { vec3 s = shade.xyz / shade.w * .5 + .5; s.z -= .0014 + .004 * (1. - max(dot(n, l), 0.)); float v = 0.; for (int i = 0; i < 9; i++) v += texture(map, s + vec3(vec2(i % 3 - 1, i / 3 - 1) / 1100., 0)); return v / 9.; }
vec3 lampAt(int i, vec3 n, float soft) { vec3 d = lamps[i].xyz - at; float q = dot(d, d); return dyes[i] * lamps[i].w * (max(dot(n, normalize(d)), 0.) * .8 + .2) * 420. / (q + soft); }
void main() {
  vec3 l = normalize(vec3(-.35, .85, .6));
  if (mode == LABEL) { float t = texture(text, tone.xy).a * alpha * (1. - dim); color = vec4(vec3(.86, .88, .87) * t, t); return; }
  if (mode == GLOW) { float r = length(tone.xy), g = exp(-r * r * 26.) + .34 * exp(-r * r * 5.); g *= smoothstep(1., .5, r) * alpha; color = bright > 1. ? vec4(pow(dye, vec3(1. / 2.2)) * min(g * 1.4, 1.), min(g * 1.4, 1.)) : vec4(dye * g, 0); return; }
  if (mode == FLOOR) {
    vec3 spill = vec3(0); for (int i = 0; i < lampCount; i++) spill += lampAt(i, vec3(0, 1, 0), 900.);
    float r = length((at.xz - ground) / vec2(330., 330.)), fade = smoothstep(1., .3, r);
    // Under it, where hardly any light arrives, on top of the shadow of the sun.
    vec2 q = max(abs(at.xz - vec2(50., 139.)) - vec2(44., 132.), 0.); float under = exp(-length(q) / 16.) * .55;
    color = vec4((1. - exp(-spill * .5)) * fade * bright, max((1. - shadow(vec3(0, 1, 0), l)) * .42, under) * fade); return;
  }
  vec3 v = normalize(eye - at), n = normalize(normal); if (dot(n, v) < 0.) n = -n;
  vec3 base = mix(tone.rgb, tint.rgb * (.35 + .65 * dot(tone.rgb, vec3(3.))), tint.a); float gloss = tone.a;
  if (gloss < .6) n = normalize(n + (vec3(grain(at), grain(at + 7.), grain(at + 13.)) - .5) * .05); // plastic is never quite smooth
  vec3 l2 = normalize(vec3(.8, .25, .35)), l3 = normalize(vec3(-.5, .1, -.9)), h = normalize(l + v);
  float metal = smoothstep(.6, .95, gloss), sharp = mix(14., 150., gloss), rim = pow(1. - max(dot(n, v), 0.), 3.5);
  if (mode == GHOST) { float spark = pow(max(dot(n, h), 0.), 60.), a = alpha * (.05 + rim * .55 + spark * .5); color = vec4(vec3(.62, .72, .72) * a, a); return; }
  float lit = shadow(n, l);
  vec3 sky = mix(vec3(.10, .105, .11), vec3(.58, .62, .64), n.y * .5 + .5) * bright, glint = mix(vec3(.055), base * 1.5 + .08, metal);
  vec3 c = base * (1. - metal * .5) * (sky + vec3(3., 2.9, 2.7) * max(dot(n, l), 0.) * lit + vec3(.7, .8, .86) * max(dot(n, l2), 0.) + vec3(.5) * max(dot(n, l3), 0.));
  c += glint * (pow(max(dot(n, h), 0.), sharp) * lit * mix(.9, 3.4, gloss) + (pow(max(dot(n, normalize(l2 + v)), 0.), sharp * .5) + pow(max(dot(n, normalize(l3 + v)), 0.), sharp * .5)) * .7) + rim * vec3(.10, .125, .13) * (.5 + gloss) * bright;
  for (int i = 0; i < lampCount; i++) c += lampAt(i, n, 260.) * (base + .03);
  if (led > .5) c = mix(base * .3, dye * 1.7 + dot(dye, vec3(.12)), alpha);
  c += pick.rgb * (pow(1. - max(dot(n, v), 0.), 1.5) * 1.2 + .14) * pick.a;
  c = 1. - exp(-c * 1.45 * (1. - dim));
  // The cables go away little by little.
  float solid = smoothstep(255., 165., length(at.xz - ground));
  color = vec4(pow(c, vec3(1. / 2.2)), 1) * solid;
}`;
  const FLAT = "#version 300 es\nprecision highp float; void main() {}";
  const SHADOW = 2048,
    FOCUS = 3.6,
    NEAR = 100,
    FAR = 4000;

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
      aim = eye;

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
      shadows = { map, target };
      live = [];
    }
    try {
      prepare();
    } catch (error) {
      console.error(error);
      return null;
    }

    /** A text as a texture, with the shape of its place. */
    function written({ text, corners, weight }) {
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
      pen.fillText(text, paper.width / 2, paper.height * 0.54);
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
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
      scene = next;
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
    function distance(wide, high) {
      const [a, b] = scene.box,
        corners = times(8, (i) =>
          sub([i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]], scene.middle),
        );
      const reach = Math.max(...corners.map((c) => Math.hypot(c[0], c[2]))) * 0.92,
        tall = Math.max(...corners.map((c) => Math.abs(c[1]))) + reach * 0.42;
      return Math.max((reach * FOCUS) / wide, (tall * FOCUS) / high) * 0.8 + reach * 0.4;
    }

    /**
     * `look`: `{ yaw, pitch, area: [left, top, right, bottom], ghost, hot, tint, light, dyes, battery, sparks }`.
     * The area is in fractions of the canvas. `ghost`: how much its case lets see, 0 to 1. `hot`: the key of the part
     * that is chosen. `light`: the page is as light as paper. `dyes(piece)`: `[colour, how much]` of what shines.
     * `battery`: `[colour, how much]`. `sparks`: `[place, colour, size, how much]` of each bit of electricity.
     */
    function draw(look) {
      if (!scene || gl.isContextLost()) return;
      const dpr = Math.min(devicePixelRatio, 2),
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
      const far = distance(aspect * (r - l), b - t);
      eye = add(scene.middle, out, far);
      aim = scene.middle;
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
        (FAR + NEAR) / (NEAR - FAR),
        -1,
        0,
        0,
        (2 * FAR * NEAR) / (NEAR - FAR),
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
      const sz = unit([-0.35, 0.85, 0.6]),
        sx = unit(cross([0, 1, 0], sz)),
        sy = cross(sz, sx),
        S = 300,
        deep = 1400;
      const sun = mul(
        new Float32Array([1 / S, 0, 0, 0, 0, 1 / S, 0, 0, 0, 0, -2 / deep, 0, 0, 0, -1, 1]),
        towards(sx, sy, sz, add(scene.middle, sz, 700)),
      );
      const ghost = look.ghost,
        hidden = (p) => ghost > 0.02 && p.shell,
        solid = (p) => p.solid && !hidden(p) && !(p.inside && ghost <= 0.02);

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
      const see = ghost > 0.5;
      if (stale || shadows.see !== see) {
        // the shadows only change when it opens
        [stale, shadows.see] = [false, see];
        flat.use();
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadows.target);
        gl.viewport(0, 0, SHADOW, SHADOW);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(flat.at("view"), false, sun);
        gl.uniform4f(flat.at("sprite"), 0, 0, 0, 0);
        for (const p of scene.pieces) if (p.solid && (see ? !p.shell : !p.inside)) send(p.drawn);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
      gl.uniform2f(u("ground"), scene.middle[0], scene.middle[2]);
      gl.uniform1f(u("bright"), look.light ? 1.25 : 0.8);
      gl.uniform1f(u("dim"), 0);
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
      for (const p of scene.pieces) {
        if (!solid(p)) continue;
        hot(p);
        const [colour, on] = look.dyes(p);
        gl.uniform3fv(u("dye"), colour);
        gl.uniform4f(u("tint"), ...(p.tinted ? [...look.battery[0], look.battery[1]] : [0, 0, 0, 0]));
        mode(0, on);
        send(p.drawn);
      }
      gl.uniform4f(u("pick"), 0, 0, 0, 0);
      gl.depthMask(false);
      if (eye[1] > 0) {
        mode(3);
        send(floor);
      }
      gl.activeTexture(gl.TEXTURE1);
      for (const p of scene.pieces)
        if (p.label && !(p.inside && ghost <= 0.02)) {
          mode(2, p.label.ink * (p.inside ? ghost : p.shell ? 1 - ghost : 1));
          gl.bindTexture(gl.TEXTURE_2D, p.drawn.texture);
          send(p.drawn);
        }
      if (ghost > 0.02) {
        mode(1, 0.35 + 0.65 * (1 - ghost) ** 2 * 4);
        for (const p of scene.pieces)
          if (p.shell && p.solid && !p.core) {
            hot(p);
            send(p.drawn);
          }
      }
      for (const [at, colour, size, k] of seen) {
        mode(4, k);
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
        if (!p.solid || (open ? p.shell : p.inside) || cut(p.extent, eye, way) == null) continue;
        for (const b of p.solid.boxes) {
          const d = cut(b, eye, way);
          if (d != null && d < near) [best, near] = [p, d];
        }
      }
      return best && { piece: best, distance: near };
    }
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); // the driver restarted
    canvas.addEventListener("webglcontextrestored", () => {
      prepare();
      api.onback?.();
    });
    const api = { build, draw, project, ray, hit, eye: () => eye, onback: null };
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
