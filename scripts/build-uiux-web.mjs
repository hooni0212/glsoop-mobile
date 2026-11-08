import { spawnSync } from "node:child_process";
import { cpSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const output = process.argv[2] || "web-dist";
const result = spawnSync(process.execPath, ["node_modules/expo/bin/cli", "export", "--platform", "web", "--output-dir", output], {
  stdio: "inherit",
  env: { ...process.env, EXPO_NO_DOTENV: "1", EXPO_NO_TELEMETRY: "1", EXPO_PUBLIC_UIUX_DEMO: "true", EXPO_PUBLIC_PREMIUM_IAP_ENABLED: "true", EXPO_PUBLIC_API_BASE_URL: "https://demo.invalid" },
});
if (result.status !== 0) process.exit(result.status || 1);
function decorateHtml(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) decorateHtml(file);
    else if (item.name.endsWith(".html")) {
      const html = readFileSync(file, "utf8").replace(/<title[^>]*>.*?<\/title>/s, "<title>글숲</title>")
        .replace("</head>", '<meta name="robots" content="noindex,nofollow"></head>');
      writeFileSync(file, html);
    }
  }
}
decorateHtml(output);
// Static hosts can return the app shell for refreshed, dynamic Expo Router links.
cpSync(path.join(output, "index.html"), path.join(output, "404.html"));
writeFileSync(path.join(output, "_redirects"), "/* /index.html 200\n");
