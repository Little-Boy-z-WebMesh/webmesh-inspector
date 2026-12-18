import { build } from "esbuild";
import { cp, mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
export async function buildInspector(out = "dist", config = {}) {
  const dest = resolve(out);
  const sites = {};
  for (const key of ["hub", "air", "stay"]) {
    const origin =
      config[key] ??
      process.env[key.toUpperCase() + "_ORIGIN"] ??
      "https://waymesh-" + key + ".vercel.app";
    const u = new URL(origin);
    if (
      u.origin !== origin ||
      !(
        u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
      )
    )
      throw Error("Invalid origin for " + key);
    sites[key] = origin;
  }
  await mkdir(dest, { recursive: true });
  await cp(join(root, "public"), dest, { recursive: true });
  await copyFile(join(root, "THIRD_PARTY.md"), join(dest, "licenses.txt"));
  await build({
    entryPoints: [join(root, "src/main.tsx")],
    outfile: join(dest, "runtime.js"),
    bundle: true,
    format: "esm",
    // Consumers may build this package under node_modules without its tsconfig.
    jsx: "automatic",
    target: "es2022",
    define: {
      __SITES__: JSON.stringify(sites),
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    loader: { ".woff2": "file", ".woff": "file" },
    legalComments: "eof",
  });
}
export async function buildVercelProject(dir, config) {
  await buildInspector(join(dir, "public"), config);
  const { headers } = JSON.parse(
    await readFile(join(root, "vercel.json"), "utf8"),
  );
  await writeFile(
    join(dir, "vercel.json"),
    JSON.stringify({ outputDirectory: "public", headers }),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await buildInspector();
