/** Solids for WebGL, with nothing else: the maths they need, and triangles by the shape they make. */
const Solids = (() => {
  /* ---------- maths ---------- */
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k),
    sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
  };
  // Matrices by columns, as WebGL wants them.
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
  };
  const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const smooth = (a, b, v) => {
    const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };
  /** A point of a Bézier curve. */
  const bezier = ([a, b, c, d], t) =>
    a.map(
      (_, i) =>
        (1 - t) ** 3 * a[i] + 3 * t * (1 - t) ** 2 * b[i] + 3 * t * t * (1 - t) * c[i] + t ** 3 * d[i],
    );

  /* ---------- solids ---------- */
  /** Triangles of a part, and the boxes they take up: `[x, y, z, x2, y2, z2]`. */
  class Solid {
    constructor() {
      this.v = [];
      this.boxes = [];
      this.look("#3a3f43");
    }
    /** `gloss`: 0 matt, 1 polished metal. `light`: it shines with the colour that its part has at that moment. */
    look(color, gloss = 0.35, light = 0) {
      this.c = linear(color);
      this.g = gloss;
      this.e = light;
      return this;
    }
    p(p, n) {
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], this.c[0], this.c[1], this.c[2], this.g, this.e);
    }
    quad(a, b, c, d, n) {
      this.p(a, n);
      this.p(b, n);
      this.p(c, n);
      this.p(a, n);
      this.p(c, n);
      this.p(d, n);
      return this;
    }
    /** A box with its edges cut by `r`. */
    box(x, y, z, w, h, d, r = 1) {
      r = Math.min(r, w / 2, h / 2, d / 2);
      const o = [x, y, z],
        s = [w, h, d],
        cut = r > 0.05;
      this.boxes.push([...o, ...add(o, s)]);
      const at = (k, axis) => k.map((side, i) => o[i] + (side ? s[i] : 0) + (i === axis ? 0 : side ? -r : r));
      for (let a = 0; a < 3; a++)
        for (const side of [0, 1]) {
          const [b, c] = [(a + 1) % 3, (a + 2) % 3],
            corner = (i, j) => {
              const q = [0, 0, 0];
              q[a] = side;
              q[b] = i;
              q[c] = j;
              return at(q, a);
            },
            n = [0, 0, 0];
          n[a] = side ? 1 : -1;
          this.quad(corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1), n);
          if (cut)
            for (const other of [0, 1]) {
              const edge = (j, axis) => {
                  const u = [0, 0, 0];
                  u[a] = side;
                  u[b] = other;
                  u[c] = j;
                  return at(u, axis);
                },
                m = [0, 0, 0];
              m[a] = side ? 0.707 : -0.707;
              m[b] = other ? 0.707 : -0.707;
              this.quad(edge(0, a), edge(1, a), edge(1, b), edge(0, b), m);
            }
        }
      if (cut)
        for (let i = 0; i < 8; i++) {
          const k = [i & 1, (i >> 1) & 1, (i >> 2) & 1],
            n = unit(k.map((v) => (v ? 1 : -1)));
          for (const a of [0, 1, 2]) this.p(at(k, a), n);
        }
      return this;
    }
    /** A disc with thickness along an axis; `inner` makes it a ring. */
    round(c, axis, r, len, inner = 0, sides = 36) {
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3],
        at = (t, q, h) => {
          const p = [...c];
          p[axis] += h;
          p[i] += Math.cos(t) * q;
          p[j] += Math.sin(t) * q;
          return p;
        };
      const out = (t, k) => {
          const n = [0, 0, 0];
          n[i] = Math.cos(t) * k;
          n[j] = Math.sin(t) * k;
          return n;
        },
        up = [0, 0, 0],
        down = [0, 0, 0];
      up[axis] = 1;
      down[axis] = -1;
      const from = c.map((v, k) => (k === axis ? v : v - r)),
        to = c.map((v, k) => (k === axis ? v + len : v + r));
      this.boxes.push([...from, ...to]);
      for (let k = 0; k < sides; k++) {
        const [a, b] = [k, k + 1].map((v) => (v / sides) * Math.PI * 2);
        const wall = (q, s) => {
          const [na, nb] = [out(a, s), out(b, s)];
          this.p(at(a, q, 0), na);
          this.p(at(b, q, 0), nb);
          this.p(at(b, q, len), nb);
          this.p(at(a, q, 0), na);
          this.p(at(b, q, len), nb);
          this.p(at(a, q, len), na);
        };
        wall(r, 1);
        if (inner) wall(inner, -1);
        this.quad(at(a, inner, len), at(b, inner, len), at(b, r, len), at(a, r, len), up);
        this.quad(at(a, inner, 0), at(b, inner, 0), at(b, r, 0), at(a, r, 0), down);
      }
      return this;
    }
    /** A cable along several Bézier curves, one after another. */
    hose(curves, r, sides = 10, steps = 18) {
      let last = null,
        before = null,
        side = [0, 0, 1];
      for (const curve of curves)
        for (let s = last ? 1 : 0; s <= steps; s++) {
          const t = s / steps,
            p = bezier(curve, t),
            dir = unit(sub(bezier(curve, Math.min(t + 0.01, 1)), bezier(curve, Math.max(t - 0.01, 0))));
          const flat = cross(dir, side),
            u = unit(Math.hypot(...flat) < 0.05 ? cross(dir, [1, 0, 0]) : flat),
            v = cross(dir, u);
          side = unit(cross(u, dir));
          const ring = times(sides + 1, (k) => {
            const a = (k / sides) * Math.PI * 2,
              n = add(
                u.map((q) => q * Math.cos(a)),
                v,
                Math.sin(a),
              );
            return [add(p, n, r), n];
          });
          if (last) {
            for (let k = 0; k < sides; k++) {
              const [A, B, C, D] = [last[k], last[k + 1], ring[k + 1], ring[k]];
              for (const q of [A, B, C, A, C, D]) this.p(...q);
            }
            this.boxes.push([
              ...p.map((q, i) => Math.min(q, before[i]) - r),
              ...p.map((q, i) => Math.max(q, before[i]) + r),
            ]);
          }
          [last, before] = [ring, p];
        }
      return this;
    }
    /** A flat bar that lies on a wall that looks at `z`, turned by `angle`. */
    bar(cx, cy, z, long, thick, angle) {
      const [c, s] = [Math.cos(angle) / 2, Math.sin(angle) / 2],
        at = (a, b) => [cx + a * long * c - b * thick * s, cy + a * long * s + b * thick * c, z];
      return this.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [0, 0, 1]);
    }
    /** A surface through a grid of points, `at(i, j)`, whose light follows its shape. */
    skin(n, m, at, flip = 1) {
      const points = times(n, (i) => times(m, (j) => at(i, j)));
      const normal = (i, j) => {
        const a = points[Math.min(i + 1, n - 1)][j],
          b = points[Math.max(i - 1, 0)][j],
          c = points[i][Math.min(j + 1, m - 1)],
          d = points[i][Math.max(j - 1, 0)];
        return unit(cross(sub(a, b), sub(c, d)).map((v) => v * flip));
      };
      const normals = times(n, (i) => times(m, (j) => normal(i, j)));
      for (let i = 0; i < n - 1; i++)
        for (let j = 0; j < m - 1; j++)
          for (const [a, b] of [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j],
            [i + 1, j + 1],
            [i, j + 1],
          ])
            this.p(points[a][b], normals[a][b]);
      return this;
    }
  }

  return { add, sub, dot, cross, unit, mul, linear, times, smooth, bezier, Solid };
})();
