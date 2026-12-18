const fs = require("node:fs");
const path = require("node:path");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const env = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (key) env[key] = val;
  }
  return env;
}

module.exports = {
  apps: [
    {
      name: "nojobless",
      cwd: __dirname,
      script: "index.js",
      exec_mode: "fork",
      instances: 1,
      env: {
        NODE_ENV: "production",
        PORT: "3005",
        HOST: "127.0.0.1",
        ONE_PROXY: "1",
        ...loadEnvFile(path.join(__dirname, ".env")),
      },
    },
  ],
};
