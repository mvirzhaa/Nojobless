import React, { useEffect } from "react";
import { Text, Pressable } from "react-native";
import MapView, { Marker, Circle } from "react-native-maps";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { DeviceMotion } from "expo-sensors";
import * as Store from "expo-secure-store";
import { rotation } from "./geo";
export { default as Icon } from "@expo/vector-icons/Feather";
export const save = (x) =>
  x ? Store.setItemAsync("nj", JSON.stringify(x)) : Store.deleteItemAsync("nj");
export const restore = async () => JSON.parse(await Store.getItemAsync("nj"));
export async function gps(cb, fail) {
  if (!(await Location.requestForegroundPermissionsAsync()).granted)
    throw Error("Izin lokasi diperlukan.");
  const sub = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 2000,
      distanceInterval: 0,
    },
    ({ coords: c }) =>
      cb({
        lat: c.latitude,
        lon: c.longitude,
        accuracy: c.accuracy ?? 999,
        alt: c.altitude,
        vertical: c.altitudeAccuracy,
      }),
    fail,
  );
  return () => sub.remove();
}
export function Camera({ onMatrix }) {
  const [perm, ask] = useCameraPermissions();
  useEffect(() => {
    DeviceMotion.setUpdateInterval(80);
    const s = DeviceMotion.addListener((v) => {
      if (v.rotation) onMatrix(rotation(v.rotation));
    });
    return () => s.remove();
  }, []);
  return perm?.granted ? (
    <CameraView style={{ flex: 1 }} facing="back" mode="picture" />
  ) : (
    <Pressable
      onPress={ask}
      style={{ marginTop: 150, padding: 20, alignSelf: "center" }}
    >
      <Text style={{ color: "white" }}>Izinkan kamera</Text>
    </Pressable>
  );
}
const ll = (p) => ({ latitude: p.lat, longitude: p.lon });
export function MapPanel({ pos, items, select }) {
  return (
    <MapView
      style={{ flex: 1 }}
      initialRegion={{
        ...ll(pos),
        latitudeDelta: 0.018,
        longitudeDelta: 0.018,
      }}
    >
      <Circle
        center={ll(pos)}
        radius={1000}
        strokeColor="#008773"
        fillColor="#00877312"
      />
      <Marker coordinate={ll(pos)} pinColor="blue" title="Saya" />
      {items.map((p) => (
        <Marker
          key={p.id}
          coordinate={ll(p)}
          pinColor={p.color}
          title={p.title}
          onPress={() => select(p)}
        />
      ))}
    </MapView>
  );
}
