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
  const c = await reg("Sari");
  assert.ok((await call(a, "live", { id, pos, viewer: b.id })).ok);
  assert.equal((await radar()).length, 1);
  assert.equal((await call(c, "radar", { pos })).length, 0);
  assert.ok((await call(c, "live", { id, pos })).error);
  assert.ok(
    (await call(a, "live", { id, pos: { ...pos, accuracy: 45 } })).error,
  );
  await db.query("update presence set updated=now()-interval '16 seconds'");
  assert.equal((await radar()).length, 0);
  await call(a, "live", { id, pos });
  await call(a, "block", { owner: b.id });
  assert.ok((await call(b, "chat", { owner: a.id, body: "tes" })).error);
  assert.equal((await feed()).posts.length, 1);
  assert.equal((await radar()).length, 0);
  await call(a, "logout");
  assert.ok((await feed()).error);
});

test("Pendaftaran terbatas dan antarmuka web",async(t)=>{
 const {app,db}=await require("./index")(true);
 const srv=app.listen(0);
 process.env.INVITE_CODE="kode-tes";
 t.after(async()=>{delete process.env.INVITE_CODE;srv.close();await db.close()});
 const url="http://localhost:"+srv.address().port;
 const html=await (await fetch(url)).text();
 assert.ok(html.includes("Nojobless")&&!html.includes("Alya Pratiwi")&&!html.includes("Demo lokal"));
 const register=invite=>fetch(url+"/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"pengujian@example.org",name:"Pengujian",password:"testtest123",invite})});
 assert.equal((await register("")).status,403);
 assert.equal((await register("kode-tes")).status,200);
});

test("Tujuan tampil sebagai label pada radar AR",async(t)=>{
 const {app,db}=await require("./index")(true);
 const srv=app.listen(0);
 t.after(async()=>{srv.close();await db.close()});
 const call=async(user,path,b={})=>(await fetch("http://localhost:"+srv.address().port+"/"+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+user?.token},body:JSON.stringify(b)})).json();
 const reg=name=>call(null,"register",{name,email:name+"@example.org",password:"contoh123"});
 const a=await reg("Dara"),b=await reg("Ardi");
 const pos={lat:-6.56,lon:106.8,alt:200,vertical:4,accuracy:5};
 const base={...pos,category:"Tukang kebun",detail:"-",price:"-"};
 const goal=await call(a,"publish",{...base,kind:"Tujuan",title:"Menuju kampus UIKA",category:"Tujuan"});
 assert.ok(goal.id,"publikasi Tujuan diterima");
 const jasa=await call(a,"publish",{...base,kind:"Jasa",title:"Tukang kebun",detail:"Potong rumput",price:"Nego"});
 assert.ok((await call(a,"live",{id:jasa.id,pos})).ok);
 const radar=await call(b,"radar",{pos});
 assert.equal(radar.length,1);
 assert.equal(radar[0].kind,"Jasa");
 assert.equal(radar[0].goal,"Menuju kampus UIKA");
 await call(a,"remove",{id:goal.id});
 assert.equal((await call(b,"radar",{pos}))[0].goal,null);
});
