// Insere price:"0" + priceSpecification "Sob consulta" em Products ativos sem price.
// Inserção mínima (preserva formatação). Pula blocos comentados. --apply pra gravar.
import fs from 'node:fs';
import path from 'node:path';
const APPLY=process.argv.includes('--apply');
function walk(d){let o=[];for(const e of fs.readdirSync(d,{withFileTypes:true})){if(['node_modules','.git','.venv','.vs','.vscode','Imgs','Imgs backup 22_05_26','pdfs','static'].includes(e.name))continue;const p=path.join(d,e.name);if(e.isDirectory())o=o.concat(walk(p));else if(e.name.endsWith('.html'))o.push(p);}return o;}
function commentRanges(h){const r=[];const re=/<!--[\s\S]*?-->/g;let m;while((m=re.exec(h)))r.push([m.index,m.index+m[0].length]);return r;}
const inC=(pos,rs)=>rs.some(([s,e])=>pos>=s&&pos<e);
let filesChanged=0,fixed=0,failed=0;
for(const f of walk('.')){
  const h=fs.readFileSync(f,'utf8');const cr=commentRanges(h);
  const re=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi;let m;const repl=[];
  while((m=re.exec(h))){
    if(inC(m.index,cr))continue;
    const inner=m[1];let j;try{j=JSON.parse(inner);}catch(e){continue;}
    const arr=Array.isArray(j)?j:[j];
    const prod=arr.find(o=>o&&o['@type']==='Product'&&o.offers&&typeof o.offers==='object'&&!Array.isArray(o.offers));
    if(!prod||prod.offers.price!==undefined)continue;
    // localiza a linha priceCurrency dentro deste bloco (a de nível offers)
    const pcRe=/^([ \t]*)"priceCurrency"\s*:\s*"BRL"\s*,?[ \t]*$/m;
    const pm=inner.match(pcRe);
    if(!pm){failed++;console.log('  SEM priceCurrency p/ inserir: '+f);continue;}
    const ind=pm[1];
    const spec=`\n${ind}"price": "0",\n${ind}"priceSpecification": {\n${ind}  "@type": "UnitPriceSpecification",\n${ind}  "priceCurrency": "BRL",\n${ind}  "price": "0",\n${ind}  "description": "Sob consulta — solicite orçamento em vendas@nh.ind.br ou +55 (19) 3451-2822"\n${ind}},`;
    // garante vírgula após a linha priceCurrency, depois insere o bloco
    const pcLine=pm[0].replace(/,?[ \t]*$/,',');
    const newInner=inner.replace(pcRe, pcLine+spec);
    try{JSON.parse(newInner);}catch(e){failed++;console.log('  INVALIDO após inserir, pulado: '+f+' ('+e.message.slice(0,40)+')');continue;}
    const newScript=m[0].replace(inner,newInner);
    repl.push([m.index,m.index+m[0].length,newScript]);fixed++;
  }
  if(repl.length){filesChanged++;if(APPLY){let out=h;repl.sort((a,b)=>b[0]-a[0]);for(const[s,e,t]of repl)out=out.slice(0,s)+t+out.slice(e);fs.writeFileSync(f,out);}}
}
console.log((APPLY?'APLICADO':'DRY')+' — arquivos:'+filesChanged+' | price adicionado:'+fixed+' | falhas:'+failed);
