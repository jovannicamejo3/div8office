// Builds the phone/app icons in public/icons from the official brand icon
// (public/brand/icon.png, from div8windowsanddoors.com).
// Run: node scripts/make-icons.mjs
import sharp from "sharp";

const src = "public/brand/icon.png";
const out = "public/icons";
const black = { r: 0, g: 0, b: 0, alpha: 1 };

// Icon centred on black, filling `scale` of the square.
async function make(size, scale, file) {
  const inner = Math.round(size * scale);
  const icon = await sharp(src)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: black } })
    .composite([{ input: icon, gravity: "center" }])
    .png()
    .toFile(`${out}/${file}`);
}

await make(192, 0.8, "icon-192.png");
await make(512, 0.8, "icon-512.png");
await make(512, 0.6, "icon-maskable-512.png"); // keep inside Android's safe zone
await make(180, 0.75, "apple-touch-icon.png");
console.log("icons written");
