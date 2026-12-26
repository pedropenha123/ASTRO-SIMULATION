#!/usr/bin/env node
// Verificação da arquitetura: nomes sem import, ciclos, regras entre camadas, tamanho de arquivo e exports sem uso.
// Uso: node ferramentas/verificar.mjs [pasta-src]   (sai com erro se alguma regra for quebrada)
import fs from 'node:fs';
import path from 'node:path';
import { analisarArquivo } from './escopo.mjs';

const RAIZ = path.resolve(process.argv[2] || new URL('../src', import.meta.url).pathname);
const LIMITE_LINHAS = 400;       // acima disso o arquivo provavelmente junta responsabilidades demais
const GLOBAIS_NAVEGADOR = new Set(['window', 'document', 'localStorage', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Blob', 'URL', 'FileReader', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Image', 'HTMLElement', 'ResizeObserver', 'getComputedStyle', 'matchMedia', 'devicePixelRatio', 'AudioContext', 'DOMPoint', 'CSS', 'fetch', 'AbortController', 'createImageBitmap']);
const GLOBAIS = new Set(Object.getOwnPropertyNames(globalThis).concat([...GLOBAIS_NAVEGADOR, 'arguments']));

/* camadas: quem pode importar quem */
const REGRAS = [
  ['nucleo', ['nucleo']],
  ['dominio', ['nucleo', 'dominio']],
  ['simulacao', ['nucleo', 'dominio', 'simulacao']],
  ['servicos', ['nucleo', 'dominio', 'simulacao', 'servicos']],
  ['ui/base', ['nucleo', 'dominio', 'simulacao', 'servicos', 'ui/base']],
  ['ui/app', ['nucleo', 'dominio', 'simulacao', 'servicos', 'ui/base', 'ui/app']],
  ['ui/telas', ['nucleo', 'dominio', 'simulacao', 'servicos', 'ui/base', 'ui/app']],     // + a própria tela (tratado abaixo)
];
const camadaDe = rel => { const r = REGRAS.find(([c]) => rel === c || rel.startsWith(c + '/')); return r ? r[0] : null; };
const telaDe = rel => (rel.match(/^ui\/telas\/([^/]+)\//) || [])[1];

const arquivos = [];
(function varre(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) varre(p); else if (e.name.endsWith('.js')) arquivos.push(p); } })(RAIZ);
const rel = p => path.relative(RAIZ, p).split(path.sep).join('/');

const erros = [], avisos = [], info = new Map();
for (const f of arquivos) {
  const cod = fs.readFileSync(f, 'utf8');
  let r;
  try { r = analisarArquivo(cod, { modulo: true }); } catch (e) { erros.push(rel(f) + ': erro de sintaxe: ' + e.message); continue; }
  const imports = [], exports = new Set();
  for (const no of r.ast.body) {
    if (no.type === 'ImportDeclaration') imports.push({ de: path.resolve(path.dirname(f), no.source.value), nomes: no.specifiers.map(s => s.imported ? s.imported.name : '*') });
    if (no.type === 'ExportNamedDeclaration' && no.declaration) {
      const d = no.declaration;
      if (d.id) exports.add(d.id.name); else d.declarations.forEach(x => { const m = new Map(); (function rec(p) { if (p.type === 'Identifier') exports.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => rec(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(q => q && rec(q)); })(x.id); });
    }
  }
  info.set(f, { r, imports, exports, linhas: cod.split('\n').length, cod });
  for (const [n, linha] of r.livres) if (!r.topo.has(n) && !GLOBAIS.has(n)) erros.push(`${rel(f)}:${linha}: "${n}" não foi declarado nem importado`);
}

/* imports apontam para arquivos que existem e exportam os nomes pedidos */
const usados = new Map();       // arquivo -> Set(nomes importados por outros)
for (const [f, i] of info) for (const imp of i.imports) {
  const alvo = imp.de.endsWith('.js') ? imp.de : imp.de + '.js';
  if (!info.has(alvo)) { erros.push(`${rel(f)}: importa "${rel(alvo)}", que não existe`); continue; }
  imp.alvo = alvo;
  for (const n of imp.nomes) { if (!info.get(alvo).exports.has(n)) erros.push(`${rel(f)}: importa "${n}" de ${rel(alvo)}, que não exporta esse nome`); if (!usados.has(alvo)) usados.set(alvo, new Set()); usados.get(alvo).add(n); }
}

/* os testes também contam como quem usa um export */
const pastaTestes = path.resolve(RAIZ, '../tests');
if (fs.existsSync(pastaTestes)) (function varre(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { varre(p); continue; }
    if (!e.name.endsWith('.mjs')) continue;
    const r = analisarArquivo(fs.readFileSync(p, 'utf8'), { modulo: true });
    for (const no of r.ast.body) if (no.type === 'ImportDeclaration' && no.source.value.startsWith('.')) {
      const alvo = path.resolve(path.dirname(p), no.source.value);
      if (!usados.has(alvo)) usados.set(alvo, new Set());
      no.specifiers.forEach(sp => usados.get(alvo).add(sp.imported ? sp.imported.name : '*'));
    }
  }
})(pastaTestes);

/* regras entre camadas */
for (const [f, i] of info) {
  const de = rel(f), c = camadaDe(de);
  if (!c) { erros.push(de + ': fora das camadas conhecidas'); continue; }
  for (const imp of i.imports) {
    if (!imp.alvo) continue;
    const para = rel(imp.alvo), cd = camadaDe(para);
    const permitido = REGRAS.find(r => r[0] === c)[1];
    let ok = permitido.includes(cd);
    if (c === 'ui/telas' && cd === 'ui/telas') ok = telaDe(de) === telaDe(para);
    if (de === 'ui/app/principal.js' && cd === 'ui/telas') ok = true;          // a casca da aplicação liga as telas
    if (!ok) erros.push(`${de} (${c}) não pode importar ${para} (${cd})`);
  }
}

/* ciclos */
const cor = new Map(), pilha = [];
const ciclos = new Set();
const dfs = f => {
  cor.set(f, 1); pilha.push(f);
  for (const imp of info.get(f).imports) if (imp.alvo) {
    if (cor.get(imp.alvo) === 1) ciclos.add(pilha.slice(pilha.indexOf(imp.alvo)).concat(imp.alvo).map(rel).join(' -> '));
    else if (!cor.get(imp.alvo)) dfs(imp.alvo);
  }
  pilha.pop(); cor.set(f, 2);
};
for (const f of info.keys()) if (!cor.get(f)) dfs(f);
ciclos.forEach(c => erros.push('ciclo de importação: ' + c));

/* tamanho e exports sem uso */
for (const [f, i] of info) {
  if (i.linhas > LIMITE_LINHAS) avisos.push(`${rel(f)}: ${i.linhas} linhas (limite recomendado: ${LIMITE_LINHAS})`);
  if (rel(f).startsWith('ui/telas/') || rel(f) === 'ui/app/principal.js') continue;
  const sem = [...i.exports].filter(n => !(usados.get(f) || new Set()).has(n));
  if (sem.length && !process.env.SEM_EXPORTS) avisos.push(`${rel(f)}: exporta sem ninguém importar: ${sem.join(', ')}`);
}

const modo = process.argv.includes('--resumo');
if (avisos.length) console.log('Avisos:\n' + avisos.map(a => '  ' + a).join('\n'));
if (erros.length) { console.log('ERROS:\n' + erros.map(a => '  ' + a).join('\n')); process.exit(1); }
console.log(`Arquitetura ok: ${info.size} arquivos, ${[...info.values()].reduce((s, i) => s + i.linhas, 0)} linhas, sem ciclos e sem quebra de camadas.`);
