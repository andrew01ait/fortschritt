// The PWA uses the teal SVG. Connect uses its own shaded blue tile. Run with node scripts/export-brand.mjs.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const file = path => new URL("../" + path, import.meta.url);
const icon = await readFile(file("public/icon.svg"), "utf8");
const wordmark = await readFile(file("public/wordmark.svg"), "utf8");
const connect = await readFile(file("android/artwork/connect.png"));
const raster = (source, width, path) => sharp(Buffer.from(source), { density: 288 })
  .resize({ width }).png().toFile(file(path).pathname);

// The landscape fills a masked tile. Keep the route and destination in its safe circle.
const maskable = icon.replace(' clip-path="url(#tile)"', '').replace(
  '<g id="route">', '<g id="route" transform="translate(364.5 368.5) scale(.71) translate(-364.5 -368.5)">'
);
const lockup = `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="216" viewBox="0 0 1040 216">
  <image width="198" height="198" y="7" href="data:image/png;base64,${connect.toString('base64')}" />
  ${wordmark.replace('width="2052" height="498"', 'x="232" y="15" width="808" height="196"')}
</svg>`;
await Promise.all([
  writeFile(file("public/favicon.svg"), icon),
  raster(icon, 192, "public/icon-192.png"),
  raster(icon, 512, "public/icon-512.png"),
  raster(maskable, 512, "public/icon-mask.png"),
  sharp(connect).resize(192, 192).png().toFile(file("android/res/drawable/appicon.png").pathname),
  raster(lockup, 1040, "android/res/drawable-nodpi/brand.png")
]);
