import React, { useRef, useEffect, useState } from "react";
import { Text } from "react-native";
import glyphs from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json";
import { rotation } from "./geo";
import L from "leaflet";
export function Icon({ name, size, color }) {
  return (
    <Text style={{ fontFamily: "Feather", fontSize: size, color }}>
      {String.fromCharCode(glyphs[name])}
    </Text>
  );
}
export const save = async () => {};
export const restore = async () => null;
const bridge = window.NativeNJ;
export async function gps(cb, fail) {
  if (bridge) {
    // Setiap pemanggilan punya handler sendiri. Pembersihan lama tidak boleh mematikan GPS milik pemanggilan baru.
    const handler = (p) => cb(p);
    window.gotFix = handler;
    window.gpsFail = fail;
    bridge.startGPS();
    return () => {
      if (window.gotFix === handler) {
        window.gotFix = null;
        window.gpsFail = null;
        bridge.stopGPS();
      }
    };
  }
  const id = navigator.geolocation.watchPosition(
    ({ coords: c }) =>
      cb({
        lat: c.latitude,
        lon: c.longitude,
        accuracy: c.accuracy ?? 999,
        alt: c.altitude,
        vertical: c.altitudeAccuracy,
      }),
    () => fail("Lokasi tidak tersedia."),
    { enableHighAccuracy: true },
  );
  return () => navigator.geolocation.clearWatch(id);
}
export function Camera({ onMatrix }) {
  const ref = useRef(),
    [error, set] = useState("");
  useEffect(() => {
    let ended = false,
      stream;
    window.poseNJ = onMatrix;
    bridge?.motion(true);
    const pose = (e) => {
      if (
        e.alpha == null ||
        e.beta == null ||
        e.gamma == null ||
        !(e.absolute || e.webkitCompassHeading != null)
      )
        return;
      const rad = Math.PI / 180;
      onMatrix(
        rotation({
          alpha:
            (e.webkitCompassHeading != null
              ? -e.webkitCompassHeading
              : e.alpha) * rad,
          beta: e.beta * rad,
          gamma: e.gamma * rad,
        }),
      );
    };
    if (!bridge) {
      window.addEventListener("deviceorientationabsolute", pose);
      window.addEventListener("deviceorientation", pose);
    }
    async function start() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (ended) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        ref.current.srcObject = s;
        await ref.current.play();
      } catch {
        if (!ended)
          set("Izinkan kamera di pengaturan Android lalu buka kembali.");
      }
    }
    window.camNJ = start;
    window.camDenied = () =>
      !ended &&
      set(
        "Izin kamera belum aktif. Buka Pengaturan HP, Aplikasi, Nojobless Live, Izin, Kamera, pilih Izinkan, lalu buka Pindai lagi.",
      );
    if (bridge) bridge.camera();
    else start();
    return () => {
      ended = true;
      window.removeEventListener("deviceorientationabsolute", pose);
      window.removeEventListener("deviceorientation", pose);
      window.poseNJ = null;
      window.camNJ = null;
      window.camDenied = null;
      bridge?.motion(false);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <>
      <video
        ref={ref}
        muted
        playsInline
        autoPlay
        style={{ objectFit: "cover", width: "100%", height: "100%" }}
      />
      <div style={{ position: "absolute", top: 160, color: "white" }}>
        {error}
      </div>
    </>
  );
}
export function MapPanel({ tracking, pos, items, select }) {
  const el = useRef(),
    map = useRef();
  useEffect(() => {
    const m = (map.current = L.map(el.current, { zoomControl: false }).setView(
      [pos.lat, pos.lon],
      tracking ? 17 : 15,
    ));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    if (tracking) map.current.panTo([pos.lat, pos.lon], { animate: false });
    const g = L.layerGroup().addTo(map.current);
    L.circle([pos.lat, pos.lon], {
      radius: tracking ? 100 : 1000,
      color: "#008773",
      weight: 1,
      fillOpacity: 0.05,
    }).addTo(g);
    L.circleMarker([pos.lat, pos.lon], {
      radius: 8,
      color: "#fff",
      fillColor: "#306efa",
      fillOpacity: 1,
    }).addTo(g);
    items.forEach((p) =>
      L.circleMarker([p.lat, p.lon], {
        radius: 13,
        color: "#fff",
        weight: 3,
        fillColor: p.color,
        fillOpacity: 1,
      })
        .on("click", () => select(p))
        .addTo(g),
    );
    return () => g.remove();
  }, [JSON.stringify(items), pos]);
  return <div style={{ flex: 1, zIndex: 0 }} ref={el} />;
}
