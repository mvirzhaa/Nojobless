const fs = require("fs");
const js = require("esbuild").buildSync({
  bundle: true,
  entryPoints: ["web.jsx"],
  minify: true,
  loader: { ".js": "jsx" },
  write: false,
  alias: { "react-native": "react-native-web" },
  resolveExtensions: [".web.js", ".js", ".jsx", ".json"],
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.EXPO_PUBLIC_API_URL": JSON.stringify(
      process.env.EXPO_PUBLIC_API_URL || "",
    ),
    __DEV__: "false",
  },
}).outputFiles[0].text;
const font = fs.readFileSync(
  "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf",
  "base64",
);
const css = fs.readFileSync("node_modules/leaflet/dist/leaflet.css", "utf8");
fs.writeFileSync(
  "../../Nojobless.html",
  `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Nojobless</title><style>${css}
@font-face{font-family:Feather;src:url(data:font/ttf;base64,${font})}
html,body,#root{height:100%;margin:0}body{background:#d6e7e1}#root{display:flex;flex-direction:column;max-width:490px;margin:auto;overflow:hidden;box-shadow:0 0 60px #00272022}input{outline:none}*::-webkit-scrollbar{display:none}</style><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script></html>`,
);
