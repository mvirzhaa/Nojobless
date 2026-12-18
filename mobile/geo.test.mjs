import { rotation, project } from "./geo.js";
import assert from "node:assert/strict";
const me = { lat: 0, lon: 0, alt: 10, vertical: 1 },
  target = { ...me, lat: 10 / 111195 };
const look = (alpha) => rotation({ alpha, beta: Math.PI / 2, gamma: 0 });
const test = (p, a = 0) => project(me, p, look(a), 400, 800, 90);
assert.ok(Math.abs(test(target).y - 360) < 0.001);
assert.ok(Math.abs(test({ ...target, alt: 11 }).y - 320) < 0.001);
assert.ok(
  Math.abs(test({ ...target, alt: 100, vertical: 10 }).y - 360) < 0.001,
);
assert.equal(test(target, Math.PI), null);
assert.ok(
  Math.abs(test({ ...me, lon: target.lat }, -Math.PI / 2).x - 200) < 0.001,
);
console.log("Proyeksi utara, timur, belakang, tinggi dan fallback OK");
