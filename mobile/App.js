import React, { useState as state, useEffect as effect, useRef } from "react";
import {
  View as V,
  Text,
  Pressable as P,
  ScrollView as Scroll,
  TextInput as Input,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { gps, Camera, Icon, MapPanel, save, restore } from "./device";
import { project } from "./geo";
import { API_URL } from "./config";
// Berbagi lokasi di latar belakang hanya tersedia pada APK Android (layanan native).
const nativeShare = () =>
  Platform.OS === "web" && !!globalThis.NativeNJ?.startShare;

const ink = "#122f31",
  teal = "#007864",
  mint = "#d7f7e9",
  pale = "#f5f8f6",
  muted = "#5c7272",
  white = "#fff",
  orange = "#bf4c18";
const types = {
  Jasa: [teal, "briefcase", mint],
  Butuh: [orange, "search", "#ffeadb"],
  Produk: ["#6754be", "shopping-bag", "#eeeaff"],
  Tujuan: ["#0b6fa4", "flag", "#dff0fb"],
};
const head = (p) =>
  p.kind === "Tujuan"
    ? "Tujuan"
    : (p.kind === "Butuh" ? "Dicari" : p.kind) + " · " + p.category;
const cats = [
  "Fotografer",
  "Tukang kebun",
  "Desain grafis",
  "Katering",
  "Servis AC",
  "Guru privat",
  "Lainnya",
];

const row = { flexDirection: "row", alignItems: "center", gap: 10 },
  fill = { flex: 1 },
  pad = { padding: 18, gap: 14 },
  box = { backgroundColor: white, borderRadius: 20, padding: 16, gap: 10 },
  absolute = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 };
function T({ children, s = 14, c = ink, b = false, style, lines }) {
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontSize: s,
          color: c,
          fontWeight: b ? "700" : "400",
          lineHeight: Math.round(s * 1.35),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
const I = (name, color = ink, size = 21) => (
  <Icon name={name} color={color} size={size} />
);
function Btn({ label, icon, go, light = false, style, color = teal }) {
  return (
    <P
      onPress={go}
      style={({ pressed }) => [
        row,
        {
          borderRadius: 15,
          minHeight: 46,
          paddingHorizontal: 15,
          justifyContent: "center",
          backgroundColor: light ? white : color,
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      {icon && I(icon, light ? color : white, 18)}
      {label && (
        <T b c={light ? color : white}>
          {label}
        </T>
      )}
    </P>
  );
}
function Field({ v, set, h, ...rest }) {
  return (
    <Input
      placeholder={h}
      value={v}
      onChangeText={set}
      placeholderTextColor={muted}
      style={{
        padding: 14,
        fontSize: 15,
        borderWidth: 1,
        borderColor: "#dce6e2",
        borderRadius: 14,
        backgroundColor: white,
        color: ink,
        minHeight: 48,
      }}
      {...rest}
    />
  );
}
function Chips({ list, value, change }) {
  return (
    <V style={{ flexDirection: "row", gap: 7, flexWrap: "wrap" }}>
      {list.map((k) => (
        <P
          key={k}
          onPress={() => change(k)}
          style={[
            row,
            {
              gap: 5,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 22,
              backgroundColor: value === k ? ink : white,
            },
          ]}
        >
          {types[k] && I(types[k][1], value === k ? white : types[k][0], 14)}
          <T s={13} b c={value === k ? white : ink}>
            {k}
          </T>
        </P>
      ))}
    </V>
  );
}
function Card({ p, go }) {
  const [c, i, bg] = types[p.kind];
  return (
    <P onPress={go} style={[box, row, { padding: 14, gap: 13 }]}>
      <V style={{ backgroundColor: bg, padding: 13, borderRadius: 16 }}>
        {I(p.icon || i, c, 23)}
      </V>
      <V style={[fill, { gap: 3 }]}>
        <T s={12} c={c} b>
          {head(p)}
        </T>
        <T b s={16} lines={2}>
          {p.title}
        </T>
        <T s={12} c={muted}>
          {p.name}
          {p.distance != null ? "  •  ±" + Math.round(p.distance) + " m" : ""}
        </T>
        {p.price !== "-" && (
          <T s={13} b>
            {p.price}
          </T>
        )}
      </V>
      {I("chevron-right", muted, 17)}
    </P>
  );
}

const blank = {
  custom: "",
  kind: "Jasa",
  category: "Fotografer",
  detail: "",
  price: "",
  title: "",
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: pale }}>
        <StatusBar barStyle="dark-content" backgroundColor={pale} />
        <Main />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function Main() {
  const [user, U] = state(null),
    [screen, S] = state("Sekitar"),
    [posts, F] = state([]),
    [chats, C] = state([]),
    [pos, G] = state(null),
    [live, L] = state(null),
    [active, A] = state(true);
  const [filter, H] = state("Semua"),
    [query, Q] = state(""),
    [item, D] = state(null),
    [peer, B] = state(null),
    [messages, M] = state([]),
    [draft, W] = state(""),
    [form, J] = state(blank),
    [err, E] = state(""),
    [busy, K] = state(false);
  const [invite, code] = state(""),
    [recipient, choose] = state(null),
    [name, N] = state(""),
    [email, Y] = state(""),
    [pw, Z] = state(""),
    [newUser, signup] = state(true),
    [people, targets] = state([]),
    [confirm, X] = state(""),
    [history, hist] = state([]);
  const me = user?.id,
    my = posts.filter((p) => p.owner === me),
    goals = my.filter((p) => p.kind === "Tujuan"),
    others = my.filter((p) => p.kind !== "Tujuan"),
    fixTime = useRef(0),
    scroll = useRef(),
    session = useRef(user);
  const matches = posts.filter((p) => p.owner !== me && p.matched);
  const items = posts
    .filter(
      (p) =>
        p.owner !== me &&
        (filter === "Semua" || filter === p.kind) &&
        [p.title, p.detail, p.name, p.category]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .map((p) => ({ ...p, color: types[p.kind][0] }))
    .sort((a, b) => a.distance - b.distance);
  function go(s) {
    X("");
    E("");
    hist((h) =>
      ["Sekitar", "Pesan", "Profil", "Pasang", "Pindai"].includes(s)
        ? []
        : [...h, screen],
    );
    S(s);
  }
  function back() {
    X("");
    E("");
    S(history.at(-1) || "Sekitar");
    hist((h) => h.slice(0, -1));
  }
  effect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen === "Sekitar" || !user) return false;
      back();
      return true;
    });
    return () => sub.remove();
  });
  effect(() => {
    if (Platform.OS !== "web") return;
    window.njPause = () => {
      if (!nativeShare()) L(null);
      A(false);
    };
    window.njResume = () => {
      A(true);
      if (live && nativeShare() && !globalThis.NativeNJ.shareInfo()) L(null);
    };
    window.shareEnded = (why) => {
      L(null);
      if (why === "expired") E("Publikasi berakhir. Berbagi lokasi dimatikan.");
      else if (why === "session") E("Sesi berakhir. Berbagi lokasi dimatikan.");
      else if (why === "error")
        E("Berbagi lokasi dihentikan karena terjadi kesalahan.");
      else if (why?.startsWith("fail:")) E(why.slice(5));
    };
    window.njBack = () => {
      if (!user) window.NativeNJ?.minimize();
      else if (screen !== "Sekitar") back();
      else window.NativeNJ?.minimize();
    };
  });
  function detail(p) {
    choose(null);
    D(p);
    go("Detail");
  }
  function open(p) {
    B(p);
    M([]);
    W("");
    go("Chat");
  }
  async function api(path, data = {}, who = user) {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 10000);
    try {
      if (!/^https:\/\//i.test(API_URL))
        throw Error("Alamat server belum dikonfigurasi pada aplikasi.");
      const res = await fetch(API_URL + "/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (who?.token || ""),
        },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      if (res.status === 401 && who && session.current === who)
        switchUser(null);
      if (res.status === 429)
        throw Error("Terlalu banyak permintaan. Tunggu sebentar.");
      const r = await res.json();
      if (r.error || !res.ok) throw Error(r.error || "Gagal terhubung.");
      return r;
    } catch (e) {
      if (
        e.name === "AbortError" ||
        e instanceof TypeError ||
        e instanceof SyntaxError
      )
        throw Error(
          "Tidak dapat menghubungi Nojobless. Periksa koneksi internet Anda.",
        );
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  async function run(fn) {
    if (busy) return;
    K(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message || "Koneksi gagal");
    } finally {
      K(false);
    }
  }
  function switchUser(u) {
    choose(null);
    session.current = u;
    U(u);
    L(null);
    G(null);
    fixTime.current = 0;
    F([]);
    C([]);
    J(blank);
    Q("");
    H("Semua");
    Z("");
    M([]);
    D(null);
    B(null);
    W("");
    targets([]);
    go("Sekitar");
    save(u).catch(() => E("Sesi hanya tersimpan selama aplikasi terbuka."));
  }
  effect(() => {
    restore()
      .then((u) => {
        if (u && u.server === API_URL && session.current === null)
          switchUser(u);
      })
      .catch(() => {});
    const visible = () => {
      A(!document.hidden);
      if (document.hidden && !nativeShare()) L(null);
    };
    if (Platform.OS === "web")
      document.addEventListener("visibilitychange", visible);
    const sub = AppState.addEventListener("change", (v) => {
      A(v === "active");
      if (v !== "active" && !nativeShare()) L(null);
    });
    return () => {
      sub.remove();
      if (Platform.OS === "web")
        document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  effect(() => {
    if (!user || !active) return;
    let dead = false,
      stop;
    gps(
      (p) => {
        if (!dead) {
          G(p);
          fixTime.current = Date.now();
          E((m) => (m && m.startsWith("Belum ada sinyal") ? "" : m));
        }
      },
      (m) => !dead && E(typeof m === "string" && m ? m : "Aktifkan lokasi dan izin GPS."),
    )
      .then((s) => (dead ? s() : (stop = s)))
      .catch((e) => !dead && E(e.message));
    return () => {
      dead = true;
      stop?.();
    };
  }, [user, active]);
  effect(() => {
    if (!user) return;
    const t = setInterval(() => {
      if (Date.now() - fixTime.current > 20000) {
        G(null);
        targets([]);
      }
    }, 3000);
    return () => clearInterval(t);
  }, [user]);
  const current = useRef();
  current.current = pos;
  const fresh = () =>
    Date.now() - fixTime.current < 20000 ? current.current : null;
  async function feed() {
    const data = await api("feed", { pos: fresh() });
    if (session.current === user) {
      F(data.posts);
      C(data.chats);
    }
  }
  effect(() => {
    if (!user || !active) return;
    let dead = false,
      timer;
    async function poll() {
      try {
        if (screen === "Chat") {
          const r = await api("chat", { owner: peer.owner });
          if (!dead)
            M((old) => ((old.at(-1)?.id || 0) > (r.at(-1)?.id || 0) ? old : r));
        } else if (screen === "Pindai") {
          const p = fresh();
          const r = p ? await api("radar", { pos: p }) : [];
          if (!dead) targets(fresh() ? r : []);
        } else await feed();
      } catch (e) {
        if (!dead) {
          E(e.message);
          targets([]);
        }
      }
      if (!dead)
        timer = setTimeout(
          poll,
          screen === "Chat" ? 3000 : screen === "Pindai" ? 2300 : 9000,
        );
    }
    poll();
    return () => {
      dead = true;
      clearTimeout(timer);
      if (screen === "Pindai") targets([]);
    };
  }, [user, active, screen, !!pos]);
  effect(() => {
    if (!live) return;
    if (nativeShare()) {
      // Layanan Android mengirim posisi di latar belakang sampai dimatikan.
      globalThis.NativeNJ.startShare(
        API_URL,
        user.token,
        live.id,
        live.viewer || 0,
        user.id,
        live.name || "",
      );
      return () => globalThis.NativeNJ.stopShare();
    }
    let dead = false,
      timer;
    async function send() {
      try {
        const p = fresh();
        if (!p) throw Error("GPS tidak mutakhir. Berbagi dihentikan.");
        await api("live", { pos: p, id: live.id, viewer: live.viewer });
        if (!dead) timer = setTimeout(send, 4000);
      } catch (e) {
        if (!dead) {
          L(null);
          E(e.message);
        }
      }
    }
    send();
    return () => {
      dead = true;
      clearTimeout(timer);
      api("stop").catch(() => {});
    };
  }, [live, user]);
  effect(() => {
    // Pulihkan status berbagi jika layanan latar belakang masih berjalan
    // setelah aplikasi dibuka kembali.
    if (!user || live || !nativeShare()) return;
    let info = null;
    try {
      info = JSON.parse(globalThis.NativeNJ.shareInfo() || "null");
    } catch {}
    if (!info) return;
    if (info.uid === user.id)
      L({ id: info.id, viewer: info.viewer || null, name: info.name || undefined });
    else globalThis.NativeNJ.stopShare();
  }, [user]);
  const error = err && (
    <P
      onPress={() => E("")}
      style={{ padding: 12, backgroundColor: "#fff0e7" }}
    >
      <T c={orange}>{err} ×</T>
    </P>
  );
  if (!user)
    return (
      <Scroll
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[pad, { paddingTop: 50 }]}
      >
        <T s={34} b c={teal}>
          Nojobless
        </T>
        <T s={22} b>
          {newUser ? "Buat akun" : "Masuk ke akun"}
        </T>
        <T c={muted}>
          Lokasi digunakan untuk mencari publikasi terdekat saat aplikasi
          terbuka. Anda mengatur siapa yang dapat melihat posisi langsung.
        </T>
        {newUser && <Field h="Nama tampilan" v={name} set={N} />}
        <Field
          h="Email"
          v={email}
          set={Y}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Field
          h="Kata sandi minimal 8 karakter"
          v={pw}
          set={Z}
          secureTextEntry
        />
        {newUser && (
          <Field
            h="Kode undangan (jika diwajibkan)"
            v={invite}
            set={code}
            autoCapitalize="none"
          />
        )}
        {error}
        <Btn
          label={busy ? "Menghubungkan…" : newUser ? "Daftar" : "Masuk"}
          go={() =>
            run(async () => {
              const u = await api(newUser ? "register" : "login", {
                name,
                email,
                password: pw,
                invite,
              });
              code("");
              switchUser({ ...u, server: API_URL });
            })
          }
        />
        <Btn
          light
          label={newUser ? "Sudah punya akun? Masuk" : "Daftar akun baru"}
          go={() => signup(!newUser)}
        />
      </Scroll>
    );
  const home = screen === "Sekitar",
    map = screen === "Peta",
    chat = screen === "Chat",
    scan = screen === "Pindai";
  const cards = (arr) =>
    arr.length ? (
      arr.map((x) => <Card key={x.id} p={x} go={() => detail(x)} />)
    ) : (
      <T c={muted}>
        Belum ada hasil. Coba kategori lain atau pasang publikasi Anda.
      </T>
    );
  const mapBox = (
    <V
      style={{
        height: map ? 440 : 211,
        borderRadius: 22,
        overflow: "hidden",
        backgroundColor: mint,
      }}
    >
      {pos ? (
        <MapPanel pos={pos} items={items} select={detail} />
      ) : (
        <T style={{ padding: 18 }}>Menunggu lokasi GPS…</T>
      )}
      <V
        style={{
          position: "absolute",
          bottom: 12,
          left: 12,
          backgroundColor: white,
          padding: 8,
          borderRadius: 14,
        }}
      >
        <T s={11} b>
          Area perkiraan · 1 km
        </T>
      </V>
      {!map && (
        <Btn
          style={{
            position: "absolute",
            right: 10,
            top: 10,
            minHeight: 37,
            paddingHorizontal: 10,
          }}
          icon="maximize-2"
          light
          go={() => go("Peta")}
        />
      )}
    </V>
  );
  const top = (
    <V style={[row, { paddingHorizontal: 18, paddingVertical: 12 }]}>
      {home ? (
        <>
          <V
            style={[
              row,
              {
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: teal,
                justifyContent: "center",
              },
            ]}
          >
            {I("navigation", white)}
          </V>
          <V style={fill}>
            <T b s={22} style={{ letterSpacing: -0.9 }}>
              Nojobless
            </T>
            <T s={12} c={muted}>
              {pos
                ? "Sekitar saya · GPS ±" + Math.round(pos.accuracy) + " m"
                : "Mencari lokasi…"}
            </T>
          </V>
          <Btn
            light
            icon="bell"
            label={matches.length ? String(matches.length) : ""}
            go={() => go("Peluang")}
          />
        </>
      ) : (
        <>
          <P onPress={back} style={{ padding: 6 }}>
            {I("arrow-left")}
          </P>
          <T b s={20} style={fill}>
            {chat ? peer.name : screen}
          </T>
        </>
      )}
    </V>
  );
  const nav = (
    <V
      style={[
        row,
        {
          backgroundColor: white,
          paddingVertical: 9,
          gap: 0,
          borderTopWidth: 1,
          borderColor: "#e2ece7",
        },
      ]}
    >
      {["Sekitar", "Pindai", "Pasang", "Pesan", "Profil"].map((k, i) => (
        <P
          key={k}
          onPress={() => go(k)}
          style={{ flex: 1, alignItems: "center", gap: 4 }}
        >
          <V
            style={
              i === 2
                ? {
                    padding: 9,
                    borderRadius: 16,
                    backgroundColor: teal,
                    marginTop: -10,
                  }
                : null
            }
          >
            {I(
              ["map", "maximize", "plus", "message-circle", "user"][i],
              i === 2 ? white : screen === k ? teal : muted,
              22,
            )}
          </V>
          <T s={11} c={screen === k ? teal : muted} b>
            {k}
          </T>
        </P>
      ))}
    </V>
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={fill}
    >
      {top}
      {error}
      {live && (
        <P
          onPress={() => L(null)}
          style={{ backgroundColor: mint, padding: 10 }}
        >
          <T c={teal} b s={13}>
            AR aktif · {live.name || "Semua dalam 100 m"} · Ketuk untuk mematikan
          </T>
        </P>
      )}
      {scan ? (
        <Radar {...{ pos, people, detail, active }} />
      ) : chat ? (
        <>
          <Scroll
            ref={scroll}
            contentContainerStyle={pad}
            onContentSizeChange={() => scroll.current?.scrollToEnd()}
          >
            <T c={muted}>
              Pastikan nama penerima benar. Hindari berbagi PIN atau kode OTP.
            </T>
            {messages.map((m) => (
              <V
                key={m.id}
                style={[
                  box,
                  {
                    alignSelf: m.sender === me ? "flex-end" : "flex-start",
                    backgroundColor: m.sender === me ? mint : white,
                    maxWidth: "87%",
                  },
                ]}
              >
                <T>{m.body}</T>
                <T s={10} c={muted}>
                  {new Date(m.sent).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </T>
              </V>
            ))}
          </Scroll>
          <V style={[row, { padding: 10 }]}>
            <V style={fill}>
              <Field h="Tulis pesan…" set={W} v={draft} maxLength={1000} />
            </V>
            <Btn
              icon="send"
              go={() =>
                run(async () => {
                  if (!draft.trim()) return;

                  M(
                    await api("chat", {
                      owner: peer.owner,
                      post: peer.kind ? peer.id : null,
                      body: draft,
                    }),
                  );
                  W("");
                })
              }
            />
          </V>
        </>
      ) : (
        <Scroll
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[pad, { paddingTop: 6 }]}
        >
          {(home || map) && (
            <>
              <V
                style={[
                  row,
                  {
                    backgroundColor: white,
                    borderRadius: 16,
                    paddingHorizontal: 15,
                    minHeight: 49,
                  },
                ]}
              >
                {I("search", muted, 19)}
                <Input
                  style={{
                    flex: 1,
                    fontSize: 15,
                    color: ink,
                    paddingVertical: 12,
                  }}
                  placeholder="Cari keahlian, pekerjaan, produk"
                  placeholderTextColor={muted}
                  value={query}
                  onChangeText={Q}
                />
                {!!query && <P onPress={() => Q("")}>{I("x")}</P>}
              </V>
              <Chips
                list={["Semua", ...Object.keys(types)]}
                value={filter}
                change={H}
              />
              {home && matches.length > 0 && (
                <Btn
                  icon="bell"
                  label={matches.length + " kebutuhan cocok dalam 1 km"}
                  go={() => go("Peluang")}
                />
              )}
              {mapBox}
              <V style={row}>
                <T s={20} b style={fill}>
                  Terdekat
                </T>
                <T c={teal} b s={13}>
                  {items.length} hasil
                </T>
              </V>
              {cards(items)}
            </>
          )}
          {screen === "Pasang" && (
            <>
              <T b s={21}>
                Apa yang ingin Anda bagikan?
              </T>
              <Chips
                list={Object.keys(types)}
                value={form.kind}
                change={(kind) => J({ ...form, kind })}
              />
              <T c={muted}>
                {
                  {
                    Jasa: "Tawarkan keahlian Anda.",
                    Butuh: "Cari bantuan dari warga sekitar.",
                    Produk: "Tawarkan produk untuk dijual.",
                    Tujuan:
                      "Tampilkan tujuan Anda pada label AR, misalnya menuju kampus atau mencari relawan.",
                  }[form.kind]
                }
              </T>
              {form.kind !== "Tujuan" && (
                <>
                  <T b>Kategori</T>
                  <Chips
                    list={cats}
                    value={form.category}
                    change={(category) => J({ ...form, category })}
                  />
                  {form.category === "Lainnya" && (
                    <Field
                      v={form.custom}
                      set={(custom) => J({ ...form, custom })}
                      h="Tulis nama kategori yang spesifik"
                      maxLength={40}
                    />
                  )}
                </>
              )}
              {["title", "price", "detail"]
                .filter((k) => form.kind !== "Tujuan" || k !== "price")
                .map((k) => {
                  const i = ["title", "price", "detail"].indexOf(k),
                    goal = form.kind === "Tujuan";
                  return (
                    <Field
                      key={k}
                      v={form[k]}
                      set={(v) => J({ ...form, [k]: v })}
                      maxLength={[60, 50, 500][i]}
                      multiline={i === 2}
                      h={
                        goal
                          ? [
                              "Tujuan Anda, misalnya Menuju kampus UIKA",
                              "",
                              "Keterangan tambahan (boleh dikosongkan)",
                            ][i]
                          : [
                              "Judul publikasi",
                              "Harga atau anggaran, misalnya Nego",
                              "Jelaskan kebutuhan atau penawaran Anda",
                            ][i]
                      }
                    />
                  );
                })}
              <T c={muted}>
                Tampil 24 jam di sekitar titik pemasangan. Server menyimpan
                koordinat GPS dan peta publik membulatkannya. Berbagi lokasi
                langsung untuk AR diaktifkan terpisah.
              </T>
              <Btn
                icon="plus"
                label={busy ? "Menyimpan…" : "Terbitkan di sekitar saya"}
                go={() =>
                  run(async () => {
                    const goal = form.kind === "Tujuan",
                      category = goal
                        ? "Tujuan"
                        : form.category === "Lainnya"
                          ? form.custom.trim()
                          : form.category,
                      price = goal ? "-" : form.price,
                      detail = goal ? form.detail.trim() || "-" : form.detail;
                    if (!category) throw Error("Isi nama kategori.");
                    if (
                      !form.title.trim() ||
                      !detail.trim() ||
                      !price.trim()
                    )
                      throw Error(
                        goal ? "Isi tujuan Anda." : "Lengkapi semua kolom.",
                      );

                    if (!fresh() || fresh().accuracy > 100)
                      throw Error(
                        "Tunggu GPS hingga akurasi lebih baik dari 100 m.",
                      );
                    await api("publish", { ...form, category, price, detail, ...fresh() });
                    await feed();

                    J(blank);
                    go("Profil");
                  })
                }
              />
            </>
          )}
          {screen === "Profil" && (
            <>
              <V style={box}>
                <T s={23} b>
                  {user.name}
                </T>
                {user && (
                  <Btn
                    label="Keluar"
                    icon="log-in"
                    go={() =>
                      run(async () => {
                        try {
                          await api("logout");
                        } finally {
                          switchUser(null);
                        }
                      })
                    }
                  />
                )}
              </V>
              {matches.length > 0 && (
                <Btn
                  icon="bell"
                  label={matches.length + " kebutuhan sesuai jasa Anda"}
                  go={() => go("Peluang")}
                />
              )}
              <T b s={18}>
                Tujuan saya
              </T>
              <T c={muted}>
                Label tujuan tampil pada AR bagi pengguna yang memindai Anda
                dalam 100 m. Berlaku 24 jam.
              </T>
              {goals.length ? (
                cards(goals)
              ) : (
                <T c={muted}>Belum ada tujuan aktif.</T>
              )}
              <Btn
                light
                icon="flag"
                label={goals.length ? "Ganti atau tambah tujuan" : "Atur tujuan"}
                go={() => {
                  J({ ...blank, kind: "Tujuan" });
                  go("Pasang");
                }}
              />
              <T b s={18}>
                Publikasi saya
              </T>
              <T c={muted}>
                Pilih publikasi untuk mengaktifkan tampilan AR atau
                menghapusnya.
              </T>
              {others.length ? (
                cards(others)
              ) : (
                <Btn light label="Buat publikasi" go={() => go("Pasang")} />
              )}
            </>
          )}
          {screen === "Peluang" && (
            <>
              <T c={muted}>
                Kebutuhan dalam 1 km yang cocok dengan kategori jasa aktif Anda.
                Diperbarui saat aplikasi terbuka.
              </T>
              {matches.length ? (
                cards(matches)
              ) : (
                <T>
                  Belum ada kecocokan. Pasang jasa untuk menerima informasi di
                  sini.
                </T>
              )}
            </>
          )}
          {screen === "Pesan" && (
            <>
              {!chats.length && (
                <T c={muted}>
                  Buka profil dari peta atau pemindai untuk memulai percakapan.
                </T>
              )}
              {chats.map((c) => (
                <P key={c.owner} style={box} onPress={() => open(c)}>
                  <T b>{c.name}</T>
                  <T lines={1}>{c.body}</T>
                </P>
              ))}
            </>
          )}
          {screen === "Detail" && (
            <>
              <V style={box}>
                <T b c={types[item.kind][0]}>
                  {head(item)}
                </T>
                <T b s={25}>
                  {item.title}
                </T>
                {item.price !== "-" && (
                  <T s={17} b>
                    {item.price}
                  </T>
                )}
                {item.detail !== "-" && <T s={16}>{item.detail}</T>}
                <T c={muted}>
                  {item.name}{" "}
                  {item.distance != null
                    ? " · ±" + Math.round(item.distance) + " m"
                    : ""}
                </T>
              </V>
              {item.owner === me ? (
                <>
                  <T c={muted}>
                    {nativeShare()
                      ? "Saat aktif, penerima dalam 100 m bisa melihat koordinat presisi dan ketinggian HP, juga saat layar mati. Berbagi tetap berjalan di latar belakang dengan notifikasi sampai Anda mematikannya. GPS bisa dipalsukan."
                      : "Saat berbagi, penerima dalam 100 m bisa melihat koordinat presisi dan ketinggian HP. GPS bisa dipalsukan. Berbagi berhenti saat aplikasi ditinggalkan. Sinyal kedaluwarsa dalam 15 detik."}
                  </T>
                  {!live && (
                    <>
                      <T b>Siapa yang boleh melihat lokasi?</T>
                      <Btn
                        light={!recipient?.all}
                        label="Semua akun dalam 100 m"
                        go={() => choose({all:true})}
                      />
                      {chats.map((c) => (
                        <Btn
                          key={c.owner}
                          light={recipient?.owner !== c.owner}
                          label={"Hanya " + c.name + " · #" + c.owner}
                          go={() => choose(c)}
                        />
                      ))}
                      {!chats.length && (
                        <T c={muted}>
                          Untuk berbagi secara privat, mulai percakapan terlebih
                          dahulu.
                        </T>
                      )}
                    </>
                  )}
                  {(!live || live.id === item.id) && (
                    <Btn
                      icon="radio"
                      label={
                        live?.id === item.id
                          ? "Matikan: tidak dapat dipindai"
                          : "Aktifkan: dapat dipindai AR"
                      }
                      go={() =>
                        !live && !recipient ? E("Pilih penerima lokasi terlebih dahulu.") : L(
                          live?.id === item.id
                            ? null
                            : {
                                id: item.id,
                                viewer: recipient?.owner || null,
                                name: recipient?.name,
                              },
                        )
                      }
                    />
                  )}
                  {live && live.id !== item.id && (
                    <T>Hentikan berbagi sebelumnya lewat pita hijau.</T>
                  )}
                  <Btn
                    light
                    color={orange}
                    label={confirm ? "Ya, hapus publikasi" : "Hapus publikasi"}
                    go={() =>
                      confirm
                        ? run(async () => {
                            if (live?.id === item.id) L(null);
                            await api("remove", { id: item.id });
                            F(posts.filter((p) => p.id !== item.id));
                            back();
                          })
                        : X("yes")
                    }
                  />
                </>
              ) : (
                <>
                  <T c={muted}>
                    Pastikan nama dan keahlian sesuai sebelum menghubungi.
                    Posisi GPS dapat bergeser.
                  </T>
                  <Btn
                    label={"Chat dengan " + item.name}
                    icon="message-circle"
                    go={() => open(item)}
                  />
                  <Btn
                    light
                    color={orange}
                    label={confirm ? "Konfirmasi blokir" : "Blokir pengguna"}
                    go={() =>
                      confirm
                        ? run(async () => {
                            await api("block", { owner: item.owner });
                            F(posts.filter((p) => p.owner !== item.owner));
                            C(chats.filter((p) => p.owner !== item.owner));
                            go("Sekitar");
                          })
                        : X("yes")
                    }
                  />
                </>
              )}
            </>
          )}
        </Scroll>
      )}
      {!chat && nav}
    </KeyboardAvoidingView>
  );
}
function Radar({ pos, people, detail, active }) {
  const [matrix, set] = state(null),
    [size, resize] = state({}),
    [tracking, toggle] = state(false);
  const m = matrix,
    list = people;
  if (tracking)
    return (
      <V style={[fill, { padding: 12, gap: 10 }]}>
        <Btn
          label="Kembali ke kamera AR"
          icon="camera"
          go={() => toggle(false)}
        />
        <T b>Lokasi langsung · 100 m</T>
        <T c={muted}>
          {!pos
            ? "Menunggu GPS"
            : pos.accuracy > 35
              ? "Sinyal GPS lemah"
              : list.length +
                " pengguna berbagi • Posisi saya biru • GPS ±" +
                Math.round(pos.accuracy) +
                " m"}
        </T>
        {pos && (
          <MapPanel
            tracking
            pos={pos}
            items={list.map((p) => ({ ...p, color: teal }))}
            select={detail}
          />
        )}
        <Scroll style={{ maxHeight: 155 }}>
          {list.map((p) => (
            <P
              key={p.id}
              onPress={() => detail(p)}
              style={[box, { marginBottom: 5 }]}
            >
              <T b>
                {p.name} · {Math.round(p.distance)} m · ±
                {Math.round(p.accuracy)} m
              </T>
              <T>
                {p.kind === "Tujuan" ? "Tujuan: " : ""}
                {p.title} · {new Date(p.updated).toLocaleTimeString()}
              </T>
              {!!p.goal && p.kind !== "Tujuan" && (
                <T c={types.Tujuan[0]} b>
                  Tujuan: {p.goal}
                </T>
              )}
            </P>
          ))}
        </Scroll>
      </V>
    );
  const heading = m
    ? (Math.round((Math.atan2(-m[2], -m[5]) * 180) / Math.PI) + 360) % 360
    : "–";
  return (
    <V style={fill}>
      <V
        style={{ flex: 1, backgroundColor: "#193838", overflow: "hidden" }}
        onLayout={(e) => resize(e.nativeEvent.layout)}
      >
        {active && <Camera onMatrix={set} />}
        <V
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 14,
            alignSelf: "center",
            backgroundColor: "#112925dd",
            padding: 12,
            borderRadius: 17,
          }}
        >
          <T b c={white}>
            {heading}° · {pos?"GPS ±"+Math.round(pos.accuracy)+" m":"Menunggu GPS"} · {list.length}{" "}
            aktif
          </T>
        </V>
        {list.map((p) => {
          const pt = project(pos, p, m, size.width, size.height);
          if (!pt) return null;
          return (
            <P
              key={p.id}
              onPress={() => detail(p)}
              style={{
                position: "absolute",
                top: Math.max(0, pt.y - (p.goal && p.kind !== "Tujuan" ? 82 : 65)),
                left: Math.max(0, Math.min(size.width - 168, pt.x - 84)),
                width: 168,
                alignItems: "center",
              }}
            >
              <V
                style={{
                  borderRadius: 14,
                  backgroundColor: mint,
                  padding: 10,
                  alignItems: "center",
                }}
              >
                <T lines={1} b c={teal}>
                  {p.kind === "Jasa"
                    ? p.category.charAt(0).toUpperCase() + p.category.slice(1)
                    : p.kind === "Tujuan"
                      ? "Tujuan: " + p.title
                      : p.title}{" "}
                  ›
                </T>
                {!!p.goal && p.kind !== "Tujuan" && (
                  <T lines={1} s={12} b c={types.Tujuan[0]}>
                    Tujuan: {p.goal}
                  </T>
                )}
                <T lines={1} s={12}>
                  {p.name} · {Math.round(p.distance)} m
                </T>
              </V>
              <V
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: white,
                }}
              />
            </P>
          );
        })}
        <V
          style={{
            position: "absolute",
            bottom: 10,
            left: 10,
            right: 10,
            backgroundColor: "#112925de",
            padding: 12,
            borderRadius: 16,
            gap: 7,
          }}
        >
          <T c={white} s={13}>
            {!pos
              ? "Menunggu GPS…"
              : pos.accuracy > 35
                ? "Sinyal GPS lemah. Coba di luar ruangan."
                : !m
                  ? "Menunggu sensor orientasi…"
                  : !list.length
                    ? "Tidak ada pengguna AR aktif dalam 100 m."
                    : "Arahkan kamera ke pengguna. Ketuk label untuk melihat profil."}
          </T>
          <T c={mint} s={11}>
            Estimasi +1 m dari HP • Posisi dapat bergeser
          </T>
          <Btn
            light
            label="Peta langsung"
            icon="map"
            go={() => {
              set(null);
              toggle(true);
            }}
          />
        </V>
      </V>
      {list.length > 0 && (
        <Scroll
          horizontal
          style={{ maxHeight: 58 }}
          contentContainerStyle={{ gap: 6, padding: 6 }}
        >
          {list.map((p) => (
            <Btn
              key={p.id}
              label={p.name + " · " + Math.round(p.distance) + " m"}
              go={() => detail(p)}
            />
          ))}
        </Scroll>
      )}
    </V>
  );
}
