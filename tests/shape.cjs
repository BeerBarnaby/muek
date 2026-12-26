const Shape = require("../packages/handwriting-engine/shape.cjs");
const data = [
  [
    [
      [303, 300],
      [305, 245],
      [328, 231],
      [298, 225],
      [321, 196],
      [379, 190],
      [407, 212],
      [408, 300],
    ],
  ],
  [
    [
      [311, 301],
      [310, 253],
      [336, 235],
      [302, 225],
      [333, 210],
      [385, 203],
      [400, 221],
      [392, 299],
    ],
  ],
  [
    [
      [300, 297],
      [296, 239],
      [310, 231],
      [287, 212],
      [329, 183],
      [374, 185],
      [416, 202],
      [424, 301],
    ],
  ],
];
const assert = require("node:assert/strict");
assert(!Shape.fit(data.slice(1)));
assert(!Shape.fit([data[0], data[0], data[0]]));
assert(!Shape.fit([data[0], data[1], data[2].concat(data[0])]));
let m = Shape.fit(data),
  seen = new Set();
assert.equal(m.rank, 2);
for (let i = 0; i < 1000; i++) {
  let p = m.generate(0, () => Math.random() - 0.5);
  assert(p.flat(2).every(Number.isFinite));
  seen.add(JSON.stringify(p));
}
assert.equal(seen.size, 1000);
console.log("passed", m.rank, seen.size);
