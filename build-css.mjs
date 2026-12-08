// Build de CSS: minifica os fontes legíveis -> *.min.css (mesma pasta).
// Uso: npm run build:css
import { readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import postcss from 'postcss';
import cssnano from 'cssnano';

const root = path.dirname(fileURLToPath(import.meta.url));

// Fontes próprios do site REALMENTE carregados pelos HTML. Edite estes;
// os .min são gerados. (Os demais css/*.css são legado nao referenciado.)
const sources = [
  'css/redesign_style.css',
  'css/animations_on_scroll.css',
  'css/whatsapp-flutuante.css',
  'menu/sidebar.css',
  'footer-rodape/footer.css',
];

const processor = postcss([cssnano({ preset: 'default' })]);
let totalIn = 0, totalOut = 0;

for (const rel of sources) {
  const src = path.join(root, rel);
  let raw;
  try {
    raw = await readFile(src, 'utf8');
  } catch {
    console.warn(`skip (nao existe): ${rel}`);
    continue;
  }
  // não re-minificar um .min
  if (src.endsWith('.min.css')) continue;
  const out = src.replace(/\.css$/, '.min.css');
  const result = await processor.process(raw, { from: src, to: out });
  await writeFile(out, result.css, 'utf8');
  const inKB = (raw.length / 1024).toFixed(1);
  const outKB = (result.css.length / 1024).toFixed(1);
  totalIn += raw.length; totalOut += result.css.length;
  console.log(`${rel.padEnd(34)} ${inKB.padStart(6)} KB -> ${outKB.padStart(6)} KB`);
}
console.log('-'.repeat(56));
console.log(`TOTAL${' '.repeat(29)} ${(totalIn/1024).toFixed(1).padStart(6)} KB -> ${(totalOut/1024).toFixed(1).padStart(6)} KB (${(100*(1-totalOut/totalIn)).toFixed(0)}% menor)`);
