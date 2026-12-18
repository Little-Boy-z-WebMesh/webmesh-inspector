import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { buildInspector } from "./build.mjs";
await buildInspector();
const types = {
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  json: "application/json",
  html: "text/html",
  woff2: "font/woff2",
  woff: "font/woff",
};
const files = new Set(
  (await readdir("dist", { recursive: true })).map((f) =>
    f.replaceAll("\\", "/"),
  ),
);
const port = Number(process.env.PORT || 4390);
createServer(async (req, res) => {
  try {
    const path =
      new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (!files.has(path)) throw Error();
    const content = await readFile("dist/" + path);
    res.setHeader("Content-Type", types[path.split(".").pop()] || "text/plain");
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(port, "localhost", () =>
  console.log("Inspector running on http://localhost:" + port),
);
