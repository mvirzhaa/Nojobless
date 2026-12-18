module.exports = {
  expo: {
    name: "Nojobless",
    slug: "nojobless",
    version: "1.0.0",
    orientation: "portrait",
    android: {
      package: "id.nojobless.app",
      config: { googleMaps: { apiKey: process.env.GOOGLE_MAPS_API_KEY || "" } },
      blockedPermissions: ["android.permission.RECORD_AUDIO"],
    },
    plugins: [
      ["expo-camera", { recordAudioAndroid: false }],
      "expo-location",
      "expo-secure-store",
    ],
  },
};
