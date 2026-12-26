#!/usr/bin/env node
// Gera MAPA-DO-CODIGO.md: a árvore de arquivos de src/ com a primeira linha de comentário de cada um.
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(new URL('..', import.meta.url).pathname), src = path.join(raiz, 'src');
const linhas = ['# Mapa do código', '', 'Gerado por `node ferramentas/mapa.mjs`. Cada arquivo começa com um comentário que diz para que serve.', ''];
const descricao = f => { const m = fs.readFileSync(f, 'utf8').match(/^\/\*\s*=+\s*(.*?)\s*=+\s*\*\//); return m ? m[1] : ''; };
const contar = f => fs.readFileSync(f, 'utf8').split('\n').length - 1;
function varre(dir, nivel) {
  const itens = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.name !== 'package.json').sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  for (const e of itens) {
    const p = path.join(dir, e.name), pad = '  '.repeat(nivel);
    if (e.isDirectory()) { linhas.push(`${pad}- **${e.name}/**`); varre(p, nivel + 1); }
    else if (e.name.endsWith('.js')) linhas.push(`${pad}- \`${e.name}\` (${contar(p)} linhas): ${descricao(p)}`);
    else linhas.push(`${pad}- \`${e.name}\``);
  }
}
varre(src, 0);
fs.writeFileSync(path.join(raiz, 'MAPA-DO-CODIGO.md'), linhas.join('\n') + '\n');
console.log('MAPA-DO-CODIGO.md atualizado');
