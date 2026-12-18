import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
const local = "http://localhost:4391/";
test("bundled example validates writes locally and exports a portable summary", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.url());
  });
  await page.goto("/");
  await page.getByText("Inspect network").click();
  await expect(
    page.getByText("City Transit", { exact: true }).first(),
  ).toBeVisible();
  await page.getByText("Validate arguments offline").click();
  await expect(page.getByRole("status")).toContainText("No request sent");
  await page.getByLabel("Arguments", { exact: true }).fill('{"seats":0}');
  await page.getByText("Validate arguments offline").click();
  await expect(page.getByRole("alert")).toContainText("seats");
  expect(posts).toEqual([]);
  const pending = page.waitForEvent("download");
  await page.getByText("Export report").click();
  const result = JSON.parse(
    await readFile(await (await pending).path(), "utf8"),
  );
  expect(result.nodes).toContain("routeAgent");
  expect(result.files).toHaveLength(3);
});
test("real loopback CORS, one-shot reads and offline trace replay", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=url]").fill(local);
  await page.getByText("Inspect network").click();
  await expect(page.getByRole("status")).toContainText("Browser CORS passed");
  const run = page.getByText("Run read-only action");
  await expect(run).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByLabel("Arguments", { exact: true }).fill('{"line":"Blue"}');
  await expect(run).toBeDisabled();
  await page.getByRole("checkbox").check();
  await run.click();
  await expect(page.getByRole("status")).toContainText("POST passed");
  await expect(run).toBeDisabled();
  await page.locator(".event summary").first().click();
  await expect(page.locator(".event pre").first()).toContainText("09:10");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const path = await (await pending).path();
  const traffic: string[] = [];
  page.on("request", (r) => traffic.push(r.url()));
  await page.getByLabel("Import trace").setInputFiles(path);
  await page.getByText("Next", { exact: true }).click();
  await expect(page.locator(".mono")).toContainText("2 / 2");
  expect(traffic).toEqual([]);
});
test("rejects malformed imports, remote graph paths and bad schemas", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Import trace").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("[{}]"),
  });
  await expect(page.getByRole("alert")).toContainText("Invalid trace");
  const input = page.locator("input[type=url]");
  await input.fill(local + "not-declared.json");
  await page.getByText("Inspect network").click();
  await expect(page.getByRole("alert")).toContainText(
    "not a published network",
  );
  await input.fill(local);
  await page.route(local + "metro.json", async (route) => {
    const response = await route.fetch(),
      json = await response.json();
    json.metadata.waymesh.operations[0].inputSchema.properties.line.type =
      "bad";
    await route.fulfill({ response, json });
  });
  await page.getByText("Inspect network").click();
  await expect(page.getByRole("alert")).toContainText("inputSchema");
  await page.route(local + "agent-manifest.json", async (route) => {
    const response = await route.fetch(),
      json = await response.json();
    json.networks[0].hocon = "https://other.example/graph.json";
    await route.fulfill({ response, json });
  });
  await page.getByText("Inspect network").click();
  await expect(page.getByRole("alert")).toContainText("Cross-origin");
});
test("CLI checks exact network, header policy and exit status", () => {
  const run = (url: string) =>
    spawnSync(
      process.execPath,
      [
        "scripts/inspect.mjs",
        url,
        "--origin",
        "https://caller.example",
        "--json",
      ],
      { encoding: "utf8" },
    );
  const good = run(local + "metro");
  expect(good.status).toBe(0);
  expect(JSON.parse(good.stdout)).toMatchObject({
    ok: true,
    network: "metro",
    cors: "GET headers passed",
  });
  const bad = run(local + "unknown");
  expect(bad.status).toBe(1);
  expect(JSON.parse(bad.stdout).error).toContain("Network not found");
  const noCORS = run("http://localhost:4390/example/");
  expect(noCORS.status).toBe(1);
  expect(JSON.parse(noCORS.stdout).error).toContain(
    "Access-Control-Allow-Origin",
  );
});
test("phone and desktop layouts fit", async ({ page }) => {
  await page.goto("/");

  await page.getByText("Inspect network").click();
  await expect(page.getByText("Published graph")).toBeVisible();
  if (process.env.SCREENSHOT) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "docs/inspector.png", fullPage: true });
  }
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test("standalone sender streams safe display fields to the configured Inspector", async ({
  page,
}) => {
  const client = await readFile("public/trace-client.js", "utf8");
  await page.route(local + "trace-client.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: client }),
  );
  await page.route(local + "sender", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<button>Share</button><button>Close</button><script type="module">import {connectInspector} from "./trace-client.js"; let stream;document.querySelector("button").onclick=()=>{stream=connectInspector("http://localhost:4390/");stream.log({title:"Transit",detail:"metro.example · CORS",kind:"get",password:"sensitive"})};document.querySelectorAll("button")[1].onclick=()=>stream.close()</script>',
    }),
  );
  await page.goto(local + "sender");
  const popup = page.waitForEvent("popup");
  await page.getByText("Share").click();
  const viewer = await popup;
  await expect(viewer.locator(".watched h3")).toHaveText("Transit");
  await expect(viewer.locator(".watched pre")).not.toContainText("sensitive");
  await page.getByText("Close").click();
  await expect(viewer.getByText("Trace replay")).toBeVisible();
});
