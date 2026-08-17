// Gera os PNGs de ícone (PWA + apple-touch-icon + favicon) a partir do
// icon-source.svg. Script de build único — não faz parte do app publicado.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(join(__dirname, 'icon-source.svg'));
const publicDir = join(__dirname, '..', 'public');

const alvos = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32],
];

for (const [nome, tamanho] of alvos) {
  await sharp(svg, { density: 384 }).resize(tamanho, tamanho).png().toFile(join(publicDir, nome));
  console.log(`✔ ${nome} (${tamanho}x${tamanho})`);
}
