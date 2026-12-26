// Arc length correspondence, then PCA via the small sample-space Gram matrix.
const Shape = (() => {
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  function resample(path) {
    let d = [0];
    for (let i = 1; i < path.length; i++)
      d.push(
        d[i - 1] +
          Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
      );
    let j = 1;
    return Array.from({ length: 48 }, (_, i) => {
      let t = (d.at(-1) * i) / 47;
      if (!t) return [...path[0]];
      while (j < d.length - 1 && d[j] < t) j++;
      let f = (t - d[j - 1]) / (d[j] - d[j - 1] || 1);
      return path[j].map((x, k) => path[j - 1][k] * (1 - f) + x * f);
    });
  }
  function fit(samples) {
    let groups = new Map();
    samples.forEach((p, i) => {
      if (!groups.has(p.length)) groups.set(p.length, []);
      groups.get(p.length).push(i);
    });
    let ids = [...groups.values()].sort((a, b) => b.length - a.length)[0];
    if (!ids || ids.length < 3 || ids.length > 6) return null;
    let rows = ids.map((i) => {
      let p = samples[i].flatMap(resample),
        lo = Infinity,
        hi = -Infinity;
      for (let [x] of p) {
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
      return p.flatMap(([x, y]) => [x - (hi + lo) / 2 + 360, y]);
    });
    let n = rows.length,
      mean = rows[0].map((_, j) => rows.reduce((s, r) => s + r[j], 0) / n);
    let X = rows.map((r) => r.map((x, j) => x - mean[j]));
    let K = X.map((r) => X.map((b) => dot(r, b))),
      axes = [];
    for (let k = 0; k < Math.min(n - 1, 3); k++) {
      let v = K.reduce((a, b) => (dot(a, a) > dot(b, b) ? a : b)).slice();
      for (let it = 0; it < 30; it++) {
        let u = K.map((r) => dot(r, v)),
          norm = Math.sqrt(dot(u, u));
        if (norm < 1e-7) break;
        v = u.map((x) => x / norm);
      }
      let lambda = dot(
        v,
        K.map((r) => dot(r, v)),
      );
      if (lambda < 0.01) break;
      axes.push(
        mean.map(
          (_, j) =>
            X.reduce((s, row, i) => s + row[j] * v[i], 0) / Math.sqrt(n - 1),
        ),
      );
      K = K.map((r, i) => r.map((x, j) => x - lambda * v[i] * v[j]));
    }
    if (!axes.length) return null;
    return {
      ids,
      rank: axes.length,
      generate(id, random, strength = 1) {
        let row = rows[ids.indexOf(id)],
          weights = axes.map(() => random() * 2);
        let out = [];
        for (let j = 0; j < mean.length; j += 2) {
          if (j % 96 === 0) out.push([]);
          out.at(-1).push(
            [j, j + 1].map((i) => {
              let delta =
                (mean[i] - row[i]) * 0.28 +
                axes.reduce((s, a, k) => s + a[i] * weights[k] * 0.48, 0);
              return row[i] + strength * 18 * Math.tanh(delta / 18);
            }),
          );
        }
        return out;
      },
    };
  }
  return { fit };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Shape;
