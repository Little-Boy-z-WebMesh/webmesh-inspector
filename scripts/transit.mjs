import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const files = {};
for (const file of ["agent-manifest", "links", "metro"])
  files["/" + file + ".json"] = JSON.parse(
    await readFile(
      new URL("../public/example/" + file + ".json", import.meta.url),
      "utf8",
    ),
  );
files["/metro.json"].metadata.waymesh.operations.unshift({
  name: "read_route",
  intent: "route",
  effect: "read",
  description: "Look up the next departure",
  endpoint: "/transit/query",
  inputSchema: {
    type: "object",
    properties: { line: { type: "string", enum: ["Green", "Blue"] } },
    additionalProperties: false,
    required: ["line"],
  },
  outputSchema: {
    type: "object",
    properties: { departure: { type: "string" } },
    additionalProperties: false,
    required: ["departure"],
  },
});
createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end(JSON.stringify(data));
  };
  if (req.method === "OPTIONS") return reply(204, {});
  if (req.method === "GET" && files[req.url]) return reply(200, files[req.url]);
  if (req.method === "POST" && req.url === "/transit/query") {
    try {
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 4096) throw Error();
      }
      const { action, args } = JSON.parse(body);
      if (action === "read_route" && ["Green", "Blue"].includes(args?.line))
        return reply(200, {
          departure: args.line === "Green" ? "08:40" : "09:10",
        });
    } catch {}
    return reply(400, {
      error: "Expected a read_route request for Green or Blue",
    });
  }
  return reply(404, { error: "Unknown endpoint" });
}).listen(4391, "localhost", () =>
  console.log("Transit example on http://localhost:4391/"),
);
