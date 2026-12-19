// Alamat server Nojobless (backend). Pengguna tidak perlu mengisinya di aplikasi.
// Ubah nilai bawaan di bawah ini, atau atur EXPO_PUBLIC_API_URL saat build.
// Tulis tanpa garis miring di akhir. Harus HTTPS.
const DEFAULT_API_URL = "https://s.uika-bogor.ac.id/nojobless";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
