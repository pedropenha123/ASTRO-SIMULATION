#!/usr/bin/env node
// Prepara a pasta que o GitHub Pages publica: constrói o programa e copia a página para <pasta>/index.html.
//   node ferramentas/pagina.mjs            -> escreve em ../docs (o repositório tem a pasta do projeto e, ao lado, a docs/)
//   node ferramentas/pagina.mjs minha/pasta -> escreve na pasta indicada
// No GitHub: Settings > Pages > Deploy from a branch > main > /docs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const raiz = path.resolve(new URL('..', import.meta.url).pathname);
const destino = path.resolve(process.argv[2] || path.join(raiz, '..', 'docs'));

execFileSync(process.execPath, [path.join(raiz, 'ferramentas/construir.mjs')], { stdio: 'inherit' });
const origem = path.join(raiz, 'dist', 'astro-simulation.html');
if (!fs.existsSync(origem)) throw new Error('O build não gerou ' + origem);

fs.mkdirSync(destino, { recursive: true });
fs.copyFileSync(origem, path.join(destino, 'index.html'));
fs.writeFileSync(path.join(destino, '.nojekyll'), '');   // o Pages serve o arquivo como está, sem processar
console.log('Página pronta em ' + path.join(destino, 'index.html') + ' (' + (fs.statSync(path.join(destino, 'index.html')).size / 1024).toFixed(0) + ' KB).');
console.log('Envie a pasta ao GitHub e ligue em Settings > Pages > Deploy from a branch > main > /docs.');
