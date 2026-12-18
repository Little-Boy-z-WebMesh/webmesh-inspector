import { build } from "esbuild";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { Buffer } from "node:buffer";
const usage =
  "Usage: npm run --silent inspect -- <url> [--origin https://client.example] [--json]";
let json = false;
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      origin: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  json = !!values.json;
  if (values.help) {
    console.log(usage);
    process.exit(0);
  }
  if (positionals.length !== 1) throw Error(usage);
  const built = await build({
    entryPoints: [fileURLToPath(new URL("../src/runtime.ts", import.meta.url))],
    platform: "node",
    bundle: true,
    format: "esm",
    write: false,
  });
  const { Run, summary, normalized, safeURL } = await import(
    "data:text/javascript;base64," +
      Buffer.from(built.outputFiles[0].contents).toString("base64")
  );
  const { url, exact } = normalized(positionals[0]);
  const target = new URL(url);
  const cors = values.origin === undefined ? undefined : safeURL(values.origin);
  if (cors && cors.pathname !== "/")
    throw Error("--origin needs an origin without a path");
  const run = new Run([target.origin], () => {}, cors?.origin);
  const report = summary(await run.load(url, exact));
  const corsCheck = cors
    ? cors.origin === target.origin
      ? "same-origin"
      : "GET headers passed"
    : "skipped";
  if (json)
    console.log(JSON.stringify({ ok: true, cors: corsCheck, ...report }));
  else {
    console.log(
      "PASS",
      report.network,
      "·",
      report.nodes.length,
      "nodes ·",
      report.actions.length,
      "actions",
    );
    for (const f of report.files) console.log(f.http, f.url, f.ms + " ms");
    console.log("CORS", corsCheck);
  }
} catch (error) {
  if (!json) console.error(error.message);
  if (json) console.log(JSON.stringify({ ok: false, error: error.message }));
  process.exitCode = 1;
}
