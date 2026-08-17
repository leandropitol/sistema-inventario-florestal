// Gera as logos otimizadas (aparadas + redimensionadas) a partir dos
// arquivos-fonte em identidade_visual/, na raiz do repo. Script de build
// único — não faz parte do app publicado.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fonte = join(__dirname, '..', '..', 'identidade_visual');
const publicDir = join(__dirname, '..', 'public');

// Altura-alvo generosa (2x pra telas retina); a exibição real no header
// é controlada por CSS (altura menor), então isso só define a nitidez.
const ALTURA_ALVO = 220;

const alvos = [
  ['logo-colorido.png', 'logo-colorido.png'],
  ['logo-branco.png', 'logo-branco.png'],
];

for (const [nomeFonte, nomeSaida] of alvos) {
  const origem = join(fonte, nomeFonte);
  const aparado = await sharp(origem).trim().toBuffer();
  await sharp(aparado)
    .resize({ height: ALTURA_ALVO })
    .png({ compressionLevel: 9 })
    .toFile(join(publicDir, nomeSaida));
  const meta = await sharp(join(publicDir, nomeSaida)).metadata();
  console.log(`✔ ${nomeSaida} (${meta.width}x${meta.height})`);
}
