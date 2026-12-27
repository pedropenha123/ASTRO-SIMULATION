// Escreve numa pasta os arquivos de teste do navegador: carro.stl, pista.ply, cima.png e lado.png. Uso: node gerar-arquivos-3d.js <pasta>
const fs = require('node:fs');
const path = require('node:path');
const M = require('./malhas.js');
const F = require('./fotos.js');
const X = require('./robo-rodas.js');
const pasta = process.argv[2];
fs.mkdirSync(pasta, { recursive: true });
const gravar = (nome, bytes) => fs.writeFileSync(path.join(pasta, nome), Buffer.from(bytes));

gravar('carro.stl', M.stlBinario([...M.caixa(-10, -15, 0, 10, 15, 6), ...M.caixa(-4, -3, 6, 4, 5, 10)]));
gravar('carro-rodas.stl', M.stlBinario(X.triangulosDoCarro()));
const p = M.pistaMalha();
gravar('pista.ply', M.plyBinario(p.v, p.f, p.cores, false));
const cima = F.fotoDeCima(), lado = F.fotoDeLado();
gravar('cima.png', M.png(cima.img.w, cima.img.h, Uint8Array.from(cima.img.data)));
gravar('lado.png', M.png(lado.w, lado.h, Uint8Array.from(lado.data)));
console.log('arquivos escritos em ' + pasta);
