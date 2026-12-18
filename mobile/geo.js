// Portrait device axes: right, up, toward user. World axes: east, north, up.
export function rotation({ alpha: a, beta: b, gamma: g }) {
  const c = Math.cos,
    s = Math.sin;
  return [
    c(a) * c(g) - s(a) * s(b) * s(g),
    -s(a) * c(b),
    c(a) * s(g) + s(a) * s(b) * c(g),
    s(a) * c(g) + c(a) * s(b) * s(g),
    c(a) * c(b),
    s(a) * s(g) - c(a) * s(b) * c(g),
    -c(b) * s(g),
    s(b),
    c(b) * c(g),
  ];
}
export function project(me, p, m, w, h, fov = 65) {
  if (!me || !m || !w || !h) return null;
  const east =
    (((p.lon - me.lon + 540) % 360) - 180) *
    111195 *
    Math.cos((me.lat * Math.PI) / 180);
  const north = (p.lat - me.lat) * 111195;
  const reliable = [me, p].every(
    (x) =>
      x.alt != null && x.vertical != null && x.vertical >= 0 && x.vertical <= 3,
  );
  const up = 1 + (reliable ? p.alt - me.alt : 0);
  const dot = (i) => east * m[i] + north * m[i + 3] + up * m[i + 6];
  const depth = -dot(2);
  if (depth < 0.15) return null;
  const focal = h / (2 * Math.tan((fov * Math.PI) / 360));
  const x = w / 2 + (focal * dot(0)) / depth,
    y = h / 2 - (focal * dot(1)) / depth;
  return x >= 0 && x <= w && y >= 0 && y <= h ? { x, y, reliable } : null;
}
