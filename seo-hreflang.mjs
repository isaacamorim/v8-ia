// Regenera canonical + bloco hreflang de cada página a partir dos arquivos reais.
// DRY por padrão (só mostra). Aplicar: node seo-hreflang.mjs --apply
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');
const BASEURL = 'https://nh.ind.br';

// Coleta todos os .html do site (raiz + maq/, ignora node_modules/.git/etc)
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

const relURL = (abs) => BASEURL + '/' + path.relative(root, abs).split(path.sep).join('/');
const canonicalURL = (rel) => rel === 'index.html' ? BASEURL + '/' : BASEURL + '/' + rel;

const files = await walk(root);
const fileSet = new Set(files.map(f => path.relative(root, f).split(path.sep).join('/')));

// Só páginas que fazem parte de um grupo de idioma (têm -en ou -es, ou são a base pt de um grupo)
function langInfo(rel) {
  const m = rel.match(/^(.*?)(-en|-es)?\.html$/);
  const base = m[1];              // ex: maq/bjnh/bjnh
  const suffix = m[2] || '';      // '', '-en', '-es'
  return { base, suffix };
}

function siblings(base) {
  const pt = `${base}.html`;
  const en = `${base}-en.html`;
  const es = `${base}-es.html`;
  return {
    pt: fileSet.has(pt) ? pt : null,
    en: fileSet.has(en) ? en : null,
    es: fileSet.has(es) ? es : null,
  };
}

function buildBlock(indent, sib, selfRel) {
  const L = [];
  const push = (hl, rel) => rel && L.push(`${indent}<link rel="alternate" hreflang="${hl}" href="${canonicalURL(rel)}">`);
  push('pt-BR', sib.pt);
  push('en', sib.en);
  push('es', sib.es);
  // x-default: preferir pt; senão a própria página
  L.push(`${indent}<link rel="alternate" hreflang="x-default" href="${canonicalURL(sib.pt || selfRel)}">`);
  return L.join('\n');
}

let changed = 0, skipped = 0;
const samples = [];

for (const abs of files) {
  const rel = path.relative(root, abs).split(path.sep).join('/');
  const { base, suffix } = langInfo(rel);
  const sib = siblings(base);
  const langCount = [sib.pt, sib.en, sib.es].filter(Boolean).length;
  if (langCount < 2) { skipped++; continue; } // sem grupo multilíngue, não mexe

  let html = await readFile(abs, 'utf8');
  const orig = html;

  // indentação típica: pega a do primeiro alternate existente, senão 4 espaços
  const firstAlt = html.match(/^([ \t]*)<link rel="alternate" hreflang=/m);
  const indent = firstAlt ? firstAlt[1] : '    ';

  for (const target of Object.values(sib)) { if (target && !fileSet.has(target)) throw new Error("Missing hreflang target " + target + " from " + rel); }
  const newBlock = buildBlock(indent, sib, rel);
  const selfURL = canonicalURL(rel);
  const injection = `${indent}<link rel="canonical" href="${selfURL}">\n${newBlock}`;

  // 1) remove TODOS os alternates hreflang existentes (linha inteira)
  html = html.replace(/^[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*">[ \t]*\r?\n/gim, '');

  // 2) canonical+hreflang juntos: substitui o canonical existente (self),
  //    ou insere antes de </head> se a página não tinha canonical.
  if (/<link rel="canonical"[^>]*>/i.test(html)) {
    html = html.replace(/[ \t]*<link rel="canonical"[^>]*>/i, injection);
  } else {
    html = html.replace(/([ \t]*<\/head>)/i, `${injection}\n$1`);
  }

  if (html !== orig) {
    changed++;
    if (samples.length < 6) samples.push({ rel, block: newBlock, canonical: selfURL });
    if (APPLY) await writeFile(abs, html, 'utf8');
  }
}

console.log(`\n${APPLY ? 'APLICADO' : 'DRY-RUN'} — páginas alteradas: ${changed} | ignoradas (sem grupo): ${skipped}\n`);
for (const s of samples) {
  console.log(`----- ${s.rel}`);
  console.log(`canonical: ${s.canonical}`);
  console.log(s.block + '\n');
}
if (!APPLY) console.log('Para aplicar: node seo-hreflang.mjs --apply');
