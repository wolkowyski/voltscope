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
  /** The outline of a rectangle with its corners rounded, as `[x, y, nx, ny]`: each point and where it looks. */
  const rounded = (x, y, w, h, r, sides = 5) =>
    [
      [x + w - r, y + h - r],
      [x + r, y + h - r],
      [x + r, y + r],
      [x + w - r, y + r],
    ].flatMap(([cx, cy], corner) =>
      times(sides + 1, (i) => {
        const a = ((corner + i / sides) * Math.PI) / 2;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)];
      }),
    );
  /** The outline of any shape with corners, `[x, y]` around it. */
  const angular = (points) =>
    points.flatMap(([x, y], i) => {
      const [X, Y] = points[(i + 1) % points.length],
        l = Math.hypot(X - x, Y - y),
        n = [(Y - y) / l, (x - X) / l];
      return [
        [x, y, ...n],
        [X, Y, ...n],
      ];
    });

  /** Triangles of a part, and the boxes they take up: `[x, y, z, x2, y2, z2, how full]`. */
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
    /** A box with its edges cut by `r`. The light goes around each cut as if it were round. */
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
              m[b] = other ? 1 : -1;
              const [p, q, s, t] = [edge(0, a), edge(1, a), edge(1, b), edge(0, b)];
              for (const [place, looks] of [
                [p, n],
                [q, n],
                [s, m],
                [p, n],
                [s, m],
                [t, m],
              ])
                this.p(place, looks);
            }
        }
      if (cut)
        for (let i = 0; i < 8; i++) {
          const k = [i & 1, (i >> 1) & 1, (i >> 2) & 1];
          for (const a of [0, 1, 2])
            this.p(
              at(k, a),
              k.map((v, axis) => (axis === a ? (v ? 1 : -1) : 0)),
            );
        }
      return this;
    }
    /** A flat shape that grows along z, from a place to another, with its last edge rounded by `r`. */
    slab(shape, from, to, r = 1, steps = 3) {
      const way = Math.sign(to - from),
        rows = [
          [from, 0, 0],
          ...times(steps + 1, (k) => {
            const a = ((k / steps) * Math.PI) / 2;
            return [to - way * r * (1 - Math.sin(a)), r * (1 - Math.cos(a)), a];
          }),
        ];
      const at = ([z, inset, a], [x, y, nx, ny]) => [
        [x - nx * inset, y - ny * inset, z],
        [nx * Math.cos(a), ny * Math.cos(a), way * Math.sin(a)],
      ];
      for (let i = 0; i < shape.length; i++) {
        const [p, q] = [shape[i], shape[(i + 1) % shape.length]];
        for (let k = 0; k < rows.length - 1; k++) {
          const [a, b, c, d] = [at(rows[k], p), at(rows[k], q), at(rows[k + 1], q), at(rows[k + 1], p)];
          for (const corner of [a, b, c, a, c, d]) this.p(...corner);
        }
      }
      const middle = [0, 1].map((k) => shape.reduce((sum, s) => sum + s[k], 0) / shape.length),
        top = shape.map((s) => at(rows.at(-1), s)[0]);
      top.forEach((p, i) => {
        for (const corner of [[...middle, to], p, top[(i + 1) % top.length]]) this.p(corner, [0, 0, way]);
      });
      const [xs, ys] = [0, 1].map((k) => shape.map((s) => s[k]));
      this.boxes.push([
        Math.min(...xs),
        Math.min(...ys),
        Math.min(from, to),
        Math.max(...xs),
        Math.max(...ys),
        Math.max(from, to),
      ]);
      return this;
    }
    /** The same standing up: `shape` is seen from above, and it grows along y. */
    standing(shape, from, to, r = 1, steps = 3) {
      const flat = Object.assign(new Solid(), { c: this.c, g: this.g, e: this.e }).slab(
        shape,
        from,
        to,
        r,
        steps,
      );
      for (let i = 0; i < flat.v.length; i += 11) {
        const [x, y, z, nx, ny, nz, ...rest] = flat.v.slice(i, i + 11);
        this.v.push(x, z, y, nx, nz, ny, ...rest);
      }
      this.boxes.push(...flat.boxes.map(([a, b, c, d, e, f]) => [a, c, b, d, f, e]));
      return this;
    }
    /** Wire wound around a shape seen from above, turn over turn from one height to another. With no turns, a sheet. */
    wound(shape, from, to, turns = 0, wire = 0) {
      const steps = turns * 6 || 1,
        around = [...shape, shape[0]];
      this.skin(
        around.length,
        steps + 1,
        (i, j) => {
          const [x, z, nx, nz] = around[i],
            k = ((j / 6) % 1) * 2 - 1,
            out = wire * Math.sqrt(1 - k * k);
          return [x + nx * out, from + ((to - from) * j) / steps, z + nz * out];
        },
        -1,
      );
      const [xs, zs] = [0, 1].map((k) => shape.map((s) => s[k]));
      const [a, b, c, d] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      this.boxes.push([a, from, b, c, to, d]);
      return this;
    }
    /** A sheet rolled up around `[x, z]`, from a radius to another, whose end is let loose for `tail` millimetres. */
    rolled([x, z], [from, to], [low, high], turns, tail = 0, lift = 0) {
      const along = Math.round(turns * 28),
        loose = tail ? 6 : 0;
      this.skin(along + loose + 1, 2, (i, j) => {
        const y = j ? high : low,
          left = ((along - i) / 28) * 2 * Math.PI,
          r = from + ((to - from) * i) / along;
        if (i <= along) return [x + Math.sin(-left) * r, y, z + Math.cos(left) * r];
        const s = (i - along) / loose;
        return [x + tail * s, y, z + to + lift * s * s];
      });
      return this;
    }
    /** What a lathe makes along an axis: `profile` has its radius at each distance from `c`. */
    turned(c, axis, profile, sides = 48) {
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
      const at = (k, s) => {
        const [r, h] = profile[k],
          [r1, h1] = profile[Math.max(k - 1, 0)],
          [r2, h2] = profile[Math.min(k + 1, profile.length - 1)],
          l = Math.hypot(r2 - r1, h2 - h1) || 1,
          a = (s / sides) * Math.PI * 2,
          p = [...c],
          n = [0, 0, 0];
        p[axis] += h;
        p[i] += Math.cos(a) * r;
        p[j] += Math.sin(a) * r;
        n[axis] = (r1 - r2) / l;
        n[i] = (Math.cos(a) * (h2 - h1)) / l;
        n[j] = (Math.sin(a) * (h2 - h1)) / l;
        return [p, n];
      };
      for (let k = 0; k < profile.length - 1; k++)
        for (let s = 0; s < sides; s++) {
          const [A, B, C, D] = [at(k, s), at(k, s + 1), at(k + 1, s + 1), at(k + 1, s)];
          for (const q of [A, B, C, A, C, D]) this.p(...q);
        }
      const wide = Math.max(...profile.map((p) => p[0])),
        [low, high] = [Math.min(...profile.map((p) => p[1])), Math.max(...profile.map((p) => p[1]))];
      this.boxes.push([
        ...c.map((v, k) => (k === axis ? v + low : v - wide)),
        ...c.map((v, k) => (k === axis ? v + high : v + wide)),
      ]);
      return this;
    }
    /** A disc with thickness along an axis; `inner` makes it a ring. */
    round(c, axis, r, len, inner = 0, sides = 48) {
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
    /**
     * A cable along several Bézier curves, one after another. `tied`: each of its ends is on a part of its own, so
     * every point says how far along it is, in the place of its light.
     */
    hose(curves, r, sides = 10, steps = 18, tied = false) {
      let last = null,
        before = null,
        side = [0, 0, 1];
      for (const [nth, curve] of curves.entries())
        for (let s = last ? 1 : 0; s <= steps; s++) {
          const t = s / steps,
            along = tied ? (nth + t) / curves.length : this.e,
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
            return [add(p, n, r), n, along];
          });
          if (last) {
            const light = this.e;
            for (let k = 0; k < sides; k++) {
              const [A, B, C, D] = [last[k], last[k + 1], ring[k + 1], ring[k]];
              for (const [at, looks, far] of [A, B, C, A, C, D]) {
                this.e = far;
                this.p(at, looks);
              }
            }
            this.e = light;
            this.boxes.push([
              ...p.map((q, i) => Math.min(q, before[i]) - r),
              ...p.map((q, i) => Math.max(q, before[i]) + r),
              0.2, // thin and round: hardly any light is lost beside it
            ]);
          }
          [last, before] = [ring, p];
        }
      return this;
    }
    /** A flat bar that lies on a wall that looks at `z`, turned by `angle`. */
    bar(cx, cy, z, long, thick, angle, towards = 1) {
      const [c, s] = [Math.cos(angle) / 2, Math.sin(angle) / 2],
        at = (a, b) => [cx + a * long * c - b * thick * s, cy + a * long * s + b * thick * c, z];
      return this.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [0, 0, towards]);
    }
    /** A surface through a grid of points, `at(i, j)`, whose light follows its shape. `deep`: how dark each point is, 0 to 1. */
    skin(n, m, at, flip = 1, deep = null) {
      const points = times(n, (i) => times(m, (j) => at(i, j)));
      const normal = (i, j) => {
        const a = points[Math.min(i + 1, n - 1)][j],
          b = points[Math.max(i - 1, 0)][j],
          c = points[i][Math.min(j + 1, m - 1)],
          d = points[i][Math.max(j - 1, 0)];
        return unit(cross(sub(a, b), sub(c, d)).map((v) => v * flip));
      };
      const normals = times(n, (i) => times(m, (j) => normal(i, j))),
        [color, gloss] = [this.c, this.g];
      for (let i = 0; i < n - 1; i++)
        for (let j = 0; j < m - 1; j++)
          for (const [a, b] of [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j],
            [i + 1, j + 1],
            [i, j + 1],
          ]) {
            const left = 1 - (deep?.(a, b) ?? 0);
            [this.c, this.g] = [color.map((v) => v * left), gloss * left];
            this.p(points[a][b], normals[a][b]);
          }
      [this.c, this.g] = [color, gloss];
      return this;
    }
  }

  return { add, sub, dot, cross, unit, mul, linear, times, smooth, bezier, rounded, angular, Solid };
})();
