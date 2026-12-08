// Remove blocos de SEO duplicados: mantém a ÚLTIMA ocorrência de
// <title>, <meta name="description">, name="keywords", name="robots">
// (o bloco otimizado é sempre o posterior). Preserva todo o resto.
// DRY por padrão. Aplicar: node seo-dedup.mjs --apply
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.venv', '.vs', '.vscode', 'Imgs', 'Imgs backup 22_05_26', 'pdfs', 'static'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

// Coleta ranges [start,end) de todas as ocorrências de um tipo de tag.
function findRanges(html, kind) {
  const ranges = [];
  if (kind === 'title') {
    const re = /<title\b[^>]*>[\s\S]*?<\/title>/gi;
    let m; while ((m = re.exec(html))) ranges.push([m.index, m.index + m[0].length, m[0]]);
    return ranges;
  }
  // metas: casa o elemento <meta ...> inteiro (pode ser multilinha)
  const re = /<meta\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    if (new RegExp(`name=["']${kind}["']`, 'i').test(tag)) {
      ranges.push([m.index, m.index + m[0].length, m[0]]);
    }
  }
  return ranges;
}

const kinds = ['title', 'description', 'keywords', 'robots'];
let filesChanged = 0, tagsRemoved = 0;
const samples = [];

for (const abs of await walk(root)) {
  const rel = path.relative(root, abs).split(path.sep).join('/');
  let html = await readFile(abs, 'utf8');
  const orig = html;

  // junta ranges a remover (todas as ocorrências menos a última de cada tipo)
  let toRemove = [];
  const summary = {};
  for (const k of kinds) {
    const r = findRanges(html, k);
    if (r.length > 1) {
      summary[k] = r.length;
      toRemove.push(...r.slice(0, -1)); // remove todas menos a última
    }
  }
  if (toRemove.length === 0) continue;

  // remove de trás pra frente pra não bagunçar índices; limpa linha em branco resultante
  toRemove.sort((a, b) => b[0] - a[0]);
  for (const [s, e] of toRemove) {
    let end = e;
    // engole espaços/nl imediatamente após a tag removida
    while (end < html.length && /[ \t]/.test(html[end])) end++;
    if (html[end] === '\r') end++;
    if (html[end] === '\n') end++;
    // engole indentação da linha antes da tag
    let start = s;
    while (start > 0 && /[ \t]/.test(html[start - 1])) start--;
    html = html.slice(0, start) + html.slice(end);
  }

  if (html !== orig) {
    filesChanged++;
    tagsRemoved += toRemove.length;
    if (samples.length < 5) samples.push({ rel, summary });
    if (APPLY) await writeFile(abs, html, 'utf8');
  }
}

console.log(`\n${APPLY ? 'APLICADO' : 'DRY-RUN'} — arquivos alterados: ${filesChanged} | tags duplicadas removidas: ${tagsRemoved}\n`);
for (const s of samples) console.log(`  ${s.rel}: ${JSON.stringify(s.summary)}`);
if (!APPLY) console.log('\nAplicar: node seo-dedup.mjs --apply');
