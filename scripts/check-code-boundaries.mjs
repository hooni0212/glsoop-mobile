import fs from "node:fs/promises";
import path from "node:path";

const feature = "src/features/writingCampaign/";
const violations = [];
async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file); continue; }
    if (!/\.tsx?$/.test(file)) continue;
    if (file.startsWith(`${feature}legacy/`) || file === `${feature}dailyWritingCampaign.ts`) continue;
    const source = await fs.readFile(file, "utf8");
    // The compatibility facade remains available, but active routes/services
    // must not silently reintroduce a historical local prompt calendar.
    if (/from\s+["'][^"']*(?:dailyWritingCampaign|\/legacy\/)[^"']*["']/.test(source)) violations.push(file);
  }
}
await walk("src");
await walk("app");
if (violations.length) {
  console.error("Active code imports legacy modules:", violations.join(", "));
  process.exitCode = 1;
} else {
  console.log("Code boundaries OK: active screens/services do not import the legacy prompt calendar.");
}
