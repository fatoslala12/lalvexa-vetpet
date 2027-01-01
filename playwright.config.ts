import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  timeout: 45000,
  use: {
    baseURL: process.env.APP_URL ?? "http://127.0.0.1:43147",
    channel: "chrome",
    headless: true,
  },
  reporter: "list",
});
