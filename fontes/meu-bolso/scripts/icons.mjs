// Gera os ícones PNG a partir dos SVGs (PWA, iPhone, Android e computador)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
mkdirSync('public/icons', { recursive: true });
mkdirSync('build-assets', { recursive: true });
const jobs = [
  ['icon.svg', 'public/icons/icon-192.png', 192],
  ['icon.svg', 'public/icons/icon-512.png', 512],
  ['icon.svg', 'public/icons/apple-touch-icon.png', 180],
  ['icon-maskable.svg', 'public/icons/icon-maskable-512.png', 512],
  ['icon.svg', 'build-assets/icon.png', 1024],
  ['icon-maskable.svg', 'build-assets/icon-foreground.png', 1024],
];
for (const [src, out, size] of jobs) {
  await sharp(src, { density: 384 }).resize(size, size).flatten({ background: '#0f9d76' }).png().toFile(out);
  console.log('ok', out);
}
