const express = require("express"),
  { rateLimit } = require("express-rate-limit"),
  { z } = require("zod");
const crypto = require("node:crypto"),
  fs = require("node:fs");
const derive = require("node:util").promisify(crypto.scrypt);
const random = () => crypto.randomBytes(24).toString("hex");
const digest = (s) => crypto.createHash("sha256").update(s).digest("hex");
const point = {
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
};
const str = (n) => z.string().trim().min(1).max(n);
const id = z.number().int().positive().max(2147483647);
const account = z.object({
  email: str(200).email().toLowerCase(),
  password: z.string().min(8).max(128),
});
const post = z.object({
  ...point,
  kind: z.enum(["Jasa", "Butuh", "Produk", "Tujuan"]),
  title: str(60),
  category: str(40).toLowerCase(),
  detail: str(500),
  price: str(50),
});
const visible =
  "p.expires>now() AND NOT EXISTS(SELECT 1 FROM blocks WHERE (a=$1 AND b=p.owner) OR (b=$1 AND a=p.owner))";
const fields =
  "p.id,p.owner,u.name,p.kind,p.category,p.title,p.detail,p.price,p.expires";
const join = "FROM posts p JOIN accounts u ON u.id=p.owner";
async function build(db) {
  await db.execSchema();
  const q = async (sql, ...args) => (await db.query(sql, args)).rows;
  const app = express();
  app.disable("x-powered-by");
  if (process.env.ONE_PROXY === "1") app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Access-Control-Allow-Origin": "https://app.nojobless.invalid",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });
  app.use(
    express.json({ limit: "12kb" }),
    rateLimit({ windowMs: 60000, limit: 180 }),
  );
  app.get("/", (req, res) => res.sendFile(__dirname + "/public/index.html"));
  app.get("/health", async (req, res) =>
    res.json((await q("select true as ok"))[0]),
  );
  app.post(
    ["/register", "/login"],
    rateLimit({ windowMs: 60000, limit: 15 }),
    async (req, res) => {
      const signup = req.path === "/register";
      if (
        signup &&
        process.env.INVITE_CODE &&
        req.body?.invite !== process.env.INVITE_CODE
      )
        return res
          .status(403)
          .json({ error: "Kode undangan tidak sesuai. Hubungi pengelola." });
      const { name, email, password } = (
        signup ? account.extend({ name: str(45) }) : account
      ).parse(req.body);
      let [user] = await q("select * from accounts where email=$1", email);
      const salt = signup || !user ? random() : user.hash.split(".")[0];
      const key = await derive(password, salt, 64);
      if (signup) {
        [user] = await q(
          "insert into accounts(name,email,hash) values($1,$2,$3) returning id,name",
          name,
          email,
          salt + "." + key.toString("hex"),
        );
      } else if (
        !user ||
        !crypto.timingSafeEqual(
          key,
          Buffer.from(user.hash.split(".")[1], "hex"),
        )
      )
        return res.status(401).json({ error: "Email atau kata sandi salah." });
      const token = random();
      await q(
        "insert into sessions(token,uid) values($1,$2)",
        digest(token),
        user.id,
      );
      res.json({ token, id: user.id, name: user.name });
    },
  );
  app.use(async (req, res, next) => {
    req.key = digest((req.get("authorization") || "").replace(/^Bearer /, ""));
    const [s] = await q(
      "select uid from sessions where token=$1 and expires>now()",
      req.key,
    );
    if (!s) return res.status(401).json({ error: "Silakan masuk kembali." });
    req.uid = s.uid;
    next();
  });
  const route = (path, fn) =>
    app.post("/" + path, async (req, res) =>
      res.json(await fn(req.uid, req.body, req.key)),
    );
  route("logout", (uid, b, k) =>
    q(
      "with gone as (delete from presence where uid=$2) delete from sessions where token=$1",
      k,
      uid,
    ),
  );
  route("publish", async (uid, b) => {
    const p = post.parse(b);
    return (
      await q(
        "insert into posts(owner,kind,title,category,detail,price,lat,lon) values($1,$2,$3,$4,$5,$6,$7,$8) returning id",
        uid,
        p.kind,
        p.title,
        p.category,
        p.detail,
        p.price,
        p.lat,
        p.lon,
      )
    )[0];
  });
  route("remove", (uid, b) =>
    q("delete from posts where owner=$1 and id=$2", uid, id.parse(b.id)),
  );
  const fix = z.object({
    ...point,
    alt: z.number().min(-1000).max(15000).nullable(),
    accuracy: z.number().nonnegative().max(100000),
    vertical: z.number().nonnegative().nullable(),
  });
  route("stop", (uid) => q("delete from presence where uid=$1", uid));
  route("live", async (uid, b) => {
    const p = fix.parse(b.pos);
    if (p.accuracy > 35)
      return { error: "Ketelitian GPS perlu 35 m atau lebih baik." };
    const viewer = b.viewer == null ? null : id.parse(b.viewer);
    if (
      viewer &&
      !(
        await q(
          "select 1 from messages where (sender=$1 and recipient=$2) or (sender=$2 and recipient=$1) limit 1",
          uid,
          viewer,
        )
      ).length
    )
      return { error: "Penerima belum terhubung melalui chat." };
    const row = await q(
      `insert into presence(uid,post,lat,lon,alt,accuracy,vertical,viewer)
   select $1,id,$3,$4,$5,$6,$7,$8 from posts where owner=$1 and id=$2 and expires>now()
   on conflict(uid) do update set post=excluded.post,lat=excluded.lat,lon=excluded.lon,alt=excluded.alt,
   accuracy=excluded.accuracy,vertical=excluded.vertical,viewer=excluded.viewer,updated=now() returning post`,
      uid,
      id.parse(b.id),
      p.lat,
      p.lon,
      p.alt,
      p.accuracy,
      p.vertical,
      viewer,
    );
    return row.length ? { ok: true } : { error: "Publikasi sudah berakhir." };
  });
  route("radar", async (uid, b) => {
    const p = fix.parse(b.pos);
    if (p.accuracy > 35) return [];
    return q(
      `select ${fields},(select g.title from posts g where g.owner=p.owner and g.kind='Tujuan' and g.expires>now() order by g.id desc limit 1) as goal,
   l.lat,l.lon,l.alt,l.accuracy,l.vertical,l.updated,
   meters(l.lat,l.lon,$2,$3) as distance ${join} join presence l on l.post=p.id and l.uid=p.owner
   where ${visible} and (l.viewer is null or l.viewer=$1) and l.uid<>$1 and l.updated>now()-interval '15 seconds'
   and meters(l.lat,l.lon,$2,$3)<=100 order by distance limit 40`,
      uid,
      p.lat,
      p.lon,
    );
  });
  route("feed", async (uid, b) => {
    const pos = z.object(point).nullable().parse(b.pos);
    const posts = await q(
      `select ${fields},round(lat*1000)/1000 as lat,round(lon*1000)/1000 as lon,
  ceil(meters(lat,lon,$2,$3)/100)*100 as distance,
  (kind='Butuh' and owner<>$1 and exists(select 1 from posts s where s.owner=$1 and s.kind='Jasa' and s.expires>now() and s.category=p.category and meters(s.lat,s.lon,p.lat,p.lon)<=1000)) as matched
  ${join} where ${visible} and (owner=$1 or ($2::float8 is not null and meters(lat,lon,$2,$3)<=1000)) order by p.id desc limit 300`,
      uid,
      pos?.lat ?? null,
      pos?.lon ?? null,
    );
    const chats = await q(
      `select distinct on(u.id) u.id as owner,u.name,m.body,m.id,m.sender,m.sent from messages m join accounts u on u.id=case when sender=$1 then recipient else sender end where $1 in(sender,recipient) and not exists(select 1 from blocks where (a=$1 and b=u.id) or (b=$1 and a=u.id)) order by u.id,m.id desc`,
      uid,
    );
    return { posts, chats: chats.sort((a, b) => b.id - a.id) };
  });
  route("block", (uid, b) =>
    q(
      "insert into blocks values($1,$2) on conflict do nothing",
      uid,
      id.parse(b.owner),
    ),
  );
  route("chat", async (uid, b) => {
    const peer = id.parse(b.owner);
    if (
      uid === peer ||
      (
        await q(
          "select 1 from blocks where (a=$1 and b=$2) or (a=$2 and b=$1)",
          uid,
          peer,
        )
      ).length
    )
      return { error: "Percakapan tidak tersedia." };
    const filter =
      "(sender=$1 and recipient=$2) or (sender=$2 and recipient=$1)";
    if (b.body !== undefined) {
      const body = str(1000).parse(b.body);
      const [ok] = await q(
        "select 1 from posts where owner=$2 and id=$3 and expires>now() union all select 1 from messages where " +
          filter +
          " limit 1",
        uid,
        peer,
        b.post ? id.parse(b.post) : null,
      );
      if (!ok) return { error: "Publikasi sudah berakhir." };
      await q(
        "insert into messages(sender,recipient,body) values($1,$2,$3)",
        uid,
        peer,
        body,
      );
    }
    return q(
      "select * from (select * from messages where " +
        filter +
        " order by id desc limit 100) t order by id",
      uid,
      peer,
    );
  });
  app.use((e, req, res, next) => {
    const conflict = e.code === "23505",
      bad = e instanceof z.ZodError || e.status === 400;
    if (!bad && !conflict) console.error(e.code || e.name);
    res.status(conflict ? 409 : bad ? 400 : 500).json({
      error: conflict
        ? "Email telah terdaftar."
        : bad
          ? "Periksa isian, email dan panjang kata sandi (minimal 8 karakter)."
          : "Permintaan gagal.",
    });
  });
  return app;
}
async function create(memory = false) {
  const schema = fs.readFileSync(__dirname + "/schema.sql", "utf8");
  const db = memory
    ? new (require("@electric-sql/pglite").PGlite)()
    : new (require("pg").Pool)({ connectionString: process.env.DATABASE_URL });
  db.execSchema = () => (memory ? db.exec(schema) : db.query(schema));
  return { app: await build(db), db };
}
module.exports = create;
if (require.main === module) {
  if (typeof process.loadEnvFile === "function" && fs.existsSync(__dirname + "/.env")) {
    process.loadEnvFile(__dirname + "/.env");
  }
  const useMemory = process.env.USE_MEMORY_DB === "1";
  create(useMemory).then(({ app, db }) => {
    const clean = async () => {
      try {
        await db.query("delete from messages where sent<now()-interval '90 days'");
        await db.query("delete from presence where updated<now()-interval '15 seconds'");
        await db.query("delete from sessions where expires<now()");
        await db.query("delete from posts where expires<now()");
      } catch (e) {
        console.error(e.code || e.message);
      }
    };
    clean();
    setInterval(clean, 60000).unref();
    app.listen(
      Number(process.env.PORT || 3000),
      process.env.BIND || "127.0.0.1",
      () => console.log("Nojobless", process.env.PORT || 3000),
    );
  });
}
