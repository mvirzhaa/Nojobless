if (process.env.TEST_DATABASE_URL)
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const test = require("node:test"),
  assert = require("node:assert/strict");
test("Nojobless • dua akun dan lokasi", async (t) => {
  const { app, db } = await require("./index")(!process.env.TEST_DATABASE_URL);
  const s = app.listen(0);
  t.after(async () => {
    s.close();
    await (db.close ? db.close() : db.end());
  });
  const call = async (user, path, b = {}) => {
    const r = await fetch("http://localhost:" + s.address().port + "/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + user?.token,
      },
      body: JSON.stringify(b),
    });
    return r.json();
  };
  const reg = (name) =>
    call(null, "register", {
      name,
      email: name + "@example.org",
      password: "contoh123",
    });
  const a = await reg("Dara"),
    b = await reg("Ardi");
  const pos = { lat: -6.56, lon: 106.8, alt: 200, vertical: 4, accuracy: 5 };
  const item = {
    ...pos,
    title: "Tukang kebun",
    category: "Tukang Kebun",
    detail: "Potong rumput",
    price: "Nego",
    kind: "Jasa",
  };
  const { id } = await call(a, "publish", item);
  await call(b, "publish", { ...item, kind: "Butuh", lat: pos.lat + 0.0089 });
  await call(b, "publish", { ...item, kind: "Butuh", lat: pos.lat + 0.0091 });
  await call(b, "publish", { ...item, kind: "Produk", lat: pos.lat + 0.0004 });
  const feed = () => call(a, "feed", { pos });
  const data = await feed();
  assert.equal(data.posts.length, 3);
  assert.equal(data.posts.filter((x) => x.matched).length, 1);
  const radar = () => call(b, "radar", { pos });
  assert.equal((await radar()).length, 0);
  assert.ok((await call(a, "live", { id, pos })).ok);
  assert.equal((await radar())[0].name, "Dara");
  assert.equal(
    (await call(b, "radar", { pos: { ...pos, lat: pos.lat + 0.001 } })).length,
    0,
  );
  await call(a, "stop");
  assert.equal((await radar()).length, 0);
  await call(b, "remove", { id });
  assert.equal((await feed()).posts.length, 3);
  await call(b, "chat", { owner: a.id, post: id, body: "Halo" });
  assert.equal((await feed()).chats[0].body, "Halo");
  assert.equal((await call(a, "chat", { owner: b.id, body: "Hai" })).length, 2);
  await call(a, "block", { owner: b.id });
  assert.ok((await call(b, "chat", { owner: a.id, body: "tes" })).error);
  assert.equal((await feed()).posts.length, 1);
  await call(a, "logout");
  assert.ok((await feed()).error);
});
