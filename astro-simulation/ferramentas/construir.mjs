#!/usr/bin/env node
// Empacota o projeto em um único arquivo HTML (sem dependências em tempo de execução).
//   dist/astro-simulation.html   -> documento completo para publicar como página (artifact), com margens de segurança do celular
//   dist/Astro Simulation.html   -> mesma página para abrir direto no navegador, sem internet
// Nome do programa e da equipe vêm de src/nucleo/identidade.js; o logo, de src/ativos/.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { PROGRAMA, EQUIPE } from '../src/nucleo/identidade.js';

const raiz = path.resolve(new URL('..', import.meta.url).pathname);
const src = path.join(raiz, 'src'), dist = path.join(raiz, 'dist');
const require = createRequire(import.meta.url);

function carregarEsbuild() {
  for (const lugar of [path.join(raiz, 'node_modules/esbuild'), 'esbuild', '/opt/npm-tools/node_modules/esbuild']) {
    try { return require(lugar); } catch (e) { /* tenta o próximo */ }
  }
  throw new Error('esbuild não encontrado. Rode "npm install" na pasta do projeto.');
}

const esbuild = carregarEsbuild();
const resultado = await esbuild.build({
  entryPoints: [path.join(src, 'ui/app/principal.js')], absWorkingDir: raiz,   // comentários com caminhos iguais em qualquer pasta
  bundle: true, format: 'iife', target: 'es2020', write: false, charset: 'utf8', legalComments: 'none', logLevel: 'warning',
});
const js = resultado.outputFiles[0].text;
if (js.includes('</script')) throw new Error('O código contém "</script", que quebraria a página.');

const css = fs.readFileSync(path.join(src, 'estilos/ordem.txt'), 'utf8').split('\n').filter(Boolean)
  .map(n => fs.readFileSync(path.join(src, 'estilos', n), 'utf8')).join('\n');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(src, 'ativos/logo-astrogenius.png')).toString('base64');
const corpo = fs.readFileSync(path.join(src, 'index.html'), 'utf8')
  .replaceAll('{{LOGO}}', logo).replaceAll('{{PROGRAMA}}', PROGRAMA).replaceAll('{{EQUIPE}}', EQUIPE);
if (/\{\{[A-Z]+\}\}/.test(corpo)) throw new Error('Sobrou um marcador {{...}} sem valor em src/index.html.');

const cabeca = `<title>${PROGRAMA}</title>
<meta name="claude:search" content="${PROGRAMA}, da ${EQUIPE}: plataforma para preparar a Olimpíada Brasileira de Robótica (OBR): montagem 2D e 3D do robô com SPIKE Prime, programação em blocos, JavaScript e Python, simulador de provas com física, laboratório de sensores, oficina de eletrônica, diagnóstico, replay e análise de desempenho. Parecido com um software de engenharia e simulação de robótica educacional.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="icon" type="image/png" href="${logo}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600&display=swap">
`;
const estilo = '<style>\n' + css + '</style>\n';

const documento = reset => `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>${reset}</style>
${cabeca}${estilo}</head>
<body>
${corpo}<script>
${js}</script>
</body>
</html>
`;
// páginas hospedadas ficam sob a barra do celular: o :root ganha as margens de segurança
const resetPublicada = ':root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}';
const resetLocal = ':root{color-scheme:light}body{margin:0}[hidden]{display:none!important}';

fs.mkdirSync(dist, { recursive: true });
const pagina = documento(resetPublicada);
fs.writeFileSync(path.join(dist, 'astro-simulation.html'), pagina);
fs.writeFileSync(path.join(dist, 'Astro Simulation.html'), documento(resetLocal));
console.log(`${(pagina.length / 1024).toFixed(0)} KB em dist/astro-simulation.html`);
