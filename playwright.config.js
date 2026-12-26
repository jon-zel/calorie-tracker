const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  use: { baseURL: "http://127.0.0.1:8791", viewport: { width: 1280, height: 1000 }, colorScheme: "light", timezoneId: "Asia/Bangkok", acceptDownloads: true },
  webServer: { command: "python3 -m http.server 8791 --bind 127.0.0.1", url: "http://127.0.0.1:8791/index.html", reuseExistingServer: !process.env.CI },
});
