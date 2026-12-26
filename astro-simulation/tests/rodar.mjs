#!/usr/bin/env node
// Roda os testes. "node tests/rodar.mjs" roda os de unidade (rápidos, sem navegador).
// "node tests/rodar.mjs --navegador" também roda os testes de tela (precisa de Python + Playwright e do programa empacotado em dist/).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.dirname(new URL(import.meta.url).pathname);
const comNavegador = process.argv.includes('--navegador');
const filtro = process.argv.slice(2).find(a => !a.startsWith('--'));
const lista = [];
for (const f of fs.readdirSync(path.join(raiz, 'unidade')).filter(f => f.endsWith('.js')).sort()) lista.push(['node', path.join(raiz, 'unidade', f)]);
if (comNavegador) for (const f of fs.readdirSync(path.join(raiz, 'navegador')).filter(f => f.endsWith('.py')).sort()) lista.push(['python3', path.join(raiz, 'navegador', f)]);

let falhou = 0;
for (const [cmd, arq] of lista) {
  const nome = path.relative(raiz, arq);
  if (filtro && !nome.includes(filtro)) continue;
  const t0 = Date.now();
  const r = spawnSync(cmd, [arq], { encoding: 'utf8', timeout: 20 * 60 * 1000 });
  const saida = (r.stdout || '') + (r.stderr || '');
  const linhasRuins = saida.split('\n').filter(l => /^(FALHOU|FALHA)\b/.test(l));
  const errosPag = saida.split('\n').find(l => /^erros: /.test(l));
  const ok = r.status === 0 && !linhasRuins.length && (!errosPag || errosPag.trim() === 'erros: []');
  console.log((ok ? 'ok     ' : 'FALHOU ') + nome + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  if (!ok) { falhou++; console.log(linhasRuins.concat(errosPag && errosPag.trim() !== 'erros: []' ? [errosPag] : []).slice(0, 8).map(l => '    ' + l).join('\n') || saida.split('\n').slice(-8).map(l => '    ' + l).join('\n')); }
}
console.log(falhou ? `\n${falhou} arquivo(s) de teste com falha.` : '\nTodos os testes passaram.');
process.exit(falhou ? 1 : 0);
