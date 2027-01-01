import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const out = "apps/web/out";
const prefix = "/EstheticDental/";
const html = readFileSync(join(out, "index.html"), "utf8");
const urls = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)]
  .map((match) => match[1].split("?")[0])
  .filter((url) => !url.startsWith("//"));
if (!urls.some((url) => url.endsWith(".js")) ||
    !urls.some((url) => url.endsWith(".css")) ||
    !urls.some((url) => url.endsWith(".jpg"))) {
  throw new Error("Missing JS, CSS or photos in exported HTML");
}
for (const url of new Set(urls)) {
  if (!url.startsWith(prefix) || !existsSync(join(out, decodeURIComponent(url.slice(prefix.length))))) {
    throw new Error(`Invalid Pages resource: ${url}`);
  }
}
const photos = readdirSync("apps/web/public", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile());
for (const photo of photos) {
  const file = relative("apps/web/public", join(photo.parentPath, photo.name));
  if (!existsSync(join(out, file))) throw new Error(`Missing public asset: ${file}`);
}
console.log(`Pages export checked: ${new Set(urls).size} HTML resource URLs, ${photos.length} public assets.`);
