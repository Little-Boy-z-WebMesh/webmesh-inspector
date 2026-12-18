import { test, expect } from "@playwright/test";
const sites = { inspector: "/" };
test("Inspector selects the exact published graph and allows a single explicitly consented third-party read", async ({
  page,
}) => {
  const external = "https://transit.example";
  const inputSchema = {
    type: "object",
    properties: {},
    additionalProperties: false,
  };
  const operations = [
    {
      name: "read_route",
      intent: "route",
      effect: "read",
      endpoint: "/transit/query",
      description: "Read a public route",
      inputSchema,
      outputSchema: inputSchema,
    },
  ];
  const agent = (name: string, tools: string[]) => ({
    name,
    instructions: "Describe a route",
    function: { description: "Transit lookup", parameters: inputSchema },
    tools,
  });
  const fixture: Record<string, unknown> = {
    "/agent-manifest.json": {
      brand: "City Transit",
      networks: ["bus", "metro"].map((name) => ({
        name,
        front_man: "desk",
        hocon: "./" + name + ".json",
      })),
      peer_policy: { mode: "closed" },
      llm_router: { base_url: "https://model.example/v1" },
    },
    "/links.json": { version: 1, networks: { bus: {}, metro: {} } },
    "/bus.json": { tools: [agent("desk", [])] },
    "/metro.json": {
      tools: [
        agent("desk", ["routeAgent"]),
        { ...agent("routeAgent", []), waymesh_intents: ["route"] },
      ],
      metadata: { waymesh: { operations } },
    },
    "/transit/query": {},
  };
  let posts = 0;
  await page.route(external + "/**", async (route) => {
    if (route.request().method() === "POST") {
      posts++;
      expect(route.request().postDataJSON()).toEqual({
        action: "read_route",
        args: {},
      });
      expect(route.request().headers()).not.toHaveProperty("authorization");
    }
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      },
      json: fixture[path],
    });
  });
  await page.goto(sites.inspector);
  await page.locator("input[type=url]").fill(external + "/");
  await page.getByText("Inspect network").click();
  await page.getByLabel("Published network").selectOption("metro");
  await page.getByRole("button", { name: "routeAgent" }).click();
  await expect(page.getByLabel("Inspect agent or tool")).toHaveValue(
    "routeAgent",
  );
  const run = page.getByRole("button", { name: "Run read-only action" });
  await expect(run).toBeDisabled();
  expect(posts).toBe(0);
  await page.getByRole("checkbox").check();
  await run.click();
  await expect(page.getByText(/POST passed/)).toBeVisible();
  await expect(run).toBeDisabled();
  expect(posts).toBe(1);
});
