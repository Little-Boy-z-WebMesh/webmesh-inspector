import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 2,
  use: {
    baseURL: "http://localhost:4390",
    channel: process.env.CHANNEL || undefined,
    viewport: { width: 1366, height: 820 },
  },
  webServer: [
    {
      command: "npm run dev",
      env: { HUB_ORIGIN: "http://localhost:4391" },
      url: "http://localhost:4390/",
    },
    {
      command: "npm run example",
      url: "http://localhost:4391/agent-manifest.json",
    },
  ],
});
