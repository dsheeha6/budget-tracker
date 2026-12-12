// Renders scripts/penny-icon.svg to the app icons.
// Run from the project root: node scripts/make-icons.mjs
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile(new URL("./penny-icon.svg", import.meta.url));
const out = [
  ["public/icon-512.png", 512],
  ["public/icon-192.png", 192],
  ["public/apple-touch-icon.png", 180],
  ["src/app/icon.png", 64], // browser tab icon
];
for (const [path, size] of out) {
  await sharp(svg, { density: 300 }).resize(size, size).png().toFile(path);
  console.log("wrote", path, size);
}

// The Expo app: a full-size icon, and Penny without the blue square for the splash.
await sharp(svg, { density: 300 }).resize(1024, 1024).removeAlpha().png().toFile("mobile/assets/icon.png");
const cutout = Buffer.from(svg.toString().replace(/<rect[^>]*\/>/, ""));
await sharp(cutout, { density: 300 }).resize(1024, 1024).png().toFile("mobile/assets/splash.png");
console.log("wrote mobile/assets");
